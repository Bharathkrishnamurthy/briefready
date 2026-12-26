from __future__ import annotations

import re
from typing import Any
from verifier import VAGUE_LEXICON

# Split text into clauses while preserving exact substrings present in original_text
_CLAUSE_SPLIT_RE = re.compile(r"(?:[\r\n]+|(?<=[.!?])\s+)")

_DELIVERABLE_PATTERNS = [
    (r"\b(\d+\s*[- ]?page[s]?\s+(?:website|site|web\s+app|marketing\s+site|landing\s+page)?)", "Multi-page website deliverable"),
    (r"\b(landing\s+page[s]?|home\s*page|about\s+page|pricing\s+page|contact\s+page|product\s+page[s]?|checkout\s+page)\b", "Web page deliverable"),
    (r"\b(e[- ]?commerce\s+(?:website|site|store|platform)|online\s+store|web\s*store|shopify\s+store)\b", "E-commerce store"),
    (r"\b((?:modern|simple|clean|basic|new|custom|marketing|company|business|portfolio|personal)?\s*(?:website|web\s*app(?:lication)?|web\s*platform|site))\b", "Website / web application"),
    (r"\b((?:ios\s*(?:and|&|/)\s*android|cross[- ]platform|native|mobile)\s+app(?:lication)?|android\s+app|ios\s+app)\b", "Mobile application"),
    (r"\b(saas\s+(?:mvp|app|platform|product|tool)|mvp|prototype|proof\s+of\s+concept|poc)\b", "Product MVP / prototype"),
    (r"\b((?:admin|analytics|client|customer|user|vendor|internal)\s+(?:dashboard|panel|portal))\b", "Dashboard / portal"),
    (r"\b(redesign|rebrand|revamp|rebuild|migration)\b", "Redesign / rebuild scope"),
    (r"\b(rest\s+api|graphql\s+api|backend\s+api|api\s+integration|webhook[s]?|chatbot|ai\s+bot|chrome\s+extension|design\s+system|figma\s+(?:mockups?|prototype|designs?))\b", "Technical / design deliverable"),
    (r"\b(logo|brand\s+guidelines|pitch\s+deck|documentation|readme|user\s+guide|test\s+suite)\b", "Supporting deliverable"),
]

_FEATURE_PATTERNS = [
    (r"\b(user\s+(?:auth(?:entication)?|login|sign[- ]?up|accounts?|registration)|oauth|sso|google\s+login|role[- ]based\s+access)\b", "Authentication & user accounts"),
    (r"\b(product\s+(?:gallery|catalog(?:ue)?|listing[s]?|grid|showcase)|photo\s+gallery|image\s+gallery)\b", "Product gallery / catalog"),
    (r"\b(payment[s]?|checkout|stripe|razorpay|paypal|subscription[s]?|billing|invoic(?:e|ing)|cart|shopping\s+cart)\b", "Cart, checkout & payments"),
    (r"\b(booking[s]?|appointment[s]?|calendar\s+sync|scheduling|slot\s+selection|reservation[s]?)\b", "Booking & scheduling"),
    (r"\b(search|filter(?:ing)?|sorting|facets?)\b", "Search & filtering"),
    (r"\b(contact\s+form|lead\s+form|inquiry\s+form|newsletter\s+(?:signup|form)|waitlist)\b", "Lead / contact capture form"),
    (r"\b(notification[s]?|email\s+alerts?|push\s+notifications?|sms\s+alerts?|whatsapp\s+(?:integration|notifications?))\b", "Notifications & alerts"),
    (r"\b(chat|messaging|comments?|reviews?|ratings?)\b", "Messaging / social interaction"),
    (r"\b(analytics|reporting|export\s+(?:to\s+)?(?:csv|pdf|excel)|pdf\s+export|csv\s+export|metrics?)\b", "Analytics & exports"),
    (r"\b(cms|blog|content\s+management|editable\s+content|strapi|sanity|contentful)\b", "Content management (CMS)"),
    (r"\b(inventory|order\s+tracking|order\s+history|shipping|coupon[s]?|discounts?|wishlist)\b", "Commerce operations"),
    (r"\b(multi[- ]language|localization|i18n|dark\s+mode|responsive|mobile[- ]responsive|accessibility|wcag)\b", "UX & accessibility features"),
    (r"\b(seo|google\s+analytics|ga4|meta\s+tags?|sitemap)\b", "SEO & tracking"),
]

_DATE_PATTERNS = [
    r"\b\d{4}-\d{2}-\d{2}\b",
    r"\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*(?:\s+\d{4})?)\b",
    r"\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)\b",
    r"\b(?:by|before|within|in)\s+(?:\d+\s+(?:day|week|month)s?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|end\s+of\s+(?:the\s+)?(?:week|month|year)|eod|eow)\b",
    r"\b(?:target\s+launch|deadline|launch\s+date|go[- ]live|due)\s*(?:is|:)?\s*[^.,;\n]{2,32}",
    r"\b(?:q[1-4](?:\s+\d{4})?|asap|as soon as possible|quickly|soon|urgent(?:ly)?|tight deadline|fast turnaround|next week-?ish|next week|before\s+(?:the\s+)?(?:festive|holiday|christmas|diwali|new\s+year|summer|winter)\s*(?:season|rush)?|shortly|whenever\s+(?:you\s+)?(?:can|ready|possible))\b",
]

_BUDGET_PATTERNS = [
    r"(?:₹|rs\.?\s*|inr\s*)\d[\d,]*(?:\.\d+)?\s*(?:k|l|lakh|lakhs|cr|crore)?",
    r"(?:\$|usd\s*|€|£)\d[\d,]*(?:\.\d+)?\s*(?:k|m)?(?:\s*(?:-|to|–)\s*(?:\$|usd\s*|€|£)?\d[\d,]*(?:\.\d+)?\s*(?:k|m)?)?",
    r"\b\d[\d,]*\s*(?:usd|inr|eur|gbp)\b",
    r"\b(?:budget|price|cost|quote|fee|rate)\b\s*(?:is|of|around|under|up\s+to|cap|:)?\s*[^.,;\n]{2,36}",
    r"\b(?:affordable|cheap|small budget|low cost|reasonable\s+(?:price|budget|rate|cost)|flexible\s+budget)\b",
]

_CONSTRAINT_PATTERNS = [
    r"\b(react|next\.?js|vue|svelte|angular|tailwind|typescript|node\.?js|python|fastapi|django|flask|postgres(?:ql)?|supabase|firebase|mongodb|wordpress|shopify|webflow|framer|flutter|react\s+native|swift|kotlin|vercel|render|aws|gcp|azure|docker|figma|stripe|razorpay)\b",
    r"\b(no\s+backend|no\s+login|static\s+site|must\s+(?:work|run|support)\s+[^.,;\n]{2,45}|hosted\s+on\s+[^.,;\n]{2,30}|deploy(?:ed)?\s+(?:on|to)\s+[^.,;\n]{2,30})\b",
    r"\b(gdpr|hipaa|pci|soc\s*2|wcag\s*2\.\d(?:\s*aa)?|lighthouse\s*\d+\+?)\b",
    r"\b(brand\s+guidelines|design\s+system|existing\s+(?:codebase|repo|theme|api))\b",
]

_RESPONSIBILITY_PATTERNS = [
    r"\b(?:we(?:'ll|\s+will)|i(?:'ll|\s+will)|client\s+will|our\s+team\s+will)\s+(?:provide|supply|share|send|handle|own|review|approve|write|deliver)[^.,;\n]{0,60}",
    r"\b(?:you(?:'ll|\s+will)|agency\s+will|team\s+will|developer\s+will)\s+(?:provide|build|handle|own|deploy|manage|design|write)[^.,;\n]{0,60}",
    r"\b(?:copy|content|images?|photos?|videos?|logo|brand\s+assets?|domain|hosting|api\s+keys?|credentials?)\s+(?:will\s+be\s+(?:provided|shared|supplied)|are\s+ready|included|already\s+owned|needed)\b",
]

_ACCEPTANCE_PATTERNS = [
    r"\b(?:definition\s+of\s+done|acceptance\s+criteria|success\s+(?:is|means|metric)|done\s+when|ready\s+when|sign[- ]?off\s+(?:after|when|on)|approved\s+when|pass(?:ing)?\s+(?:all\s+)?tests?)\b[^.,;\n]{0,65}",
    r"\b(?:lighthouse\s+score\s*(?:>=|>|above|over)?\s*\d+|zero\s+critical\s+bugs?|uat\s+sign[- ]?off|stakeholder\s+approval)\b",
]


def _find_vague_in_clause(clause: str) -> list[str]:
    found: list[str] = []
    for pattern, _label, _reason, _clar, _blocks in VAGUE_LEXICON:
        m = re.search(pattern, clause, flags=re.IGNORECASE)
        if m:
            txt = clause[m.start() : m.end()]
            if txt.lower() not in {x.lower() for x in found}:
                found.append(txt)
    return found


def _has_blocking_vague(clause: str) -> list[str]:
    found: list[str] = []
    for pattern, _label, _reason, _clar, blocks in VAGUE_LEXICON:
        if not blocks:
            continue
        m = re.search(pattern, clause, flags=re.IGNORECASE)
        if m:
            txt = clause[m.start() : m.end()]
            if txt.lower() not in {x.lower() for x in found}:
                found.append(txt)
    return found


def _split_clauses(text: str) -> list[str]:
    parts: list[str] = []
    for raw in _CLAUSE_SPLIT_RE.split(text):
        cleaned = raw.strip().lstrip("-*•0123456789.) ").strip()
        if cleaned:
            parts.append(cleaned)
    return parts


def _infer_project_title(text: str, explicit_name: str | None) -> str:
    if explicit_name and explicit_name.strip():
        return explicit_name.strip()
    lower = text.lower()
    checks = [
        ("e-commerce", "E-Commerce Storefront"),
        ("ecommerce", "E-Commerce Storefront"),
        ("online store", "Online Storefront"),
        ("shopify", "Shopify Store Project"),
        ("saas", "SaaS MVP Build"),
        ("booking", "Booking App Project"),
        ("dashboard", "Dashboard & Analytics App"),
        ("admin panel", "Admin Panel Project"),
        ("portal", "Client Portal Project"),
        ("mobile app", "Mobile App Build"),
        ("ios", "Mobile App Build"),
        ("android", "Mobile App Build"),
        ("landing page", "Landing Page Project"),
        ("redesign", "Website Redesign"),
        ("website", "Website Project"),
        ("web app", "Web Application Project"),
        ("api", "API Integration Project"),
        ("chatbot", "AI Assistant / Chatbot"),
    ]
    for needle, title in checks:
        if needle in lower:
            return title
    first_words = re.sub(r"\s+", " ", text.strip()).split()[:5]
    return " ".join(first_words).rstrip(".,;:") + ("..." if len(first_words) == 5 else "")


def _clean_quote_slice(text: str, clause: str) -> str:
    """Return a clean substring guaranteed to appear in `text`."""
    idx = text.find(clause)
    if idx != -1:
        return text[idx : idx + len(clause)]
    # Fallback trim
    trimmed = clause.strip(" ,;:")
    idx = text.lower().find(trimmed.lower())
    if idx != -1:
        return text[idx : idx + len(trimmed)]
    return clause


def extract_deterministic(text: str, project_name: str | None = None) -> dict[str, Any]:
    """
    Deterministic, rule-based structured extractor that mimics the exact JSON contract
    of the LLM extractor. Produces strictly quote-grounded items plus missing-decision gaps.
    """
    clauses = _split_clauses(text)
    requirements: list[dict[str, Any]] = []
    checklist: list[dict[str, Any]] = []
    questions: list[dict[str, Any]] = []

    seen_req_keys: set[str] = set()
    has_category: dict[str, bool] = {
        "deliverables": False,
        "features": False,
        "constraints": False,
        "dates": False,
        "responsibilities": False,
        "budget": False,
        "acceptance": False,
    }
    has_confirmed_by_cat: dict[str, list[dict[str, str]]] = {k: [] for k in has_category}

    def add_req(
        category: str,
        title: str,
        detail: str,
        status: str,
        quote: str | None,
        vague_terms: list[str] | None = None,
        dedup_key: str | None = None,
    ) -> str | None:
        key = (dedup_key or f"{category}:{title.lower()}").strip()
        if key in seen_req_keys:
            return None
        seen_req_keys.add(key)
        rid = f"req-{len(requirements) + 1}"
        requirements.append(
            {
                "id": rid,
                "category": category,
                "title": title,
                "detail": detail,
                "status": status,
                "source_quote": quote,
                "vague_terms": vague_terms or [],
            }
        )
        if category in has_category:
            has_category[category] = True
            if status == "confirmed" and quote:
                has_confirmed_by_cat[category].append({"title": title, "quote": quote})
        return rid

    # 1. Extract deliverables
    for clause in clauses:
        matched_deliv = False
        for pattern, label in _DELIVERABLE_PATTERNS:
            m = re.search(pattern, clause, flags=re.IGNORECASE)
            if not m:
                continue
            phrase = _clean_quote_slice(text, clause) if len(clause) <= 130 else _clean_quote_slice(text, m.group(0))
            vague_in_match = _find_vague_in_clause(m.group(0))
            blocking = _has_blocking_vague(phrase)
            # Determine if deliverable count/type is concrete or fuzzy
            has_number = bool(re.search(r"\b\d+\b", phrase))
            specific_type = any(
                k in m.group(0).lower()
                for k in ("landing page", "home page", "about page", "pricing page", "contact page", "product page", "checkout page", "rest api", "graphql", "figma", "pitch deck", "logo", "e-commerce", "ecommerce", "shopify", "ios", "android", "saas")
            )
            status = "confirmed" if (has_number or specific_type) and not vague_in_match else "unclear"
            if re.search(r"\b(etc\.?|and more|some|few|several|various|modern|simple|basic|nice)\b", m.group(0), flags=re.IGNORECASE):
                status = "unclear"

            pretty_target = m.group(0).strip()
            pretty_target = pretty_target[0].upper() + pretty_target[1:]
            detail = (
                "Explicit deliverable stated in the client request."
                if status == "confirmed"
                else "Deliverable is mentioned, but exact scope/count or design expectations remain ambiguous."
            )
            rid = add_req(
                "deliverables",
                pretty_target if len(pretty_target) <= 64 else label,
                detail,
                status,
                phrase,
                vague_terms=vague_in_match if (status == "unclear" and vague_in_match) else (blocking if status == "unclear" else []),
                dedup_key=f"deliv:{label}:{m.group(0).lower()[:24]}",
            )
            if rid:
                checklist.append(
                    {
                        "id": f"chk-{len(checklist) + 1}",
                        "label": pretty_target if len(pretty_target) <= 80 else label,
                        "category": "deliverables",
                        "status": "confirmed" if status == "confirmed" else "tbc",
                        "source_quote": phrase,
                    }
                )
            matched_deliv = True
            if matched_deliv and len(clause) > 130:
                continue
            break

    # 2. Extract features
    for clause in clauses:
        for pattern, label in _FEATURE_PATTERNS:
            m = re.search(pattern, clause, flags=re.IGNORECASE)
            if not m:
                continue
            fuzzy_list = bool(re.search(r"\b(etc\.?|and more|things like|something like|similar to|maybe|possibly|nice to have|if possible)\b", clause, flags=re.IGNORECASE))
            # Narrow the quote to the specific feature phrase when comma-separated so sibling cards don't share unrelated vague words
            narrow_quote = clause
            for chunk in re.split(r"(?<=[,])\s+|\s+(?:and|with)\s+", clause):
                if re.search(pattern, chunk, flags=re.IGNORECASE) and len(chunk.strip(" ,.;")) >= 4:
                    narrow_quote = _clean_quote_slice(text, chunk.strip(" ,.;"))
                    break
            else:
                narrow_quote = _clean_quote_slice(text, clause) if len(clause) <= 130 else _clean_quote_slice(text, m.group(0))
            quote = narrow_quote
            status = "unclear" if fuzzy_list or ("basic" in m.group(0).lower()) or (label == "SEO & tracking" and "seo-friendly" in quote.lower()) else "confirmed"
            card_vague = _find_vague_in_clause(quote) if status == "unclear" else []
            feat_detail = (
                f"Explicitly requested capability referencing \"{m.group(0).strip()}\"."
                if status == "confirmed"
                else (
                    "Target keywords, pages, and SEO scope (basic meta tags vs. full technical SEO/schema) are not stated."
                    if label == "SEO & tracking"
                    else f"Capability mentioned (\"{m.group(0).strip()}\"), but exact scope or priority is unsettled."
                )
            )
            rid = add_req(
                "features",
                label,
                feat_detail,
                status,
                quote,
                vague_terms=card_vague,
                dedup_key=f"feat:{label}",
            )
            if rid:
                checklist.append(
                    {
                        "id": f"chk-{len(checklist) + 1}",
                        "label": label,
                        "category": "features",
                        "status": "confirmed" if status == "confirmed" else "tbc",
                        "source_quote": quote,
                    }
                )

    # 3. Extract dates / timelines (merge multiple vague urgency cues into ONE crisp card)
    found_concrete_date = False
    vague_time_terms: list[str] = []
    vague_time_quote: str | None = None
    for clause in clauses:
        for idx, pattern in enumerate(_DATE_PATTERNS):
            m = re.search(pattern, clause, flags=re.IGNORECASE)
            if not m:
                continue
            match_txt = _clean_quote_slice(text, m.group(0))
            is_vague_time = (
                idx == len(_DATE_PATTERNS) - 1
                or bool(_has_blocking_vague(match_txt))
                or bool(re.search(r"\bq[1-4](?:\s+\d{4})?\b", match_txt, flags=re.IGNORECASE))
            )
            if not is_vague_time:
                found_concrete_date = True
                quote = _clean_quote_slice(text, clause) if len(clause) <= 130 else match_txt
                add_req(
                    "dates",
                    "Target deadline / timeline",
                    f"Specific timeframe stated: \"{match_txt}\".",
                    "confirmed",
                    quote,
                    vague_terms=[],
                    dedup_key=f"date:{match_txt.lower()[:28]}",
                )
            else:
                if match_txt.lower() not in {t.lower() for t in vague_time_terms}:
                    vague_time_terms.append(match_txt)
                if vague_time_quote is None:
                    vague_time_quote = _clean_quote_slice(text, clause) if len(clause) <= 130 else match_txt
            break

    if vague_time_terms and vague_time_quote:
        # Only list vague time term(s) present verbatim inside the cited quote (zero cross-sentence mismatch)
        terms_in_quote = [t for t in vague_time_terms[:3] if t.lower() in vague_time_quote.lower()]
        if not terms_in_quote:
            terms_in_quote = [vague_time_terms[0]]
        joined_terms = " and ".join(f"\"{t}\"" for t in terms_in_quote)
        add_req(
            "dates",
            f"Unclear timeline ({', '.join(terms_in_quote)})",
            f"Timeline uses {joined_terms} — no firm calendar date or milestone schedule is confirmed.",
            "unclear",
            vague_time_quote,
            vague_terms=terms_in_quote,
            dedup_key="date:merged-vague",
        )

    # 4. Extract budget & commercial terms (never misclassify pure design/style phrases as budget)
    _DESIGN_STYLE_RE = re.compile(r"\b(?:premium|sleek|modern|clean|similar\s+to|look\s+and\s+feel)\b", flags=re.IGNORECASE)
    _CURRENCY_OR_COST_RE = re.compile(r"(?:[₹$€£]|\b(?:usd|inr|eur|gbp|budget|price|cost|quote|fee|rate|affordable|cheap|paid|fixed)\b)", flags=re.IGNORECASE)
    for clause in clauses:
        if _DESIGN_STYLE_RE.search(clause) and not _CURRENCY_OR_COST_RE.search(clause):
            continue
        for idx, pattern in enumerate(_BUDGET_PATTERNS):
            m = re.search(pattern, clause, flags=re.IGNORECASE)
            if not m:
                continue
            match_txt = _clean_quote_slice(text, m.group(0))
            has_numeric = bool(re.search(r"\d", match_txt))
            is_vague_budget = (not has_numeric) or idx == len(_BUDGET_PATTERNS) - 1 or bool(_has_blocking_vague(match_txt))
            status = "confirmed" if has_numeric and not is_vague_budget else "unclear"
            quote = _clean_quote_slice(text, clause) if len(clause) <= 130 else match_txt
            add_req(
                "budget",
                "Stated budget" if status == "confirmed" else "Unclear budget expectation",
                (
                    f"Budget figure stated in request: \"{match_txt}\"."
                    if status == "confirmed"
                    else "Budget language appears, but no numeric cap or payment milestone structure is confirmed."
                ),
                status,
                quote,
                vague_terms=_find_vague_in_clause(quote) if is_vague_budget else [],
                dedup_key=f"budget:{status}:{match_txt.lower()[:20]}",
            )
            break

    # 5. Extract constraints & tech stack
    for clause in clauses:
        tech_hits: list[str] = []
        for pattern in _CONSTRAINT_PATTERNS:
            for m in re.finditer(pattern, clause, flags=re.IGNORECASE):
                val = m.group(0).strip()
                if val.lower() not in {t.lower() for t in tech_hits}:
                    tech_hits.append(val)
        if tech_hits:
            quote = _clean_quote_slice(text, clause) if len(clause) <= 140 else _clean_quote_slice(text, tech_hits[0])
            label = f"Technical constraint: {', '.join(tech_hits[:3])}"
            rid = add_req(
                "constraints",
                label,
                f"Explicit technical/platform requirement referencing {', '.join(tech_hits[:4])}.",
                "confirmed",
                quote,
                dedup_key=f"constraint:{','.join(sorted(t.lower() for t in tech_hits[:3]))}",
            )
            if rid:
                checklist.append(
                    {
                        "id": f"chk-{len(checklist) + 1}",
                        "label": f"Verify compatibility with {', '.join(tech_hits[:3])}",
                        "category": "constraints",
                        "status": "confirmed",
                        "source_quote": quote,
                    }
                )

    # 6. Extract responsibilities & client-supplied assets
    for clause in clauses:
        for pattern in _RESPONSIBILITY_PATTERNS:
            m = re.search(pattern, clause, flags=re.IGNORECASE)
            if not m:
                continue
            match_txt = _clean_quote_slice(text, m.group(0))
            is_fuzzy_owner = bool(
                re.search(r"\b(later|handle\s+everything|end[- ]to[- ]end|turnkey|full\s+package|tbd|tbc|your\s+call)\b", clause, flags=re.IGNORECASE)
            )
            status = "unclear" if is_fuzzy_owner else "confirmed"
            quote = _clean_quote_slice(text, clause) if len(clause) <= 140 else match_txt
            title = (
                "Ownership / asset responsibility"
                if status == "confirmed"
                else f"Unclear ownership: \"{match_txt[:42]}{'…' if len(match_txt) > 42 else ''}\""
            )
            detail = (
                "Responsibility explicitly noted in the request."
                if status == "confirmed"
                else (
                    "Content delivery date not set — client said they will share it \"later\"."
                    if "later" in match_txt.lower()
                    else f"Phrase \"{match_txt}\" leaves handoff timing or responsibility boundary unsettled."
                )
            )
            add_req(
                "responsibilities",
                title,
                detail,
                status,
                quote,
                vague_terms=_find_vague_in_clause(match_txt) if status == "unclear" else [],
                dedup_key=f"resp:{match_txt.lower()[:28]}",
            )
            break

    # 7. Extract acceptance criteria / definition of done
    for clause in clauses:
        for pattern in _ACCEPTANCE_PATTERNS:
            m = re.search(pattern, clause, flags=re.IGNORECASE)
            if not m:
                continue
            quote = _clean_quote_slice(text, clause) if len(clause) <= 140 else _clean_quote_slice(text, m.group(0))
            add_req(
                "acceptance",
                "Acceptance criteria / sign-off",
                "Completion or sign-off condition explicitly stated.",
                "confirmed",
                quote,
                dedup_key=f"acc:{quote.lower()[:28]}",
            )
            break

    # 7b. Detect technical contradictions (e.g., "static site" + "real-time chat/auth/login")
    has_static = re.search(r"\b(?:static\s+(?:site|website|html)|no\s+backend)\b", text, flags=re.IGNORECASE)
    has_dynamic = re.search(
        r"\b(real[- ]?time\s+chat|websocket[s]?|live\s+chat|user\s+auth(?:entication)?|login|sign[- ]?up|database|admin\s+dashboard|stripe\s+subscriptions?|checkout)\b",
        text,
        flags=re.IGNORECASE,
    )
    if has_static and has_dynamic:
        static_phrase = _clean_quote_slice(text, has_static.group(0))
        dynamic_phrase = _clean_quote_slice(text, has_dynamic.group(0))
        rid = add_req(
            "constraints",
            "Contradictory architecture requirement",
            f"Request asks for both \"{static_phrase}\" and \"{dynamic_phrase}\" — a purely static/no-backend site cannot support real-time or authenticated features natively.",
            "unclear",
            static_phrase,
            vague_terms=[dynamic_phrase],
            dedup_key="contradiction:static-dynamic",
        )
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": f"You asked for both \"{static_phrase}\" and \"{dynamic_phrase}\". Should we include a backend/API service, or drop the dynamic feature for v1?",
                "why_it_matters": "Resolves a direct technical contradiction before architecture and cost estimation.",
                "risk": "high",
                "category": "constraints",
                "related_item_id": rid,
            }
        )

    # 8. Identify missing scoping decisions (core BriefReady epistemic discipline!)
    if not has_category["deliverables"]:
        rid = add_req(
            "deliverables",
            "Exact deliverables & page/screen count",
            "No concrete deliverable list or quantity was provided in the request.",
            "missing",
            None,
            dedup_key="missing:deliverables",
        )
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": "What exact deliverables (and how many pages, screens, or modules) must be included in version 1?",
                "why_it_matters": "Locks project boundaries before estimating or starting design and build.",
                "risk": "high",
                "category": "deliverables",
                "related_item_id": rid,
            }
        )
    elif not has_confirmed_by_cat["deliverables"]:
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": "How many exact pages/screens are required, and what should each one accomplish?",
                "why_it_matters": "Vague terms like 'modern website' or 'simple app' hide major differences in build effort.",
                "risk": "high",
                "category": "deliverables",
            }
        )

    if not has_category["features"]:
        rid = add_req(
            "features",
            "Core functional requirements & integrations",
            "No specific user actions, forms, authentication, payments, or third-party integrations are stated.",
            "missing",
            None,
            dedup_key="missing:features",
        )
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": "What key actions must users be able to perform (e.g., submit a form, log in, book, pay, search, or edit content)?",
                "why_it_matters": "Functional scope drives backend architecture, timeline, and third-party costs.",
                "risk": "high",
                "category": "features",
                "related_item_id": rid,
            }
        )

    if not has_category["dates"] or not found_concrete_date:
        if not has_category["dates"]:
            rid = add_req(
                "dates",
                "Target launch date & milestones",
                "No deadline, kickoff date, or review schedule is stated in the request.",
                "missing",
                None,
                dedup_key="missing:dates",
            )
        else:
            rid = next((r["id"] for r in requirements if r["category"] == "dates"), None)
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": "What is your target launch date (with any hard external event or deadline), and when would you like to review the first draft?",
                "why_it_matters": "Replaces ambiguous urgency ('quickly' / 'ASAP') with realistic delivery milestones.",
                "risk": "high",
                "category": "dates",
                "related_item_id": rid,
            }
        )

    if not has_category["responsibilities"]:
        rid = add_req(
            "responsibilities",
            "Content, media & brand asset ownership",
            "It is not stated who will supply copywriting, logo, images, domain, hosting accounts, or API credentials.",
            "missing",
            None,
            dedup_key="missing:responsibilities",
        )
        checklist.append(
            {
                "id": f"chk-{len(checklist) + 1}",
                "label": "Confirm who supplies final copy, brand assets, and hosting accounts",
                "category": "responsibilities",
                "status": "tbc",
                "source_quote": None,
            }
        )
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": "Will your team provide final copy, logo, and images, or should we include content/design creation—and when will those assets be ready?",
                "why_it_matters": "Missing client assets are the #1 cause of stalled launches and unpaid waiting time.",
                "risk": "high",
                "category": "responsibilities",
                "related_item_id": rid,
            }
        )

    if not has_category["budget"]:
        rid = add_req(
            "budget",
            "Budget range & payment terms",
            "No budget range, billing model, or milestone schedule is stated.",
            "missing",
            None,
            dedup_key="missing:budget",
        )
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": "What budget range have you allocated for this project so we can tailor the v1 scope to fit?",
                "why_it_matters": "Aligns expectations early before writing a detailed proposal.",
                "risk": "medium",
                "category": "budget",
                "related_item_id": rid,
            }
        )

    if not has_category["constraints"]:
        rid = add_req(
            "constraints",
            "Platform, tech stack & hosting constraints",
            "No preferred framework, CMS, browser/device matrix, or hosting environment is confirmed.",
            "missing",
            None,
            dedup_key="missing:constraints",
        )
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": "Do you have a required platform or tech stack (e.g., existing CMS, hosting account, or specific integrations) we must build on?",
                "why_it_matters": "Avoids choosing tools that conflict with your team's maintenance or hosting setup.",
                "risk": "medium",
                "category": "constraints",
                "related_item_id": rid,
            }
        )

    if not has_category["acceptance"]:
        rid = add_req(
            "acceptance",
            "Definition of done & sign-off criteria",
            "No clear approval process, revision limit, or measurable acceptance criteria are mentioned.",
            "missing",
            None,
            dedup_key="missing:acceptance",
        )
        checklist.append(
            {
                "id": f"chk-{len(checklist) + 1}",
                "label": "Agree on sign-off criteria and included revision rounds",
                "category": "acceptance",
                "status": "tbc",
                "source_quote": None,
            }
        )
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": "What will count as 'done' for sign-off (e.g., key flows tested, mobile check, launch on your domain), and who gives final approval?",
                "why_it_matters": "Prevents endless post-delivery tweaks and protects both parties at handoff.",
                "risk": "low",
                "category": "acceptance",
                "related_item_id": rid,
            }
        )

    # Extra question if style/visual vague terms appear anywhere in request
    vague_all = _find_vague_in_clause(text)
    if any(t.lower() in {"modern", "clean", "sleek", "minimal", "nice", "premium", "professional"} for t in vague_all):
        questions.append(
            {
                "id": f"q-{len(questions) + 1}",
                "question": "Can you share 2–3 reference sites or examples that capture the look and tone you have in mind?",
                "why_it_matters": "Translates subjective style words into concrete visual benchmarks.",
                "risk": "low",
                "category": "deliverables",
            }
        )

    # Build Draft Brief Fields — strictly only confirmed facts populated; everything else TBC!
    def _build_field(key: str, label: str, cat: str) -> dict[str, Any]:
        confirmed_items = has_confirmed_by_cat.get(cat, [])
        if not confirmed_items:
            return {"key": key, "label": label, "value": "To be confirmed", "is_confirmed": False, "source_quote": None}
        summary = "; ".join(item["title"] for item in confirmed_items[:4])
        return {
            "key": key,
            "label": label,
            "value": summary,
            "is_confirmed": True,
            "source_quote": confirmed_items[0]["quote"],
        }

    confirmed_delivs = has_confirmed_by_cat["deliverables"]
    confirmed_feats = has_confirmed_by_cat["features"]
    if confirmed_delivs:
        summary_val = "Confirmed scope includes: " + "; ".join(i["title"] for i in confirmed_delivs[:3]) + "."
        if confirmed_feats:
            summary_val += " Key features: " + ", ".join(i["title"] for i in confirmed_feats[:3]) + "."
        summary_field = {
            "key": "summary",
            "label": "Project Summary",
            "value": summary_val,
            "is_confirmed": True,
            "source_quote": confirmed_delivs[0]["quote"],
        }
    else:
        summary_field = {
            "key": "summary",
            "label": "Project Summary",
            "value": "To be confirmed",
            "is_confirmed": False,
            "source_quote": None,
        }

    brief_fields = [
        summary_field,
        _build_field("deliverables", "Scope & Deliverables", "deliverables"),
        _build_field("features", "Features & Capabilities", "features"),
        _build_field("constraints", "Constraints & Tech Stack", "constraints"),
        _build_field("timeline", "Timeline & Deadlines", "dates"),
        _build_field("responsibilities", "Client vs. Team Responsibilities", "responsibilities"),
        _build_field("budget", "Budget & Commercial Terms", "budget"),
        _build_field("acceptance", "Definition of Done / Acceptance Criteria", "acceptance"),
    ]

    # Cap questions at 7 crisp, highest-value items
    risk_rank = {"high": 0, "medium": 1, "low": 2}
    questions.sort(key=lambda q: risk_rank.get(q["risk"], 1))
    questions = questions[:7]

    return {
        "project_title": _infer_project_title(text, project_name),
        "requirements": requirements,
        "vague_terms": [],
        "brief_fields": brief_fields,
        "checklist": checklist,
        "questions": questions,
    }
