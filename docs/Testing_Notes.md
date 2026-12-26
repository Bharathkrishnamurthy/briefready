# BriefReady — Testing Notes & Verification Evidence (Round 3 Final)

**Team:** BHARATH BUILDS (Solo Developer: **Bharath K**)  
**Latest Verified Suite:** `38 passed, 1 warning in 1.63s` (`backend/test_samples.py`)  
**Benchmark File:** [docs/benchmark_results.json](benchmark_results.json)

---

## 1. Automated Pytest Suite (38 Checks by Area)

| Area | Count | Tests Included |
|---|---:|---|
| **API Health, Input Bounds & Rate Limiting** | 5 | `test_health_endpoint`, `test_samples_endpoint`, `test_blank_and_whitespace_input_rejected`, `test_oversized_input_rejected`, `test_rate_limiting_returns_429` |
| **Epistemic Grounding & Non-Project Safety** | 4 | `test_non_project_chat_does_not_invent_deliverables`, `test_zero_ungrounded_confirmed_quotes_across_all_samples`, `test_detailed_brief_scores_more_confirmed_than_vague_website`, `test_stacked_vague_terms_deduplicated_and_indexed` |
| **Guardrail, Contradiction, Normalization & Strict Rules** | 12 | `test_prompt_injection_delimiter_escaped_and_fake_claim_rejected`, `test_guardrail_rejects_fabricated_and_paraphrased_quotes`, `test_guardrail_downgrades_confirmed_vague_deadline_to_unclear`, `test_contradictory_requirements_surface_unclear_items`, `test_normalization_smart_quotes_dashes_whitespace_only`, `test_billing_quote_word_and_punctuation_mismatch_rejected`, `test_quarter_date_stays_unclear_consistently`, `test_look_and_feel_not_misclassified_as_budget`, `test_saas_billing_uses_subscription_label`, `test_return_policy_and_refund_never_land_in_general`, `test_summary_avoids_hedged_quote_and_uses_clean_confirmed_quote`, `test_duplicate_phrase_spans_track_distinct_occurrences` |
| **Guardrail Self-Test & Embedded Qualifiers** | 3 | `test_simulate_hallucination_test_flag`, `test_embedded_vague_term_on_confirmed_generates_linked_question`, `test_static_site_with_realtime_chat_flags_contradiction` |
| **LLM Resilience & Fallback** | 4 | `test_mocked_llm_timeout_retries_once_then_falls_back`, `test_mocked_llm_401_fails_fast_without_retry`, `test_extraction_mode_missing_key_falls_back`, `test_gemini_payload_uses_zero_temperature` |
| **Domain-Specific Scoping Profiles** | 2 | `test_profiles_endpoint_returns_all_four_domains`, `test_domain_profiles_add_missing_checks_without_inventing_answers` *(includes cross-profile leakage assertions)* |
| **Multi-Turn Client Reply Resolver** | 8 | `test_resolve_reply_ecommerce_flips_items_and_raises_scope_pct`, `test_resolve_reply_rejects_hallucinated_quote_and_keeps_ambiguous_unclear`, `test_resolve_reply_prompt_injection_delimiters_escaped`, `test_resolve_reply_blank_rejected`, `test_resolve_reply_timeout_falls_back_cleanly`, `test_resolve_reply_holds_partial_platform_wcag_and_modern_style_unclear`, `test_resolve_reply_llm_cannot_overclaim_platform_from_cms_alone`, `test_turn2_resolved_domain_checks_match_question_links_for_pruning` |

*(Note: 1 upstream deprecation warning from Starlette `TestClient` regarding `httpx` — zero test failures.)*

---

## 2. Quantitative 30-Brief Benchmark (`python backend/benchmark.py`)

| Metric | Without Verifier | With BriefReady Verifier |
|---|---:|---:|
| Cases Tested | 30 diverse briefs | 30 diverse briefs |
| Ungrounded `Confirmed` Claim Leakage (90 injected claims) | `100.0%` (90/90 leaked) | **`0.0%`** (90/90 caught) |
| Verbatim Span Offset Accuracy (140 verified items) | N/A | **`100.0%`** (140/140 exact slices) |
| Vague-Term Recall (76 labeled phrases) | N/A | **`100.0%`** (76/76 flagged) |
| Non-Project Hallucinated Deliverables (2 chats) | N/A | **`0`** |
| Contradiction Detection (static + real-time chat) | N/A | **`1/1` caught** |
| Verification Latency (median / p95) | — | **`3.28 ms` / `7.96 ms`** |

*Scope note: This benchmark verifies deterministic guardrail enforcement and rule-based recall on curated requests — not general open-world LLM semantic accuracy. Every Confirmed claim is verbatim-verified against the client's text.*

---

## 3. Share Snapshot Round-Trip Check

- Minimal unit-test fixture: `SNAPSHOT_OK codec=d length=533`
- Full E-Commerce Candle Store sample brief: **`2,716` compressed chars** (UI warns above `6,000` chars and recommends PDF / `.docx`)

---

## 4. Live Browser QA Checks

- **General Website > Vague Website > Turn 2 Resolve (`http://localhost:5173`):**
  - Baseline verified `0C / 6U / 5M (0%)` → `6C / 5U / 0M (55%)`, `9/9` reply quotes verified, `Platform`/`WCAG`/`Modern`/`SEO`/`Lead form` held `Unclear`, reload persisted completely, `Undo Turn 2` restored exact `0C / 6U / 5M (0%)`, zero console errors or failed HTTP requests.
  - **Gap found & fixed:** Turn 2 quote chips were static `<div>`s; updated to clickable buttons highlighting exact `[start, end]` spans inside `ReplyTracker.jsx`, cleaned stale `"Unclear ..."` prefixes on flipped Confirmed titles, fixed filter pill counts to derive from `requirements`, and removed two duplicate `sharedSnapshot` blocks in `App.jsx`.
- **SaaS MVP Profile Check (`http://localhost:5173`):** Verified all 4 unmentioned SaaS checks (`auth/RBAC`, `billing tiers`, `multi-tenancy`, `core API integrations`) fire under `SaaS MVP Check` with zero E-Commerce items (`data export` covered by `"CSV export"`).
- **Production Resilience:** Observed transient Gemini `HTTP 503` on Render handled automatically by `deterministic-fallback` with visible amber fallback banner and zero `500` errors.

---

## 5. Known Limitations

1. **Free-tier Render cold starts:** Backend sleeps after inactivity (~30–50s wake delay); mitigated via UptimeRobot `HEAD /api/health` ping and `"Waking up API server..."` UI banner.
2. **In-memory rate limiting:** Per-IP sliding-window buckets (`20 req/min`) reset on container restart.
3. **Deterministic fallback nuance:** Local regex rules are strictly quote-grounded and fast (`3.28 ms` median), but less nuanced on unusual phrasing than live Gemini `gemini-3.5-flash-lite`.
4. **URL-hash share link size:** Very long multi-turn briefs (> `6,000` chars compressed) may exceed limits of older email clients; use A4 PDF or Word `.docx` in those cases.
