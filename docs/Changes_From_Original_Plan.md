# BriefReady — Changes From Original Plan (Round 2 → Round 3 Final)

**Team:** BHARATH BUILDS (Solo Developer: **Bharath K**)  
**Event:** CodeWarriors India 2026 — Round 3 Final Build  
**Repository:** https://github.com/Bharathkrishnamurthy/briefready  
**Live App:** https://briefready-bharathkrishnamurthy.vercel.app

---

## 1. The Three Promised Round 3 Improvements

| # | Promised in Round 2 | Status | What Actually Shipped |
|---|---|---|---|
| **1** | **Multi-Turn Client Reply Tracker** | **Delivered** | `POST /api/resolve-reply` (`backend/reply_resolver.py`) + `ReplyTracker.jsx` inside the Review tab. Isolates both Turn 1 and Turn 2+ inside XML prompt-injection delimiters, verifies every reply quote verbatim with exact `[start, end]` offsets, displays clickable Turn N quote highlighting, syncs Draft Brief & Checklist, excludes resolved questions, persists in `localStorage`, and supports 1-click **Undo Turn**. |
| **2** | **Domain-Specific Scoping Profiles** | **Delivered** | `GET /api/profiles` (`backend/templates.py`) + Profile selector covering **General Website** (3 checks), **E-Commerce Store** (5 checks), **SaaS MVP** (5 checks), and **Mobile App** (4 checks). Missing checks are strictly flagged as `Missing / TBC` with profile badges — never invented — and verified against cross-profile leakage. |
| **3** | **Client-Ready PDF Export & Shareable Read-Only Brief** | **Delivered** | `ClientSignOffView.jsx` modal & standalone `/#/share/d.<deflate>` read-only route (`shareSnapshot.js`, zero database), A4 `@media print` stylesheet with Pre-Kickoff Approval & Signature Block, and native **Word (`.docx`)** export added via `exportDocx.js`. Minimal test fixture compresses to `533` chars; full E-Commerce Candle Store sample brief compresses to `2,716` chars (UI warns above `6,000` chars). |

---

## 2. Meaningful Additions & Refinements Beyond Round 2

- **Native Word (`.docx`) Export (Added):** Freelancers often send editable Word documents before PDF sign-off, so client-side `.docx` export was added alongside A4 PDF and Markdown/Plain Text.
- **Universal Post-LLM & Post-Fallback Honesty Guards (Hardened):** Partial replies can no longer falsely confirm broader items — e.g., naming a CMS (`Sanity`) alone keeps `Platform, tech stack & hosting constraints` as `Unclear` until a framework or host is named; mobile testing alone keeps `Browser, device & accessibility baseline` as `Unclear` without WCAG; page count alone keeps `Modern website` as `Unclear` without design references.
- **Unified Verbatim & Quarter-Date Rules (Hardened):**
  - Verbatim quote matching normalizes **only whitespace and smart quotes/dashes** — never words or punctuation (boundary punctuation stripping removed in Round 3 final QA).
  - **Timeline Rule:** Only exact calendar dates (e.g., `2027-02-01`) mark Timeline as `Confirmed`. Quarter windows (`Q1 2027`), `"quickly"`, `"ASAP"`, `"soon"`, and seasonal targets remain `Unclear / To be confirmed`.
- **Single-Source-of-Truth UI & Engine Transparency:** Header counts, filter pills, and card lists all compute directly from the rendered `requirements` array. One unified engine badge derives from the actual response (`gemini live`, `fallback · local`, `local rules`), paired with an explicit `Deterministic mode` badge whenever local rules or automatic fallback run.
- **30-Brief Quantitative Benchmark & CI:** Added `backend/benchmark.py`, `docs/benchmark_results.json`, and `.github/workflows/ci.yml` running `pytest -v` (32 tests), `benchmark.py`, and `npm run build` on every push.

---

## 3. Explicitly Kept on Future Roadmap (Not Delivered)

To keep Round 3 claims strictly aligned with running code, the following remain **future roadmap items** and are not presented as shipped:
- Slack / Gmail forward-to-review webhook
- Interactive client sign-off comments
- Multi-version scope-change diff exports
- Opt-in encrypted team workspaces (BriefReady remains 100% stateless server-side)

---

## 4. Solo Contribution & AI-Assist Disclosure

- **Solo Developer:** `Bharath K` (`Team BHARATH BUILDS`) owned product concept, architecture, FastAPI backend, deterministic verifier, React UI, deployment, testing, and documentation end-to-end.
- **AI-Assist Disclosure:** In accordance with CodeWarriors India 2026 rules, AI coding assistance was used for scaffolding, test generation, and documentation drafting. All architecture decisions, strict verification rules, live browser/API tests, and final submissions were reviewed and validated by Bharath K.
