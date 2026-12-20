from __future__ import annotations

from fastapi.testclient import TestClient

from main import SAMPLES, app
from verifier import find_verbatim_span, verify_and_assemble

client = TestClient(app)


def test_health_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["stateless"] is True


def test_samples_endpoint() -> None:
    resp = client.get("/api/samples")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 5


def test_blank_input_rejected() -> None:
    resp = client.post("/api/analyze", json={"text": "   \n\t  "})
    assert resp.status_code == 400


def test_zero_ungrounded_confirmed_quotes_across_all_samples() -> None:
    for sample in SAMPLES:
        resp = client.post("/api/analyze", json={"text": sample.text})
        assert resp.status_code == 200, sample.id
        data = resp.json()
        original = data["original_text"]

        # Every confirmed or unclear item must carry a VERBATIM substring + valid span
        for req in data["requirements"]:
            if req["status"] in {"confirmed", "unclear"}:
                assert req["quote_verified"] is True, f"{sample.id}: {req}"
                assert req["source_quote"] is not None
                span = req["quote_span"]
                assert span is not None
                assert original[span["start"] : span["end"]] == req["source_quote"]
            else:
                assert req["quote_verified"] is False
                assert req["source_quote"] is None

        # Every confirmed checklist item must have a verbatim quote
        for item in data["checklist"]:
            if item["status"] == "confirmed":
                assert item["quote_verified"] is True
                assert item["source_quote"] in original

        # Unresolved brief fields must strictly be "To be confirmed"
        for field in data["brief_fields"]:
            if not field["is_confirmed"]:
                assert field["value"] == "To be confirmed"
            else:
                assert field["source_quote"] in original

        # Questions must be risk-ordered (high -> medium -> low)
        rank = {"high": 0, "medium": 1, "low": 2}
        ranks = [rank[q["risk"]] for q in data["questions"]]
        assert ranks == sorted(ranks)


def test_detailed_brief_scores_more_confirmed_than_vague_website() -> None:
    vague = client.post("/api/analyze", json={"text": SAMPLES[0].text}).json()
    detailed = client.post("/api/analyze", json={"text": SAMPLES[4].text}).json()
    assert detailed["verification_stats"]["confirmed_count"] > vague["verification_stats"]["confirmed_count"]
    assert vague["verification_stats"]["vague_terms_flagged"] >= 4


def test_guardrail_rejects_fabricated_quote() -> None:
    source = "Build a simple landing page for our bakery by Friday."
    raw_reqs = [
        {
            "id": "fake-1",
            "category": "budget",
            "title": "Approved budget of $5,000",
            "detail": "Invented by hallucinating LLM.",
            "status": "confirmed",
            "source_quote": "Our budget is $5,000 with 50% upfront",
        },
        {
            "id": "paraphrase-1",
            "category": "dates",
            "title": "Launch on Friday",
            "detail": "Paraphrased quote should fail verbatim check.",
            "status": "confirmed",
            "source_quote": "needs to go live before the end of this week",
        },
    ]
    reqs, _vague, _fields, _chk, _qs, stats = verify_and_assemble(
        original_text=source,
        raw_requirements=raw_reqs,
        raw_vague_terms=None,
        raw_brief_fields=None,
        raw_checklist=None,
        raw_questions=None,
    )
    assert all(r.status == "missing" for r in reqs)
    assert all(r.quote_verified is False for r in reqs)
    assert all(r.original_status == "confirmed" for r in reqs)
    assert stats.quotes_downgraded == 2
    assert stats.confirmed_count == 0


def test_guardrail_downgrades_confirmed_vague_deadline_to_unclear() -> None:
    source = "Please launch the dashboard ASAP and keep it affordable."
    raw_reqs = [
        {
            "id": "d-1",
            "category": "dates",
            "title": "Firm launch deadline",
            "detail": "Claimed as confirmed incorrectly.",
            "status": "confirmed",
            "source_quote": "launch the dashboard ASAP",
        },
        {
            "id": "b-1",
            "category": "budget",
            "title": "Fixed budget",
            "detail": "Claimed as confirmed incorrectly.",
            "status": "confirmed",
            "source_quote": "keep it affordable",
        },
    ]
    reqs, _vague, _fields, _chk, _qs, stats = verify_and_assemble(
        original_text=source,
        raw_requirements=raw_reqs,
        raw_vague_terms=None,
        raw_brief_fields=None,
        raw_checklist=None,
        raw_questions=None,
    )
    assert all(r.status == "unclear" for r in reqs)
    assert all(r.original_status == "confirmed" for r in reqs)
    assert stats.confirmed_count == 0
    assert stats.quotes_downgraded == 2


def test_whitespace_normalized_quote_returns_exact_slice() -> None:
    source = "Need a 5-page\n  marketing   website\nwith contact form."
    matched, span, mode = find_verbatim_span(source, "5-page marketing website")
    assert mode == "whitespace_normalized"
    assert span is not None
    assert matched == source[span.start : span.end]
    assert "\n" in matched


def test_simulate_hallucination_test_flag() -> None:
    resp = client.post(
        "/api/analyze",
        json={"text": SAMPLES[0].text, "simulate_hallucination_test": True},
    )
    assert resp.status_code == 200
    data = resp.json()
    downgraded = [r for r in data["requirements"] if r["id"] == "req-guardrail-test"]
    assert len(downgraded) == 1
    assert downgraded[0]["status"] == "missing"
    assert downgraded[0]["original_status"] == "confirmed"
    assert downgraded[0]["quote_verified"] is False
    assert data["verification_stats"]["quotes_downgraded"] >= 1


def test_extraction_mode_deterministic_and_llm_fallback(monkeypatch) -> None:
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    det = client.post("/api/analyze", json={"text": SAMPLES[0].text, "extraction_mode": "deterministic"})
    assert det.status_code == 200
    assert det.json()["engine"] == "deterministic-local"

    # Forcing live LLM without a key must gracefully fall back instead of crashing
    llm_req = client.post("/api/analyze", json={"text": SAMPLES[0].text, "extraction_mode": "llm"})
    assert llm_req.status_code == 200
    body = llm_req.json()
    assert body["engine"] == "deterministic-fallback"
    assert "LLM_API_KEY" in (body["llm_fallback_reason"] or "")

    # /api/health reports llm_configured accurately
    health = client.get("/api/health").json()
    assert "llm_configured" in health
    assert health["llm_configured"] is False


def test_invalid_api_key_auto_fallback(monkeypatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("LLM_API_KEY", "AQ.INVALID_KEY_FOR_FALLBACK_TEST")
    monkeypatch.setenv("LLM_MODEL", "gemini-3.5-flash-lite")

    resp = client.post("/api/analyze", json={"text": SAMPLES[0].text, "extraction_mode": "auto"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["engine"] == "deterministic-fallback"
    assert body["llm_fallback_reason"]
    assert "fell back to deterministic-local" in body["llm_fallback_reason"]
    assert body["verification_stats"]["quotes_verified"] > 0


def test_embedded_vague_term_on_confirmed_generates_linked_question() -> None:
    source = "It should have a product gallery, cart, and easy checkout."
    raw_reqs = [
        {
            "id": "req-1",
            "category": "features",
            "title": "Product gallery, cart, and easy checkout",
            "detail": "Core commerce flow.",
            "status": "confirmed",
            "source_quote": source,
            "vague_terms": ["easy"],
        }
    ]
    reqs, _vt, _fields, _chk, qs, _stats = verify_and_assemble(
        original_text=source,
        raw_requirements=raw_reqs,
        raw_vague_terms=None,
        raw_brief_fields=None,
        raw_checklist=None,
        raw_questions=[],
    )
    assert reqs[0].status == "confirmed"
    assert "easy" in reqs[0].vague_terms
    assert any(q.related_item_id == "req-1" and "easy" in q.why_it_matters.lower() for q in qs)
