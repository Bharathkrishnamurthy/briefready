from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx

from deterministic_extractor import extract_deterministic

SYSTEM_PROMPT = """You are BriefReady, a strict quote-grounded project brief reviewer for freelancers and small product teams.
Analyze the user's pasted client project request and return ONLY a single valid JSON object matching this exact schema:

{
  "project_title": "Short 2-5 word title",
  "requirements": [
    {
      "id": "req-1",
      "category": "deliverables|features|constraints|dates|responsibilities|budget|acceptance|other",
      "title": "Concise requirement or missing-decision title",
      "detail": "One clear sentence explaining what is stated, ambiguous, or missing.",
      "status": "confirmed|unclear|missing",
      "source_quote": "EXACT verbatim substring copied character-for-character from the client request, or null if status is missing",
      "vague_terms": ["optional vague words inside source_quote"]
    }
  ],
  "vague_terms": [
    {
      "term": "EXACT verbatim ambiguous word/phrase from the request",
      "reason": "Why it is ambiguous for scoping",
      "suggested_clarification": "Short question to resolve it"
    }
  ],
  "brief_fields": [
    {"key": "summary", "label": "Project Summary", "value": "Confirmed-only summary OR 'To be confirmed'", "is_confirmed": true, "source_quote": "verbatim quote or null"},
    {"key": "deliverables", "label": "Scope & Deliverables", "value": "...", "is_confirmed": false, "source_quote": null},
    {"key": "features", "label": "Features & Capabilities", "value": "...", "is_confirmed": false, "source_quote": null},
    {"key": "constraints", "label": "Constraints & Tech Stack", "value": "...", "is_confirmed": false, "source_quote": null},
    {"key": "timeline", "label": "Timeline & Deadlines", "value": "...", "is_confirmed": false, "source_quote": null},
    {"key": "responsibilities", "label": "Client vs. Team Responsibilities", "value": "...", "is_confirmed": false, "source_quote": null},
    {"key": "budget", "label": "Budget & Commercial Terms", "value": "...", "is_confirmed": false, "source_quote": null},
    {"key": "acceptance", "label": "Definition of Done / Acceptance Criteria", "value": "...", "is_confirmed": false, "source_quote": null}
  ],
  "checklist": [
    {
      "id": "chk-1",
      "label": "Concrete deliverable or verification item",
      "category": "deliverables|features|constraints|dates|responsibilities|budget|acceptance|other",
      "status": "confirmed|tbc",
      "source_quote": "EXACT verbatim substring or null"
    }
  ],
  "questions": [
    {
      "id": "q-1",
      "question": "Short, polite, direct question to send to the client",
      "why_it_matters": "One short line explaining the risk prevented",
      "risk": "high|medium|low",
      "category": "deliverables|features|constraints|dates|responsibilities|budget|acceptance|other"
    }
  ]
}

CRITICAL RULES:
1. NEVER invent, guess, or assume missing requirements, page counts, dates, budgets, tech stacks, or responsibilities.
2. Every item with status "confirmed" or "unclear" MUST include a `source_quote` copied VERBATIM from the pasted request. Do NOT paraphrase.
3. Mark vague phrases (e.g., modern, simple, quickly, ASAP, etc., scalable, affordable, handle everything) as "unclear" — never "confirmed".
4. Always identify missing decisions across deliverables, features, constraints, dates, responsibilities, budget, and acceptance criteria.
5. In `brief_fields`, populate a field ONLY with confirmed facts + verbatim `source_quote`. Any unresolved field MUST have `"value": "To be confirmed"`, `"is_confirmed": false`, `"source_quote": null`.
6. Keep `questions` concise (max 7), sorted high -> medium -> low risk.
7. Output raw JSON only, no markdown fences or extra prose.
"""


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass
    # Fallback: locate outermost JSON object
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end > start:
        parsed = json.loads(cleaned[start : end + 1])
        if isinstance(parsed, dict):
            return parsed
    raise ValueError("LLM response did not contain a valid JSON object.")


async def _call_gemini(text: str, project_name: str | None, api_key: str, model: str) -> dict[str, Any]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    user_content = f"Project hint: {project_name or 'None'}\n\nClient request (quote strictly verbatim from below):\n\"\"\"\n{text}\n\"\"\""
    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": user_content}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }
    async with httpx.AsyncClient(timeout=18.0) as client:
        resp = await client.post(url, params={"key": api_key}, json=payload)
        resp.raise_for_status()
        data = resp.json()
    raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
    return _extract_json_object(raw_text)


async def _call_openai_compat(
    text: str, project_name: str | None, api_key: str, model: str, base_url: str
) -> dict[str, Any]:
    url = base_url.rstrip("/") + "/chat/completions"
    user_content = f"Project hint: {project_name or 'None'}\n\nClient request (quote strictly verbatim from below):\n\"\"\"\n{text}\n\"\"\""
    payload = {
        "model": model,
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_content},
        ],
    }
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    async with httpx.AsyncClient(timeout=18.0) as client:
        resp = await client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
    raw_text = data["choices"][0]["message"]["content"]
    return _extract_json_object(raw_text)


def resolve_llm_config() -> tuple[str, str, str, str]:
    """Return (provider, api_key, model, base_url) resolved from environment variables."""
    provider = os.getenv("LLM_PROVIDER", "auto").strip().lower()
    api_key = os.getenv("LLM_API_KEY", "").strip()
    model = os.getenv("LLM_MODEL", "").strip()
    base_url = os.getenv("LLM_BASE_URL", "").strip()

    if provider == "auto" and api_key:
        if api_key.startswith("AIza") or api_key.startswith("AQ."):
            provider = "gemini"
        elif api_key.startswith("gsk_"):
            provider = "groq"
        else:
            provider = "openai"

    if provider == "groq":
        return "groq", api_key, model or "llama-3.3-70b-versatile", base_url or "https://api.groq.com/openai/v1"
    if provider == "gemini":
        return "gemini", api_key, model or "gemini-3.5-flash-lite", ""
    if provider == "openai":
        return "openai", api_key, model or "gpt-4o-mini", base_url or "https://api.openai.com/v1"
    return provider, api_key, model, base_url or "https://api.openai.com/v1"


async def extract_requirements(
    text: str,
    project_name: str | None = None,
    extraction_mode: str = "auto",
) -> tuple[dict[str, Any], str, str | None]:
    """
    Returns (raw_extraction_dict, engine_label, fallback_reason).
    Honors per-request `extraction_mode` ('auto' | 'llm' | 'deterministic').
    Always falls back cleanly to the deterministic extractor when no API key is configured
    or if the upstream LLM request fails / hits rate limits.
    """
    chosen_provider, api_key, chosen_model, base_url = resolve_llm_config()
    mode = (extraction_mode or "auto").strip().lower()

    if mode == "deterministic":
        return (
            extract_deterministic(text, project_name),
            "deterministic-local",
            "Deterministic local mode selected; skipped external LLM call.",
        )

    if chosen_provider == "deterministic" and mode != "llm":
        return (
            extract_deterministic(text, project_name),
            "deterministic-local",
            "Server LLM_PROVIDER is set to deterministic; running local quote-grounded extractor.",
        )

    if not api_key:
        reason = (
            "Live LLM requested, but no LLM_API_KEY is configured; safely fell back to deterministic-local."
            if mode == "llm"
            else "No LLM_API_KEY configured; running deterministic quote-grounded extractor."
        )
        return (
            extract_deterministic(text, project_name),
            "deterministic-fallback" if mode == "llm" else "deterministic-local",
            reason,
        )

    try:
        if chosen_provider == "gemini":
            result = await _call_gemini(text, project_name, api_key, chosen_model)
            return result, f"llm:gemini/{chosen_model}", None
        elif chosen_provider in {"openai", "groq"}:
            result = await _call_openai_compat(text, project_name, api_key, chosen_model, base_url)
            return result, f"llm:{chosen_provider}/{chosen_model}", None
        else:
            return (
                extract_deterministic(text, project_name),
                "deterministic-local",
                f"Unknown LLM_PROVIDER '{chosen_provider}'; used deterministic extractor.",
            )
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code
        hint = "rate limit reached (429)" if status == 429 else f"HTTP {status}"
        return (
            extract_deterministic(text, project_name),
            "deterministic-fallback",
            f"Upstream LLM unavailable ({hint}); automatically fell back to deterministic-local.",
        )
    except Exception as exc:  # noqa: BLE001
        return (
            extract_deterministic(text, project_name),
            "deterministic-fallback",
            f"Upstream LLM unavailable ({type(exc).__name__}); automatically fell back to deterministic-local.",
        )
