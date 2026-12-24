from __future__ import annotations

import re
from typing import Any, Literal

DomainProfileId = Literal["general", "ecommerce", "saas", "mobile"]

DOMAIN_PROFILES: dict[str, dict[str, Any]] = {
    "general": {
        "id": "general",
        "label": "General Website",
        "badge": "General Website Check",
        "description": "Marketing sites, portfolios, landing pages, and small-business web builds.",
        "sample_reply": (
            "Great questions! Let's confirm 5 pages total (Home, About, Services, Blog, Contact). "
            "Target launch is 2027-02-10, with first draft review on 2027-01-25. "
            "Budget is $3,500 fixed fee. We will provide final copy, brand logo, and domain login by 2027-01-12. "
            "We need a CMS (Sanity) so our team can edit blog posts. Sign-off is Lighthouse above 90 and mobile testing on iOS/Android."
        ),
        "checks": [
            {
                "id": "dom-gen-pages",
                "title": "Exact page count & sitemap",
                "category": "deliverables",
                "missing_detail": "Number of pages and each page's purpose are not explicitly listed.",
                "question": "How many exact pages are included in version 1, and what is the goal of each page?",
                "why_it_matters": "Prevents scope creep from uncounted pages and custom layouts.",
                "risk": "high",
                "present_patterns": [r"\b\d+\s*[- ]?page[s]?\b", r"\bsitemap\b", r"\bhome\s*page\b.*\bcontact\s*page\b"],
            },
            {
                "id": "dom-gen-cms",
                "title": "CMS & self-editing needs",
                "category": "features",
                "missing_detail": "It is unstated whether the client needs a CMS to edit copy, blogs, or images after launch.",
                "question": "Do you need a CMS (e.g., Sanity, Webflow, WordPress) to edit text/blog posts yourselves after launch?",
                "why_it_matters": "Adding a CMS later requires schema modeling and admin setup.",
                "risk": "medium",
                "present_patterns": [r"\bcms\b", r"\bstrapi\b", r"\bsanity\b", r"\bcontentful\b", r"\bwordpress\b", r"\beditable\s+content\b", r"\bstatic\s+(?:site|html)\b"],
            },
            {
                "id": "dom-gen-responsive",
                "title": "Browser, device & accessibility baseline",
                "category": "constraints",
                "missing_detail": "Target devices, browsers, or WCAG accessibility standards are not specified.",
                "question": "Are there specific devices, browsers, or accessibility standards (e.g., WCAG 2.1 AA) we must meet?",
                "why_it_matters": "Defines QA testing scope and compliance requirements before launch.",
                "risk": "low",
                "present_patterns": [r"\bwcag\b", r"\baccessibility\b", r"\bmobile[- ]responsive\b", r"\bresponsive\b", r"\bios\s*/\s*android\b"],
            },
        ],
    },
    "ecommerce": {
        "id": "ecommerce",
        "label": "E-Commerce Store",
        "badge": "E-Commerce Check",
        "description": "Online storefronts, catalogs, checkout flows, and physical or digital retail.",
        "sample_reply": (
            "Here are the missing details: we have 45 SKUs across 4 candle categories. "
            "Use Razorpay as the payment gateway (UPI + cards). "
            "Flat ₹99 shipping across India, free above ₹1,500, and 18% GST included in prices. "
            "Returns are allowed within 7 days for damaged items only. "
            "Inventory can be managed manually in the admin panel (no external ERP sync). "
            "Target launch is 2027-02-01 and fixed budget is ₹65,000. We'll send product photos by 2027-01-10."
        ),
        "checks": [
            {
                "id": "dom-eco-gateway",
                "title": "Payment gateway & methods",
                "category": "features",
                "missing_detail": "No specific payment provider (e.g., Razorpay, Stripe, PayPal, COD) or supported methods are confirmed.",
                "question": "Which payment gateway (e.g., Razorpay, Stripe, PayPal) and payment methods (cards, UPI, COD) must be integrated?",
                "why_it_matters": "Gateway onboarding, webhook verification, and fees directly affect checkout build and launch date.",
                "risk": "high",
                "present_patterns": [r"\bstripe\b", r"\brazorpay\b", r"\bpaypal\b", r"\bcod\b", r"\bcash\s+on\s+delivery\b", r"\bupi\b", r"\bpayment\s+gateway\b", r"\bshopify\s+payments\b"],
            },
            {
                "id": "dom-eco-shipping-tax",
                "title": "Shipping zones, rates & tax/GST rules",
                "category": "constraints",
                "missing_detail": "Shipping regions, rate logic (flat, weight-based, free threshold), and GST/VAT tax rules are unstated.",
                "question": "Which regions do you ship to, how should shipping rates be calculated, and are taxes/GST included or added at checkout?",
                "why_it_matters": "Incorrect tax/shipping logic blocks legal invoicing and checkout readiness.",
                "risk": "high",
                "present_patterns": [r"\bshipping\b", r"\bgst\b", r"\bvat\b", r"\btax(?:es)?\b", r"\bdelivery\s+(?:fee|rate|zone|charge)s?\b", r"\bfree\s+shipping\b"],
            },
            {
                "id": "dom-eco-sku",
                "title": "SKU / product catalog count & variants",
                "category": "deliverables",
                "missing_detail": "Total number of products/SKUs and variant types (size, color, scent, bundles) are not stated.",
                "question": "How many SKUs/products will launch in v1, and do products have variants (size, scent, color) or bundles?",
                "why_it_matters": "Catalog size and variants determine data entry, filter complexity, and image volume.",
                "risk": "high",
                "present_patterns": [r"\bskus?\b", r"\b\d+\s+products?\b", r"\b\d+\s+items?\b", r"\bcatalog\s+size\b", r"\bvariants?\b"],
            },
            {
                "id": "dom-eco-returns",
                "title": "Return, refund & cancellation policy",
                "category": "acceptance",
                "missing_detail": "Return window, refund flow, and order-cancellation rules are missing.",
                "question": "What is your return, cancellation, and refund policy (e.g., 7-day damaged-only vs. no-questions returns)?",
                "why_it_matters": "Required for policy pages, automated email copy, and payment-gateway approval.",
                "risk": "medium",
                "present_patterns": [r"\breturns?\b", r"\brefunds?\b", r"\bcancellation\b", r"\bexchange\s+policy\b"],
            },
            {
                "id": "dom-eco-inventory",
                "title": "Inventory sync & fulfillment ownership",
                "category": "features",
                "missing_detail": "Not stated whether inventory is tracked inside the store or synced with an external ERP/POS/warehouse.",
                "question": "Will inventory be managed manually in the store admin, or must it sync with an external ERP/POS/warehouse system?",
                "why_it_matters": "External stock sync adds webhook, conflict-resolution, and monitoring effort.",
                "risk": "medium",
                "present_patterns": [r"\binventory\b", r"\berp\b", r"\bstock\s+(?:sync|tracking|management)\b", r"\bwarehouse\b", r"\bpos\b"],
            },
        ],
    },
    "saas": {
        "id": "saas",
        "label": "SaaS MVP",
        "badge": "SaaS MVP Check",
        "description": "Multi-user web apps, dashboards, B2B tools, and subscription platforms.",
        "sample_reply": (
            "Answers for the SaaS MVP: we need Google OAuth + email/password login with 3 roles (Admin, Editor, Viewer). "
            "Billing uses Stripe subscriptions (Free, Pro $29/mo, Team $99/mo). "
            "Yes, multi-tenant workspaces with strict org-level data isolation are required. "
            "Core integrations are Slack webhooks and Resend for transactional emails. "
            "Users must export reports as CSV and PDF. Target beta launch is 2027-03-01 with $9,000 fixed budget."
        ),
        "checks": [
            {
                "id": "dom-saas-auth-roles",
                "title": "Authentication & user roles (RBAC)",
                "category": "features",
                "missing_detail": "Login methods and user permission roles (e.g., Admin, Member, Viewer) are not fully defined.",
                "question": "Which login methods (email/password, Google OAuth, SSO) and user roles/permissions are needed in v1?",
                "why_it_matters": "RBAC and auth rules shape database schema, API guards, and UI navigation.",
                "risk": "high",
                "present_patterns": [r"\brbac\b", r"\buser\s+roles?\b", r"\badmin\b.*\b(?:member|viewer|editor)\b", r"\brole[- ]based\b", r"\bsso\b", r"\bpermissions?\b"],
            },
            {
                "id": "dom-saas-billing",
                "title": "Billing model & subscription tiers",
                "category": "budget",
                "missing_detail": "Pricing tiers, trial rules, metering, or subscription billing provider behavior are unstated.",
                "question": "Which subscription model is needed in v1 (free vs. paid tiers, monthly/annual, seat-based, or usage-based) and via which provider?",
                "why_it_matters": "Billing webhooks, dunning, and plan gating are frequent hidden complexity in MVPs.",
                "risk": "high",
                "present_patterns": [r"\bsubscription[s]?\b", r"\bpricing\s+tiers?\b", r"\bseat[- ]based\b", r"\bfree\s+trial\b", r"\bpro\s+plan\b", r"\bstripe\s+billing\b", r"\bmonthly\b"],
            },
            {
                "id": "dom-saas-multitenancy",
                "title": "Multi-tenancy & org data isolation",
                "category": "constraints",
                "missing_detail": "It is unstated whether accounts belong to isolated team workspaces/organizations or single users.",
                "question": "Is this single-user accounts, or multi-tenant team workspaces with org-level data isolation and invites?",
                "why_it_matters": "Retrofitting multi-tenancy after launch is one of the costliest SaaS refactors.",
                "risk": "high",
                "present_patterns": [r"\bmulti[- ]?tenant\b", r"\bmulti[- ]?tenancy\b", r"\bworkspaces?\b", r"\borg(?:anization)?[- ]level\b", r"\bteam\s+invites?\b", r"\bsingle[- ]user\b"],
            },
            {
                "id": "dom-saas-integrations",
                "title": "Core third-party API integrations",
                "category": "features",
                "missing_detail": "External APIs, webhooks, email/SMS providers, or CRM integrations are not specified.",
                "question": "Which exact third-party integrations or webhooks (e.g., Slack, Zapier, email provider, CRM) are mandatory for v1?",
                "why_it_matters": "Each external API adds auth tokens, rate limits, retries, and testing time.",
                "risk": "medium",
                "present_patterns": [r"\bwebhook[s]?\b", r"\bslack\b", r"\bzapier\b", r"\bresend\b", r"\bsendgrid\b", r"\bapi\s+integration[s]?\b", r"\bcrm\b", r"\bthird[- ]party\b"],
            },
            {
                "id": "dom-saas-export",
                "title": "Data export & account deletion",
                "category": "features",
                "missing_detail": "Report export formats (CSV/PDF/JSON) and GDPR data-deletion expectations are not stated.",
                "question": "Do users need data exports (CSV, PDF, JSON) or self-serve account/data deletion for compliance?",
                "why_it_matters": "Avoids late requests for reporting jobs or privacy compliance features.",
                "risk": "low",
                "present_patterns": [r"\bcsv\b", r"\bpdf\s+export\b", r"\bexport\b", r"\bgdpr\b", r"\bdata\s+deletion\b", r"\baudit\s+log[s]?\b"],
            },
        ],
    },
    "mobile": {
        "id": "mobile",
        "label": "Mobile App",
        "badge": "Mobile App Check",
        "description": "iOS, Android, and cross-platform native or React Native / Flutter apps.",
        "sample_reply": (
            "Confirming mobile details: build for both iOS and Android using React Native. "
            "Push notifications are required for booking reminders and status updates (Firebase Cloud Messaging). "
            "Basic offline support is needed so users can view saved bookings without internet, syncing when back online. "
            "Our company already owns both the Apple Developer and Google Play Console accounts and will handle store review ownership. "
            "Target beta is 2027-02-20 with a $7,500 fixed budget."
        ),
        "checks": [
            {
                "id": "dom-mob-platforms",
                "title": "iOS vs. Android target platforms",
                "category": "constraints",
                "missing_detail": "Whether v1 targets iOS only, Android only, or both (and native vs. cross-platform) is not confirmed.",
                "question": "Is v1 targeting iOS only, Android only, or both—and do you prefer cross-platform (Flutter/React Native) or native?",
                "why_it_matters": "Target platforms double testing, permissions, and device-specific QA effort.",
                "risk": "high",
                "present_patterns": [r"\bios\b", r"\bandroid\b", r"\bflutter\b", r"\breact\s+native\b", r"\bswift\b", r"\bkotlin\b", r"\bcross[- ]platform\b"],
            },
            {
                "id": "dom-mob-push",
                "title": "Push notifications & triggers",
                "category": "features",
                "missing_detail": "Push notification provider (FCM/APNs), opt-in flow, and trigger events are not specified.",
                "question": "Do you need push notifications in v1, and which exact events should trigger them?",
                "why_it_matters": "Requires FCM/APNs setup, device tokens, and background delivery handling.",
                "risk": "medium",
                "present_patterns": [r"\bpush\s+notification[s]?\b", r"\bfcm\b", r"\bapns\b", r"\bfirebase\s+cloud\b"],
            },
            {
                "id": "dom-mob-offline",
                "title": "Offline support & sync behavior",
                "category": "constraints",
                "missing_detail": "Expected app behavior without internet connectivity (read-only cache vs. offline queue/sync) is unstated.",
                "question": "Should the app work offline (e.g., cached read-only view or offline edits that sync later), or is online-only acceptable?",
                "why_it_matters": "True offline-first sync significantly increases local state and conflict complexity.",
                "risk": "medium",
                "present_patterns": [r"\boffline\b", r"\bonline[- ]only\b", r"\blocal\s+cache\b", r"\bsync(?:ing)?\s+when\b"],
            },
            {
                "id": "dom-mob-store",
                "title": "App Store & Play Store release ownership",
                "category": "responsibilities",
                "missing_detail": "Who owns the Apple Developer / Google Play Console accounts, store assets, and review compliance is missing.",
                "question": "Do you already own Apple Developer and Google Play Console accounts, and who owns store screenshots and review submissions?",
                "why_it_matters": "Account verification and App Store review delays frequently stall launch timelines.",
                "risk": "high",
                "present_patterns": [r"\bapp\s+store\b", r"\bplay\s+store\b", r"\bplay\s+console\b", r"\bapple\s+developer\b", r"\btestflight\b", r"\brelease\s+ownership\b"],
            },
        ],
    },
}


def list_domain_profiles() -> list[dict[str, str]]:
    return [
        {
            "id": p["id"],
            "label": p["label"],
            "badge": p["badge"],
            "description": p["description"],
            "sample_reply": p["sample_reply"],
            "check_count": len(p["checks"]),
        }
        for p in DOMAIN_PROFILES.values()
    ]


def get_domain_profile(profile_id: str | None) -> dict[str, Any]:
    key = (profile_id or "general").strip().lower()
    return DOMAIN_PROFILES.get(key, DOMAIN_PROFILES["general"])


def apply_domain_checks(
    original_text: str,
    profile_id: str | None,
    requirements: list[Any],
    checklist: list[Any],
    questions: list[Any],
) -> tuple[list[Any], list[Any], list[Any], int]:
    """
    Merges domain-specific Missing checks into the verified output without inventing answers.
    Only appends a check if neither the source text nor an existing requirement already addresses it.
    Returns (requirements, checklist, questions, added_count).
    """
    from schemas import ChecklistItem, ClientQuestion, RequirementItem

    profile = get_domain_profile(profile_id)
    badge = profile["badge"]
    low_text = original_text.lower()
    existing_titles_blob = " ".join(
        f"{r.title} {r.source_quote or ''}".lower()
        for r in requirements
        if r.status != "missing"
    )
    existing_q_blob = " ".join(q.question.lower() for q in questions)
    risk_order = {"high": 0, "medium": 1, "low": 2}

    added = 0
    for check in profile["checks"]:
        covered_in_text = any(re.search(pat, low_text, flags=re.IGNORECASE) for pat in check["present_patterns"])
        if covered_in_text:
            continue
        # Also skip if an extracted confirmed/unclear item already covers this specific check
        covered_in_reqs = any(
            re.search(pat, existing_titles_blob, flags=re.IGNORECASE) for pat in check["present_patterns"]
        )
        if covered_in_reqs:
            continue

        req_id = check["id"]
        if any(r.id == req_id for r in requirements):
            continue

        requirements.append(
            RequirementItem(
                id=req_id,
                category=check["category"],
                title=check["title"],
                detail=check["missing_detail"],
                status="missing",
                original_status=None,
                source_quote=None,
                quote_verified=False,
                quote_span=None,
                quote_indices=None,
                verification_note=f"Flagged by {badge}: not mentioned in the source request.",
                vague_terms=[],
                domain_check=True,
                domain_badge=badge,
            )
        )

        # Add a TBC checklist item for high/medium risk domain gaps
        if check["risk"] in {"high", "medium"}:
            chk_label = f"Confirm {check['title'].lower()} (To be confirmed)"
            if not any(check["title"].lower()[:18] in c.label.lower() for c in checklist):
                checklist.append(
                    ChecklistItem(
                        id=f"chk-{req_id}",
                        label=chk_label,
                        category=check["category"],
                        status="tbc",
                        source_quote=None,
                        quote_verified=False,
                        quote_span=None,
                        quote_indices=None,
                        done=False,
                    )
                )

        # Add a linked question if not already covered
        if check["question"].lower() not in existing_q_blob and not any(
            re.search(pat, existing_q_blob, flags=re.IGNORECASE) for pat in check["present_patterns"]
        ):
            questions.append(
                ClientQuestion(
                    id=f"q-{req_id}",
                    question=check["question"],
                    why_it_matters=f"[{badge}] {check['why_it_matters']}",
                    risk=check["risk"],
                    category=check["category"],
                    related_item_id=req_id,
                    included=True,
                )
            )
            existing_q_blob += " " + check["question"].lower()

        added += 1

    questions.sort(key=lambda q: risk_order.get(q.risk, 1))
    return requirements, checklist, questions, added
