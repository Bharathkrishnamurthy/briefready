from __future__ import annotations

import os
import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timezone

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from llm_service import extract_requirements, resolve_llm_config
from reply_resolver import resolve_client_reply
from schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    DomainProfileInfo,
    ResolveReplyRequest,
    ResolveReplyResponse,
    SampleRequest,
    VerificationStats,
)
from templates import apply_domain_checks, get_domain_profile, list_domain_profiles
from verifier import verify_and_assemble

load_dotenv()

SAMPLES: list[SampleRequest] = [
    SampleRequest(
        id="vague-website",
        label="Vague Website",
        channel="WhatsApp",
        summary="Ultra-short ambiguous request with zero scope boundaries",
        text=(
            "Hey! We need to build a modern website quickly for our new consulting firm. "
            "Keep it clean and simple, SEO-friendly, maybe a contact form etc. "
            "We'll share the content later. Please handle everything ASAP on a reasonable budget!"
        ),
    ),
    SampleRequest(
        id="ecommerce-redesign",
        label="E-Commerce Redesign",
        channel="Email",
        summary="Mixed concrete features with missing assets and fuzzy deadline",
        text=(
            "Hi team, we want a redesign of our Shopify store before next week-ish.\n"
            "Must include search, filtering, shopping cart, Razorpay checkout, and order tracking.\n"
            "Look and feel should be premium and sleek—similar to Apple's store.\n"
            "Our team will provide product photos later. Looking for a fast turnaround and affordable price."
        ),
    ),
    SampleRequest(
        id="saas-mvp",
        label="SaaS MVP",
        channel="Slack",
        summary="Technical hints mixed with open-ended scope",
        text=(
            "Need a SaaS MVP built with React, FastAPI, and PostgreSQL.\n"
            "Users should have Google login, an analytics dashboard, CSV export, and notifications.\n"
            "Make sure it's scalable and robust with a basic billing integration (Stripe).\n"
            "Target launch is Q1 2027. Logo and brand guidelines are TBD."
        ),
    ),
    SampleRequest(
        id="booking-app",
        label="Mobile Booking App",
        channel="WhatsApp",
        summary="Cross-platform clinic booking lead with vague extras",
        text=(
            "Can you build an iOS and Android app for our dental clinic?\n"
            "Patients need appointment booking, calendar sync, and WhatsApp notifications.\n"
            "Add a few screens for doctor profiles, reviews, and things like reminders etc.\n"
            "Budget is flexible. Need a working prototype soon—whatever works for you on design."
        ),
    ),
    SampleRequest(
        id="detailed-brief",
        label="Detailed Brief",
        channel="Formal RFP",
        summary="Well-scoped request showing high Confirmed ratio",
        text=(
            "Project: 5-page marketing website redesign built in Next.js and Tailwind, deployed on Vercel.\n"
            "Deliverables: Home page, About page, Pricing page, Contact page, and Blog (CMS via Sanity).\n"
            "Features: contact form, newsletter signup, and GA4 tracking. WCAG 2.1 AA accessibility required.\n"
            "Timeline: Draft review by 2027-01-15, final launch by 2027-02-01.\n"
            "Budget: $4,500 fixed fee.\n"
            "Responsibilities: Client will provide final copy, logo, and domain credentials by 2027-01-05.\n"
            "Definition of done: Lighthouse score above 90, zero critical bugs, and UAT sign-off from marketing lead."
        ),
    ),
]


APP_START_TIME = time.monotonic()


def _parse_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").strip()
    if raw == "*":
        return ["*"]
    return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]


app = FastAPI(
    title="BriefReady API",
    description="Stateless quote-grounded project brief review API with deterministic verification.",
    version="1.0.0",
)

origins = _parse_cors_origins()
origin_regex = os.getenv("CORS_ORIGIN_REGEX", "").strip() or None
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=origin_regex,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS", "HEAD"],
    allow_headers=["Content-Type"],
)


@app.api_route("/api/health", methods=["GET", "HEAD"])
def health_check() -> dict[str, object]:
    provider, api_key, model, _base_url = resolve_llm_config()
    llm_configured = bool(api_key) and provider != "deterministic"
    mode = f"llm:{provider}/{model}" if llm_configured else "deterministic-local"
    return {
        "status": "ok",
        "service": "briefready-api",
        "version": "1.0.0",
        "mode": mode,
        "llm_configured": llm_configured,
        "llm_provider": provider if llm_configured else None,
        "llm_model": model if llm_configured else None,
        "uptime_seconds": round(time.monotonic() - APP_START_TIME, 1),
        "rate_limit_per_minute": int(os.getenv("RATE_LIMIT_PER_MINUTE", "20")),
        "stateless": True,
    }


@app.get("/api/samples", response_model=list[SampleRequest])
def get_samples() -> list[SampleRequest]:
    return SAMPLES


@app.get("/api/profiles", response_model=list[DomainProfileInfo])
def get_profiles() -> list[dict[str, object]]:
    return list_domain_profiles()


# Lightweight in-memory sliding-window per-IP rate limiter for POST /api/analyze
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
RATE_WINDOW_SECONDS = 60.0


def reset_rate_limits() -> None:
    """Clears in-memory rate-limit buckets (used by automated tests)."""
    _RATE_BUCKETS.clear()


def _enforce_rate_limit(request: Request) -> None:
    try:
        limit = int(os.getenv("RATE_LIMIT_PER_MINUTE", "20"))
    except ValueError:
        limit = 20
    if limit <= 0:
        return

    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    client_ip = forwarded or (request.client.host if request.client else "unknown")
    now = time.monotonic()
    bucket = _RATE_BUCKETS[client_ip]

    while bucket and (now - bucket[0]) > RATE_WINDOW_SECONDS:
        bucket.popleft()

    if len(bucket) >= limit:
        retry_after = max(1, int(RATE_WINDOW_SECONDS - (now - bucket[0])))
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded ({limit} reviews/minute). Please retry in {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )
    bucket.append(now)


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze_request(payload: AnalyzeRequest, request: Request) -> AnalyzeResponse:
    _enforce_rate_limit(request)
    original_text = payload.text.strip()
    if not original_text:
        raise HTTPException(status_code=400, detail="Please paste a client project request before analyzing.")

    profile = get_domain_profile(payload.domain_profile)
    raw_data, engine, fallback_reason = await extract_requirements(
        original_text,
        payload.project_name,
        extraction_mode=payload.extraction_mode,
        domain_label=profile["label"],
    )

    requirements, vague_terms, brief_fields, checklist, questions, stats = verify_and_assemble(
        original_text=original_text,
        raw_requirements=raw_data.get("requirements") or [],
        raw_vague_terms=raw_data.get("vague_terms") or [],
        raw_brief_fields=raw_data.get("brief_fields") or [],
        raw_checklist=raw_data.get("checklist") or [],
        raw_questions=raw_data.get("questions") or [],
        simulate_hallucination_test=payload.simulate_hallucination_test,
    )

    # Improvement 2: Merge domain-specific Missing checks without inventing answers
    requirements, checklist, questions, domain_checks_added = apply_domain_checks(
        original_text=original_text,
        profile_id=payload.domain_profile,
        requirements=requirements,
        checklist=checklist,
        questions=questions,
    )

    # Context-aware display labeling (SaaS billing uses subscription wording, not e-commerce cart wording)
    if profile["id"] == "saas":
        requirements = [
            r.model_copy(update={"title": "Billing & subscriptions"})
            if r.title.strip().lower() == "cart, checkout & payments"
            else r
            for r in requirements
        ]
        checklist = [
            c.model_copy(update={"label": "Billing & subscriptions"})
            if c.label.strip().lower() == "cart, checkout & payments"
            else c
            for c in checklist
        ]
        brief_fields = [
            bf.model_copy(update={"value": bf.value.replace("Cart, checkout & payments", "Billing & subscriptions")})
            if bf.value and "Cart, checkout & payments" in bf.value
            else bf
            for bf in brief_fields
        ]

    # Recompute stats after domain checks are merged
    stats = VerificationStats(
        total_extracted=len(requirements),
        confirmed_count=sum(1 for r in requirements if r.status == "confirmed"),
        unclear_count=sum(1 for r in requirements if r.status == "unclear"),
        missing_count=sum(1 for r in requirements if r.status == "missing"),
        quotes_checked=stats.quotes_checked,
        quotes_verified=stats.quotes_verified,
        quotes_downgraded=stats.quotes_downgraded,
        vague_terms_flagged=stats.vague_terms_flagged,
    )

    project_title = (
        payload.project_name.strip()
        if payload.project_name and payload.project_name.strip()
        else str(raw_data.get("project_title") or "Project Brief").strip()
    )

    return AnalyzeResponse(
        request_id=f"br-{uuid.uuid4().hex[:10]}",
        original_text=original_text,
        project_title=project_title,
        domain_profile=profile["id"],
        domain_profile_label=profile["label"],
        domain_checks_added=domain_checks_added,
        engine=engine,
        llm_fallback_reason=fallback_reason,
        analyzed_at=datetime.now(timezone.utc).isoformat(),
        requirements=requirements,
        vague_terms=vague_terms,
        brief_fields=brief_fields,
        checklist=checklist,
        questions=questions,
        email_subject=f"Quick questions to finalize scope — {project_title}",
        verification_stats=stats,
    )


@app.post("/api/resolve-reply", response_model=ResolveReplyResponse)
async def resolve_reply_endpoint(payload: ResolveReplyRequest, request: Request) -> ResolveReplyResponse:
    _enforce_rate_limit(request)
    reply_text = payload.reply_text.strip()
    if not reply_text:
        raise HTTPException(status_code=400, detail="Please paste the client's follow-up reply before resolving.")

    return await resolve_client_reply(
        original_text=payload.original_text,
        reply_text=reply_text,
        current_items=payload.current_items,
        turn_number=payload.turn_number,
        extraction_mode=payload.extraction_mode,
    )
