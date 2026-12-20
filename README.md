# BriefReady — Quote-Grounded Project Brief Review

![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=flat-square&logo=vercel)
![Backend API](https://img.shields.io/badge/API-FastAPI_on_Render-009688?style=flat-square&logo=fastapi)
![AI Engine](https://img.shields.io/badge/LLM-Gemini_3.5_Flash_Lite_%2B_Fallback-4285F4?style=flat-square&logo=google)
![Tests](https://img.shields.io/badge/Tests-20%2F20_Passing-10B981?style=flat-square&logo=pytest)

> **Team:** BHARATH BUILDS (Solo Developer) · **Event:** CodeWarriors India 2026 (Round 2 — The Build)
>
> Separate **Confirmed** client requirements from **Unclear** wording and **Missing** decisions—without inventing assumptions.

![BriefReady Live Production Screenshot](docs/assets/briefready-live-review.png)

BriefReady is a zero-integration, stateless web application that turns a single pasted project request (from WhatsApp, Slack, or email) into a quote-verified brief review, an inline-editable draft brief with `To be confirmed` locks, a deliverables checklist, and a copy-ready clarification email for the client.

---

## Live Links & Demo

- **Working Web App:** https://briefready-bharathkrishnamurthy.vercel.app
- **Backend API:** https://briefready-api-7ry6.onrender.com/api/health
- **Source Repository:** https://github.com/Bharathkrishnamurthy/briefready
- **No sign-in required:** Judges can open the app and click any one-click sample request (or paste their own) immediately.

---

## Completed Features (Round 2)

1. **Split-Pane Source & Review Workspace** — Keeps the original pasted client message visible beside the structured review at all times, with a toggle between raw editing and inline-annotated quoting.
2. **Three-State Epistemic Classification** — Every requirement is categorized across Deliverables, Features, Constraints, Dates & Timeline, Responsibilities, Budget, and Acceptance Criteria and labeled strictly as **Confirmed**, **Unclear**, or **Missing**.
3. **Deterministic Python Quote Verification Layer (`backend/verifier.py`)**
   - Checks every `Confirmed` and `Unclear` item's `source_quote` verbatim against the original pasted string (exact match, case-insensitive exact match, and whitespace-normalized match mapped back to exact original character offsets).
   - Rejects hallucinated, paraphrased, or missing quotes by downgrading the item to **Missing** with an explicit audit reason.
   - Downgrades `Confirmed` claims to **Unclear** when their cited quote contains blocking ambiguous terms (e.g., `ASAP`, `quickly`, `affordable`, `modern`).
4. **Live Quote-Guardrail Self-Test** — A one-click checkbox (`Test quote guardrail`) injects one deliberately fabricated AI claim (`$12,500 fixed budget`) so reviewers can watch the Python verifier reject and downgrade it in real time inside the Verification Audit Strip.
5. **Interactive Quote Highlighting & Vague-Term Lexicon** — Scans 50+ ambiguous scoping terms (`modern`, `simple`, `clean`, `ASAP`, `etc.`, `scalable`, `handle everything`, `affordable`, `TBD`, etc.), highlights them inline with hover tooltips explaining *why* they are risky, and lets users click any quote chip to scroll and pulse-highlight the exact source phrase.
6. **Inline-Editable Draft Brief with `To be confirmed` Locks** — Unresolved brief fields stay locked to `To be confirmed` until edited by the user; supports resetting fields back to TBC, copying as Markdown, downloading `.md`, and printing/saving to PDF.
7. **Editable Deliverables Checklist** — Add, edit, check off, remove, toggle `Confirmed` / `To be confirmed` status, jump to source quotes, and copy plain-text checklists. Also supports adding items directly from any Review card.
8. **Risk-Ranked Client Questions & Copyable Email** — Sorts open questions by risk (`HIGH` → `MEDIUM` → `LOW`), lets users edit wording, edit the email subject, toggle inclusion, add custom questions, preview the exact email, and copy in one click.
9. **5 Curated One-Click Sample Requests** — Includes a vague WhatsApp website lead, an e-commerce redesign email, a SaaS MVP Slack note, a mobile booking app message, and a well-scoped RFP brief for contrast.
10. **Local Browser Persistence (`localStorage`)** — Preserves the pasted request, analysis, and all user edits across page refreshes without storing client data on the server.
11. **Automated Guardrail Test Suite (`backend/test_samples.py`)** — 20 isolated pytest checks confirming zero ungrounded `Confirmed` quotes across all samples, hallucination/prompt-injection rejection, contradictory requirements, stacked vague terms, smart-quote normalization, mocked LLM timeout retry-once backoff, and per-IP rate limiting.
12. **Safe-to-Quote Verdict & Side-by-Side Guardrail Diff Demo** — Deterministic readiness banner (`Not ready to quote` / `Almost ready` / `Ready to scope & quote`) with quick `Copy Email` CTA, plus a 1-click **`Try Guardrail Demo`** button rendering a visual **Before (Unguarded AI) → After (BriefReady Verifier)** diff card.
13. **Live Inline `Resolve` on `Missing` / `Unclear` Cards** — Record client answers during a call directly on any open card to flip it to `Confirmed`, watch `clear scope %` climb live, auto-exclude the resolved question from outgoing emails, and sync into `Draft Brief` (with 1-click `Undo`).
14. **Local `Recent Briefs` History Drawer** — Stores up to 8 recent reviews strictly in browser `localStorage` (zero backend DB) so users and judges can jump between briefs (e.g., `29%` vague vs `100%` detailed) in one click.

---

## Technology Stack & Implementation Details

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React 18, Vite 6, Tailwind CSS 3, Lucide Icons | Responsive split-pane workspace, inline editing, quote highlighting, print-friendly brief export, and one-click clipboard actions. |
| **Backend API** | Python 3.11+, FastAPI, Pydantic v2, Uvicorn | Stateless REST API (`GET /api/health`, `GET /api/samples`, `POST /api/analyze`) with strict schema validation. |
| **Extraction Engine** | Dual-mode: Structured-Output LLM (`httpx` → Gemini / OpenAI-compatible) + Deterministic Rule-Based Extractor | Supports live LLM extraction when `LLM_API_KEY` is configured and automatically runs `deterministic_extractor.py` when no key is set or an upstream API fails/times out. |
| **Verification Guardrail** | Pure Python regex & substring matcher (`verifier.py`) | Verifies verbatim character spans, merges the 50+ phrase vague-term lexicon with LLM flags, downgrades ungrounded or ambiguous claims, and enforces `To be confirmed` locks. |
| **Persistence** | Browser `localStorage` | Saves in-progress edits locally; server remains completely stateless (in-memory only). |
| **Testing** | Pytest + FastAPI `TestClient` | Verifies API contract and zero-hallucination guardrail invariants. |
| **Deployment** | Vercel (`frontend/vercel.json`) + Render (`render.yaml`, `backend/Dockerfile`) | Zero-login public web demo and reproducible container-friendly backend setup. |

### Architecture Flow

```
Pasted Client Request
        │
        ▼
POST /api/analyze (FastAPI)
        │
        ├──► LLM Extractor (Gemini / OpenAI-compat via httpx, if LLM_API_KEY set)
        │          └─ on missing key / timeout / error ─► Deterministic Rule-Based Extractor
        │
        ▼
Deterministic Python Quote Verification Layer (verifier.py)
  1. Verbatim substring & whitespace-normalized span matcher
  2. Rejects ungrounded/paraphrased quotes -> downgrades to Missing
  3. Curated 50+ vague-term lexicon scan & overlap deduplication
  4. Enforces Unclear on ambiguous timelines/budgets & TBC locks on unresolved brief fields
  5. Risk-sorts client questions & computes VerificationStats
        │
        ▼
Split-Pane React Workspace (Quoted Source · Review · Draft Brief · Checklist · Questions)
```

---

## Changes Made to the Original Round 1 Plan

1. **Added a Dual-Mode Extraction Engine with Deterministic Fallback:** The original plan relied solely on a free-tier structured LLM API. During Round 2 implementation we added `backend/deterministic_extractor.py` as a built-in fallback using the exact same JSON contract and verification layer. This guarantees judges never hit free-tier quota errors, rate limits, or missing-key failures while clearly reporting the active `engine` label in the UI.
2. **Added Provider-Agnostic `httpx` LLM Integration:** Instead of locking into a single vendor SDK, `backend/llm_service.py` uses lightweight `httpx` REST calls supporting both Google Gemini and any OpenAI-compatible API (`LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`).
3. **Added Exact Character-Span Offset Mapping & Whitespace Normalization:** Beyond a boolean substring check, `verifier.py` returns exact `{start, end}` character indices mapped to the original text (even when whitespace was normalized), powering click-to-locate highlighting and interactive vague-term overlays in the left pane.
4. **Added a Live Guardrail Self-Test Toggle:** Added `simulate_hallucination_test` (checkbox in the UI) so judges can directly observe the deterministic guardrail catching and downgrading an ungrounded quote instead of taking the safeguard on trust.
5. **Added Markdown Download & Print-to-PDF Export:** Added client-side `.md` download and print stylesheet support alongside clipboard copy for the draft brief, checklist, and clarification email.

---

## Three Major Improvements Planned for Round 3

1. **Multi-Turn Client Reply Tracker (Thread Resolution Engine):** Allows users to paste a client's follow-up email or chat reply into an active brief workspace. Re-runs the LLM + deterministic quote verifier against the new reply, automatically flipping `Missing` and `Unclear` items to `Confirmed` with updated verbatim quotes and displaying scope-clarity progression (e.g., `38% → 85% clear scope`).
2. **Domain-Specific Scoping Profiles:** Adds selectable project profiles (**General Website**, **E-Commerce Store**, **SaaS MVP**, **Mobile App**) prior to analysis. Tailors the `Missing` decision checks to industry-specific blind spots—such as payment gateway, shipping/tax rules, SKU count, and return policy for e-commerce, or user roles, auth, and integrations for a SaaS MVP.
3. **Client-Ready PDF Export & Shareable Read-Only Brief:** Exports a clean, formatted PDF brief (or shareable read-only snapshot) containing only `Confirmed` requirements, `To be confirmed` placeholders, the editable deliverables checklist, and prioritized clarification questions—giving users a sign-off-ready document to attach directly to a client email rather than copying raw text.

---

## Running Locally

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
# Optional: copy .env.example to .env and add LLM_API_KEY
uvicorn main:app --reload --port 8000
```

Run automated tests:

```bash
cd backend
pytest -v
```

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. In local dev, Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## Deployment Guide (Zero Sign-In Public Demo)

### Backend on Render
1. Push this repo to GitHub.
2. On Render, select **New → Blueprint** and point to `render.yaml` (or create a Web Service with `Root Directory: backend`, `Build: pip install -r requirements.txt`, `Start: uvicorn main:app --host 0.0.0.0 --port $PORT`).
3. Optionally set `LLM_API_KEY` (Gemini or OpenAI-compatible) in Render's Environment tab. Leaving it blank runs the deterministic extractor automatically.
4. Confirm `https://<your-render-url>/api/health` returns `{"status": "ok"}` in an incognito window.

### Frontend on Vercel
1. Import the GitHub repo on Vercel with `Root Directory: frontend`.
2. Add environment variable `VITE_API_URL=https://<your-render-url>`.
3. Deploy and verify the live URL in an incognito window with zero login required.

---

## Responsible Design, Privacy & Tool Disclosures

- **Stateless processing:** Pasted client messages are processed strictly in memory and are not saved to any backend database. User edits live exclusively in the browser's `localStorage` and can be wiped anytime with **Clear**.
- **Human-in-the-loop:** BriefReady flags ambiguity and proposes questions, but the user reviews and edits every field before copying or sending.
- **Libraries & External Services:** React, Vite, Tailwind CSS, Lucide React, FastAPI, Pydantic, Uvicorn, HTTPX, python-dotenv, Pytest; optional external LLM extraction via Google Gemini API or OpenAI-compatible Chat Completions API (only when configured by the deployer).
- **AI-Assisted Development Disclosure:** In accordance with CodeWarriors India 2026 integrity rules, AI coding assistance was used to help scaffold code, write unit tests, and draft documentation. All architecture decisions, verification logic, tests, and final outputs were reviewed and validated by team **BHARATH BUILDS**.
