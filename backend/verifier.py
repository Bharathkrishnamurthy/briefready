from __future__ import annotations

import re
from typing import Any
from schemas import (
    ChecklistItem,
    ClientQuestion,
    DraftBriefField,
    RequirementItem,
    TextSpan,
    VagueTermFlag,
    VerificationStats,
)

# Curated lexicon of ambiguous scoping phrases.
# tuple: (regex_pattern, canonical_label, reason, suggested_clarification, blocks_confirmed)
VAGUE_LEXICON: list[tuple[str, str, str, str, bool]] = [
    # Timeline & urgency
    (r"\basap\b", "ASAP", "No firm calendar date or time zone is specified.", "What exact launch date or deadline should we commit to?", True),
    (r"\bas soon as possible\b", "as soon as possible", "Subjective urgency without a concrete target date.", "What is the hard deadline or earliest acceptable launch date?", True),
    (r"\bquickly\b", "quickly", "Delivery speed is undefined; could mean days or weeks.", "How many days or weeks are expected for the first deliverable and final launch?", True),
    (r"\bsoon\b", "soon", "No measurable timeframe is provided.", "Which specific week or date do you need this live?", True),
    (r"\burgent(?:ly)?\b", "urgent", "Signals priority without defining a cutoff date or overtime terms.", "What is the exact date this must be ready, and is there flexibility for phasing?", True),
    (r"\btight deadline\b", "tight deadline", "Implies compressed timeline without naming the target date.", "What exact date is the hard cutoff?", True),
    (r"\bfast turnaround\b", "fast turnaround", "Turnaround time in hours or days is unspecified.", "What turnaround window (in days) do you expect?", True),
    (r"\bwhen(?:ever)?\s+(?:you\s+)?(?:can|ready|possible)\b", "whenever ready", "No schedule or review milestone is locked.", "Would a target delivery window work so we can schedule this reliably?", True),
    (r"\bnext week-?ish\b", "next week-ish", "Approximate phrasing leaves the exact delivery day open.", "Which specific date next week is the target?", True),
    (r"\bnext\s+week\b", "next week", "Relative timeframe without a specific day or calendar date.", "Which exact date next week can we expect this?", False),
    (r"\bbefore\s+(?:the\s+)?(?:festive|holiday|christmas|diwali|new\s+year|summer|winter)\s*(?:season|rush)?\b", "before the festive/holiday season", "Seasonal deadline lacks a firm calendar cutoff date.", "What exact date (day/month) must the project be live?", True),
    (r"\bQ[1-4](?:\s+\d{4})?\b", "quarter window (e.g., Q1 2027)", "Quarter window spans ~90 days without a firm calendar launch date.", "What exact calendar date within that quarter is the target launch?", True),
    (r"\bshortly\b", "shortly", "Duration is left open to interpretation.", "By what specific date or timeframe should this be completed?", True),
    # Visual / quality adjectives
    (r"\bmodern\b", "modern", "Aesthetic style is subjective and varies widely across brands.", "Can you share 2–3 reference sites or brand guidelines that capture the style you want?", True),
    (r"\bsimple\b", "simple", "Scope complexity is unclear—simple could mean 1 page or 5 features.", "Which exact screens and core user actions are strictly required for v1?", True),
    (r"\beasy\b", "easy", "Subjective UX word without naming required steps (e.g., guest checkout, UPI, saved address).", "Which specific user flow or payment options make it 'easy' for your customers?", False),
    (r"\bclean\b", "clean", "Visual direction is subjective without layout or typography references.", "Do you have existing brand colors, fonts, or reference layouts to follow?", False),
    (r"\bminimal(?:ist)?\b", "minimal", "Could describe visual aesthetics or reduced functional scope.", "Does 'minimal' refer to the visual style, the feature set, or both?", False),
    (r"\bsleek\b", "sleek", "Subjective visual adjective with no concrete design benchmark.", "Which existing product or site reflects the look you want?", False),
    (r"\bnice\b", "nice", "Too vague to serve as a design or acceptance standard.", "What specific visual or functional traits define a successful result for you?", True),
    (r"\bprofessional\b", "professional", "Means different things depending on industry and audience.", "Who is your target audience and which competitors set the right visual tone?", False),
    (r"\bpremium\b", "premium", "High-polish expectations can multiply design and animation effort.", "Are custom animations, photography, or bespoke illustrations expected?", True),
    (r"\buser[- ]friendly\b", "user-friendly", "Subjective usability claim with no testable criteria.", "Are there specific user flows, accessibility standards, or devices we must support?", False),
    (r"\bintuitive\b", "intuitive", "Usability goal lacks measurable acceptance criteria.", "What key tasks must a first-time user complete without help?", False),
    (r"\bengaging\b", "engaging", "Could mean video, motion graphics, interactive widgets, or copywriting.", "Are you expecting interactive elements, animations, or just strong layout and copy?", False),
    # Scope fuzziness
    (r"\betc\.?", "etc.", "Open-ended list hides additional unstated deliverables or features.", "Please list every required page, screen, or feature explicitly instead of 'etc.'", True),
    (r"\band\s+more\b", "and more", "Leaves the final boundary of scope undefined.", "What additional items should be included in v1 versus deferred?", True),
    (r"\bthings\s+like\b", "things like", "Examples do not lock the exact set of required features.", "Which specific items from this list are mandatory for launch?", True),
    (r"\bsomething\s+like\b", "something like", "References an example without confirming which traits to copy or skip.", "Which exact features from the reference should we include, and which should we omit?", True),
    (r"\bsimilar\s+to\b", "similar to", "Similarity does not define exact feature parity or custom behavior.", "Which parts of the reference product are in scope vs. out of scope?", True),
    (r"\ba\s+few\b", "a few", "Quantity is uncounted (could mean 2 or 6 deliverables).", "What is the exact number of items required?", True),
    (r"\bseveral\b", "several", "Quantity is unspecified, affecting effort and pricing.", "How many exact pages, screens, or integrations do you need?", True),
    (r"\bvarious\b", "various", "Plural scope word omits concrete enumeration.", "Please specify the exact list of items expected.", True),
    (r"\bsome\s+(?:pages|features|screens|edits|changes|updates|sections|tweaks)\b", "some ...", "Count and definition of requested items are missing.", "How many specific items are needed and what should each include?", True),
    (r"\bbasic\b", "basic", "Teams frequently disagree on what counts as 'basic' functionality.", "Which exact capabilities must be included in this baseline version?", True),
    (r"\bstandard\b", "standard", "Assumes a shared industry baseline that may differ across teams.", "What exact standard features or compliance requirements are you expecting?", False),
    (r"\bfull\s+package\b", "full package", "Bundle boundary is unstated (copy, design, dev, hosting, SEO?).", "Which services are included—design, copywriting, development, hosting, or ongoing support?", True),
    (r"\bend[- ]to[- ]end\b", "end-to-end", "Broad ownership claim without listing handoff boundaries.", "Which stages do you want us to own (strategy, design, copy, dev, deployment, maintenance)?", True),
    (r"\bturnkey\b", "turnkey", "Implies launch-ready delivery without defining operations or content ownership.", "Who provides content, accounts, hosting, and post-launch maintenance?", True),
    (r"\bhandle\s+everything\b", "handle everything", "Open-ended responsibility can create unpaid scope creep.", "Which tasks are our responsibility vs. provided by your team?", True),
    # Non-functional / engineering vagueness
    (r"\bscalable\b", "scalable", "Traffic, data volume, and concurrency targets are missing.", "What expected user volume or growth target should the architecture support?", True),
    (r"\brobust\b", "robust", "Reliability, uptime, and error-handling expectations are unquantified.", "Are there specific uptime, backup, or security requirements?", False),
    (r"\bflexible\b", "flexible", "Does not clarify what needs to be configurable or extensible.", "Which parts need to be editable or configurable by your team later?", True),
    (r"\bseamless(?:ly)?\b", "seamless", "Integration behavior and edge cases are unspecified.", "What exact data needs to sync, and how should failures be handled?", False),
    (r"\bfast\b", "fast", "Performance target is unmeasured (no load-time or Core Web Vitals budget).", "Is there a target page-load speed or performance benchmark?", False),
    (r"\bseo[- ]friendly\b", "SEO-friendly", "Target keywords, pages, and scope (basic meta tags vs. full technical SEO/schema) are not stated.", "Which pages and target keywords are in scope—basic meta tags/sitemap, or full technical SEO?", False),
    # Budget & commercials
    (r"\baffordable\b", "affordable", "Budget expectation is subjective and unquantified.", "What is your target budget range for this project?", True),
    (r"\bcheap\b", "cheap", "Indicates price sensitivity without stating a budget ceiling.", "What maximum budget are you working with so we can scope accordingly?", True),
    (r"\breasonable\s+(?:price|budget|rate|cost)\b", "reasonable budget", "No numeric budget range is provided.", "What dollar or INR budget range have you allocated?", True),
    (r"\bsmall\s+budget\b", "small budget", "Budget cap is undefined.", "What is the exact budget cap so we can prioritize MVP scope?", True),
    (r"\blow\s+cost\b", "low cost", "Cost limit is unstated.", "What budget ceiling should we design this scope around?", True),
    (r"\bflexible\s+budget\b", "flexible budget", "No upper or lower anchor range is stated.", "Is there an approximate budget band you have in mind?", True),
    # Ownership / deferral
    (r"\btbd\b|\btbc\b|\bto\s+be\s+decided\b|\bto\s+be\s+confirmed\b", "TBD/TBC", "Explicitly signals an unsettled decision.", "Who owns finalizing this decision and by what date?", True),
    (r"\bwe(?:'ll|\s+will)\s+(?:send|share|provide)\s+(?:it\s+|them\s+|details\s+|assets\s+|content\s+)?later\b", "will share later", "No handoff date is set for client-supplied materials.", "When will the final content or assets be delivered, and how does delay shift launch?", True),
    (r"\byour\s+call\b|\bwhatever\s+works\b", "your call / whatever works", "Defers a decision that still requires client approval.", "Do you want us to propose one default option for your written sign-off?", True),
]

RISK_ORDER = {"high": 0, "medium": 1, "low": 2}
TBC_TEXT = "To be confirmed"


def _strip_outer_quotes(s: str) -> str:
    cleaned = s.strip()
    pairs = [('"', '"'), ("'", "'"), ("\u201c", "\u201d"), ("\u2018", "\u2019")]
    for left, right in pairs:
        if len(cleaned) >= 2 and cleaned.startswith(left) and cleaned.endswith(right):
            cleaned = cleaned[1:-1].strip()
    return cleaned


_CHAR_NORM_MAP = {
    "\u201c": '"',
    "\u201d": '"',
    "\u201e": '"',
    "\u2018": "'",
    "\u2019": "'",
    "\u201a": "'",
    "\u2013": "-",
    "\u2014": "-",
    "\u00a0": " ",
}


def _normalize_with_map(text: str) -> tuple[str, list[int]]:
    """
    Normalizes smart quotes, en/em dashes, non-breaking spaces, case, and collapses
    whitespace runs into a single space while tracking each normalized character's
    exact starting index in the original string.
    """
    out_chars: list[str] = []
    index_map: list[int] = []
    prev_space = False
    for i, ch in enumerate(text):
        mapped = _CHAR_NORM_MAP.get(ch, ch)
        if mapped.isspace():
            if prev_space:
                continue
            out_chars.append(" ")
            index_map.append(i)
            prev_space = True
        else:
            out_chars.append(mapped.lower())
            index_map.append(i)
            prev_space = False
    return "".join(out_chars), index_map


def _normalize_quote_for_search(text: str) -> str:
    norm, _ = _normalize_with_map(text)
    return norm.strip()


def _find_all_occurrences(haystack: str, needle: str) -> list[int]:
    positions: list[int] = []
    start = 0
    while True:
        idx = haystack.find(needle, start)
        if idx == -1:
            break
        positions.append(idx)
        start = idx + 1
    return positions


def find_verbatim_span(
    original_text: str,
    quote: str | None,
    used_spans: set[tuple[int, int]] | None = None,
) -> tuple[str | None, TextSpan | None, str]:
    """
    Strictly verifies whether `quote` appears verbatim in `original_text`.
    Handles exact match, case-insensitive match, whitespace/smart-quote/dash normalization,
    and minor boundary punctuation differences while ALWAYS returning the exact original
    substring slice and exact character offsets.

    When `used_spans` is provided, prefers an unused occurrence when identical phrases
    appear multiple times in the source text.

    Returns: (matched_original_substring, TextSpan, match_mode)
    match_mode: "exact" | "case_exact" | "whitespace_normalized" | "normalized" | "none"
    """
    if not quote or not original_text:
        return None, None, "none"

    candidate = _strip_outer_quotes(quote)
    if len(candidate) < 2:
        return None, None, "none"

    def _pick_span(candidates: list[tuple[int, int]]) -> tuple[int, int] | None:
        if not candidates:
            return None
        if used_spans:
            for s, e in candidates:
                if (s, e) not in used_spans:
                    return (s, e)
        return candidates[0]

    # 1. Strict case-sensitive substring match
    exact_hits = [(idx, idx + len(candidate)) for idx in _find_all_occurrences(original_text, candidate)]
    chosen = _pick_span(exact_hits)
    if chosen:
        s, e = chosen
        return original_text[s:e], TextSpan(start=s, end=e), "exact"

    # 2. Case-insensitive exact substring match (still returns exact original slice)
    lower_orig = original_text.lower()
    lower_cand = candidate.lower()
    ci_hits = [(idx, idx + len(candidate)) for idx in _find_all_occurrences(lower_orig, lower_cand)]
    chosen = _pick_span(ci_hits)
    if chosen:
        s, e = chosen
        return original_text[s:e], TextSpan(start=s, end=e), "case_exact"

    # 3. Whitespace-only normalized regex match mapped back to exact original indices
    tokens = candidate.split()
    if len(tokens) >= 2:
        pattern = r"\s+".join(re.escape(tok) for tok in tokens)
        ws_hits = [m.span() for m in re.finditer(pattern, original_text, flags=re.IGNORECASE)]
        chosen = _pick_span(ws_hits)
        if chosen:
            s, e = chosen
            return original_text[s:e], TextSpan(start=s, end=e), "whitespace_normalized"

    # 4. Smart-quote, dash, and whitespace normalized match (never alters words or punctuation)
    norm_orig, idx_map = _normalize_with_map(original_text)
    norm_cand = _normalize_quote_for_search(candidate)
    if norm_cand:
        raw_positions = _find_all_occurrences(norm_orig, norm_cand)
        mapped_hits: list[tuple[int, int]] = []
        for pos in raw_positions:
            end_pos = pos + len(norm_cand) - 1
            if pos < len(idx_map) and end_pos < len(idx_map):
                orig_start = idx_map[pos]
                orig_end = idx_map[end_pos] + 1
                # Guard against collapsing wildly different lengths
                if orig_end > orig_start:
                    mapped_hits.append((orig_start, orig_end))
        chosen = _pick_span(mapped_hits)
        if chosen:
            s, e = chosen
            return original_text[s:e], TextSpan(start=s, end=e), "normalized"

    return None, None, "none"


def _extract_context_quote(original_text: str, start: int, end: int, radius: int = 42) -> str:
    left = max(0, start - radius)
    right = min(len(original_text), end + radius)
    # Snap cleanly to whitespace boundaries when trimmed
    if left > 0:
        ws = original_text.rfind(" ", left, start)
        if ws != -1:
            left = ws + 1
    if right < len(original_text):
        ws = original_text.find(" ", end, right)
        if ws != -1:
            right = ws
    snippet = original_text[left:right].strip().replace("\n", " ")
    return snippet


def _spans_overlap(a: TextSpan, b: TextSpan) -> bool:
    return a.start < b.end and b.start < a.end


def scan_vague_terms(original_text: str, llm_vague_terms: list[dict[str, Any]] | None = None) -> list[VagueTermFlag]:
    flags: list[VagueTermFlag] = []
    seen_spans: list[TextSpan] = []

    # 1. Deterministic lexicon scan
    for pattern, label, reason, clarification, _blocks in VAGUE_LEXICON:
        for m in re.finditer(pattern, original_text, flags=re.IGNORECASE):
            span = TextSpan(start=m.start(), end=m.end())
            if any(_spans_overlap(span, existing) for existing in seen_spans):
                continue
            matched_text = original_text[m.start() : m.end()]
            seen_spans.append(span)
            flags.append(
                VagueTermFlag(
                    id=f"vague-{len(flags) + 1}",
                    term=matched_text,
                    context_quote=_extract_context_quote(original_text, span.start, span.end),
                    span=span,
                    span_indices=[span.start, span.end],
                    reason=reason,
                    suggested_clarification=clarification,
                    source="lexicon",
                )
            )

    # 2. Merge LLM-reported vague terms ONLY if verified verbatim inside original_text
    if llm_vague_terms:
        for item in llm_vague_terms:
            term = (item.get("term") or "").strip()
            if not term:
                continue
            exact_term, span, mode = find_verbatim_span(original_text, term)
            if mode == "none" or span is None or exact_term is None:
                continue
            overlapping_idx = next(
                (i for i, existing in enumerate(flags) if _spans_overlap(span, existing.span)),
                None,
            )
            if overlapping_idx is not None:
                # Upgrade source marker to "both" if lexicon already caught it
                existing = flags[overlapping_idx]
                flags[overlapping_idx] = existing.model_copy(update={"source": "both"})
                continue
            seen_spans.append(span)
            flags.append(
                VagueTermFlag(
                    id=f"vague-{len(flags) + 1}",
                    term=exact_term,
                    context_quote=_extract_context_quote(original_text, span.start, span.end),
                    span=span,
                    span_indices=[span.start, span.end],
                    reason=(item.get("reason") or "Ambiguous wording that needs a concrete definition.").strip(),
                    suggested_clarification=(
                        item.get("suggested_clarification")
                        or f"What specifically do you mean by '{exact_term}'?"
                    ).strip(),
                    source="llm",
                )
            )

    flags.sort(key=lambda f: f.span.start)
    # Re-index sequentially for clean UI ids
    return [f.model_copy(update={"id": f"vague-{idx + 1}"}) for idx, f in enumerate(flags)]


def _blocking_vague_terms_in_quote(quote: str) -> list[str]:
    found: list[str] = []
    for pattern, _label, _reason, _clarification, blocks in VAGUE_LEXICON:
        if not blocks:
            continue
        m = re.search(pattern, quote, flags=re.IGNORECASE)
        if m:
            matched = quote[m.start() : m.end()]
            if matched.lower() not in {t.lower() for t in found}:
                found.append(matched)
    return found


def verify_and_assemble(
    original_text: str,
    raw_requirements: list[dict[str, Any]],
    raw_vague_terms: list[dict[str, Any]] | None,
    raw_brief_fields: list[dict[str, Any]] | None,
    raw_checklist: list[dict[str, Any]] | None,
    raw_questions: list[dict[str, Any]] | None,
    simulate_hallucination_test: bool = False,
) -> tuple[
    list[RequirementItem],
    list[VagueTermFlag],
    list[DraftBriefField],
    list[ChecklistItem],
    list[ClientQuestion],
    VerificationStats,
]:
    """
    Runs the deterministic Quote Verification Layer across all extracted objects.
    Guarantees: NO RequirementItem or ChecklistItem can carry status='confirmed'
    unless its source_quote exists verbatim in `original_text`.
    """
    working_reqs = [dict(r) for r in raw_requirements]

    # Transparent self-test demo option so judges can watch the guardrail fire live
    if simulate_hallucination_test:
        working_reqs.insert(
            0,
            {
                "id": "req-guardrail-test",
                "category": "budget",
                "title": "[Guardrail Test] Guaranteed $12,500 fixed budget",
                "detail": "Simulated ungrounded AI claim injected to demonstrate deterministic quote rejection.",
                "status": "confirmed",
                "source_quote": "Our approved fixed budget is $12,500 payable in three milestones",
                "vague_terms": [],
            },
        )

    vague_flags = scan_vague_terms(original_text, raw_vague_terms)

    verified_requirements: list[RequirementItem] = []
    used_req_spans: set[tuple[int, int]] = set()
    quotes_checked = 0
    quotes_verified = 0
    quotes_downgraded = 0

    for idx, raw in enumerate(working_reqs):
        item_id = str(raw.get("id") or f"req-{idx + 1}")
        category = raw.get("category") or "other"
        if category not in {
            "deliverables",
            "features",
            "constraints",
            "dates",
            "responsibilities",
            "budget",
            "acceptance",
            "other",
        }:
            category = "other"

        intended_status = raw.get("status") or "missing"
        if intended_status not in {"confirmed", "unclear", "missing"}:
            intended_status = "missing"

        raw_quote = raw.get("source_quote")
        title = str(raw.get("title") or "Untitled requirement").strip()
        detail = str(raw.get("detail") or "").strip()
        # Normalize ambiguous policy fallbacks so return/refund/cancellation never land under "General" (other)
        if category == "other" and re.search(
            r"\b(?:return\s+policy|refunds?|cancellation|returns?)\b",
            f"{title} {detail}",
            flags=re.IGNORECASE,
        ):
            category = "acceptance"
        item_vague_terms = [str(t).strip() for t in (raw.get("vague_terms") or []) if str(t).strip()]

        if intended_status == "missing":
            verified_requirements.append(
                RequirementItem(
                    id=item_id,
                    category=category,
                    title=title,
                    detail=detail or f"Not stated in the source request — {TBC_TEXT.lower()}.",
                    status="missing",
                    original_status=None,
                    source_quote=None,
                    quote_verified=False,
                    quote_span=None,
                    verification_note=None,
                    vague_terms=[],
                )
            )
            continue

        # Must verify quote verbatim for confirmed or unclear claims
        quotes_checked += 1
        matched_quote, span, mode = find_verbatim_span(original_text, raw_quote, used_spans=used_req_spans)

        if mode == "none" or matched_quote is None or span is None:
            quotes_downgraded += 1
            verified_requirements.append(
                RequirementItem(
                    id=item_id,
                    category=category,
                    title=title,
                    detail=(
                        f"{detail} " if detail else ""
                    )
                    + f"(Downgraded to Missing: no verbatim quote found in source.)",
                    status="missing",
                    original_status=intended_status,
                    source_quote=None,
                    quote_verified=False,
                    quote_span=None,
                    verification_note=(
                        "Rejected by quote guardrail: cited phrase did not appear verbatim in the pasted request."
                        if raw_quote
                        else "Rejected by quote guardrail: no source quote was provided."
                    ),
                    vague_terms=[],
                )
            )
            continue

        quotes_verified += 1
        used_req_spans.add((span.start, span.end))
        blocking_terms = _blocking_vague_terms_in_quote(matched_quote)
        # Preserve card-specific vague_terms on already-classified 'unclear' items so sibling cards
        # don't inherit unrelated words from the same sentence (e.g., "modern" on a timeline card).
        if intended_status == "unclear" and item_vague_terms:
            merged_vague = list(dict.fromkeys(item_vague_terms))
        else:
            merged_vague = list(dict.fromkeys([*item_vague_terms, *blocking_terms]))

        final_status = intended_status
        orig_status: str | None = None
        note: str | None = (
            "Verified verbatim in source request."
            if mode == "exact"
            else "Verified exact slice after whitespace normalization."
            if mode == "whitespace_normalized"
            else "Verified exact slice after smart-quote/dash/whitespace normalization."
            if mode == "normalized"
            else "Verified verbatim (case-insensitive match)."
        )

        # Downgrade 'confirmed' -> 'unclear' if the cited phrase itself contains blocking ambiguity
        # ONLY for categories where vague wording undermines firmness (dates, budget, acceptance, deliverables, constraints)
        if intended_status == "confirmed" and blocking_terms:
            # Avoid downgrading if the blocking term is solely a visual adjective inside a concrete deliverable
            # unless the item is specifically about dates/budget/acceptance/constraints
            hard_blocks = [
                t
                for t in blocking_terms
                if t.lower() not in {"clean", "minimal", "sleek", "professional", "user-friendly", "intuitive"}
            ]
            if category in {"dates", "budget", "acceptance"} and blocking_terms:
                final_status = "unclear"
                orig_status = "confirmed"
                quotes_downgraded += 1
                note = f"Downgraded from Confirmed to Unclear: quote contains ambiguous term(s): {', '.join(blocking_terms)}."
            elif hard_blocks and any(
                w in title.lower()
                for w in ("modern", "simple", "quick", "asap", "soon", "urgent", "budget", "deadline", "timeline", "affordable", "cheap", "scalable", "etc", "flexible", "basic", "turnkey", "end-to-end", "everything", "later", "nice", "premium")
            ):
                final_status = "unclear"
                orig_status = "confirmed"
                quotes_downgraded += 1
                note = f"Downgraded from Confirmed to Unclear: quote contains ambiguous term(s): {', '.join(hard_blocks)}."

        verified_requirements.append(
            RequirementItem(
                id=item_id,
                category=category,
                title=title,
                detail=detail,
                status=final_status,
                original_status=orig_status,
                source_quote=matched_quote,
                quote_verified=True,
                quote_span=span,
                quote_indices=[span.start, span.end],
                verification_note=note,
                vague_terms=merged_vague,
            )
        )

    # Order requirements cleanly: confirmed -> unclear -> missing
    status_order = {"confirmed": 0, "unclear": 1, "missing": 2}
    verified_requirements.sort(key=lambda r: (status_order[r.status], r.quote_span.start if r.quote_span else 10**9))

    # Build/verify draft brief fields — unresolved fields are strictly locked to "To be confirmed"
    default_field_specs = [
        ("summary", "Project Summary"),
        ("deliverables", "Scope & Deliverables"),
        ("features", "Features & Capabilities"),
        ("constraints", "Constraints & Tech Stack"),
        ("timeline", "Timeline & Deadlines"),
        ("responsibilities", "Client vs. Team Responsibilities"),
        ("budget", "Budget & Commercial Terms"),
        ("acceptance", "Definition of Done / Acceptance Criteria"),
    ]
    provided_fields = {str(f.get("key")): f for f in (raw_brief_fields or []) if f.get("key")}
    verified_brief_fields: list[DraftBriefField] = []

    for key, default_label in default_field_specs:
        raw_f = provided_fields.get(key)
        if not raw_f:
            verified_brief_fields.append(
                DraftBriefField(key=key, label=default_label, value=TBC_TEXT, is_confirmed=False, source_quote=None)
            )
            continue

        value = str(raw_f.get("value") or "").strip()
        is_conf = bool(raw_f.get("is_confirmed"))
        quote = raw_f.get("source_quote")

        if not value or value.lower() in {"tbc", "tbd", "to be confirmed", "to be decided", "n/a", "none", "unknown"}:
            verified_brief_fields.append(
                DraftBriefField(
                    key=key,
                    label=str(raw_f.get("label") or default_label),
                    value=TBC_TEXT,
                    is_confirmed=False,
                    source_quote=None,
                )
            )
            continue

        if is_conf and quote:
            matched_q, _span, mode = find_verbatim_span(original_text, quote)
            if mode != "none" and matched_q:
                verified_brief_fields.append(
                    DraftBriefField(
                        key=key,
                        label=str(raw_f.get("label") or default_label),
                        value=value,
                        is_confirmed=True,
                        source_quote=matched_q,
                    )
                )
                continue

        # Lock ungrounded brief field to TBC rather than passing an unverified assumption
        verified_brief_fields.append(
            DraftBriefField(
                key=key,
                label=str(raw_f.get("label") or default_label),
                value=TBC_TEXT,
                is_confirmed=False,
                source_quote=None,
            )
        )

    # Keep Draft Brief strictly consistent with post-guardrail requirement statuses:
    # 1) Never leave a brief field Confirmed if every requirement in its category was downgraded.
    # 2) Backfill TBC brief fields strictly from verified Confirmed requirements in the same category.
    key_to_cat = {
        "deliverables": "deliverables",
        "features": "features",
        "constraints": "constraints",
        "timeline": "dates",
        "responsibilities": "responsibilities",
        "budget": "budget",
        "acceptance": "acceptance",
    }
    cat_has_confirmed = {
        cat: any(r.category == cat and r.status == "confirmed" for r in verified_requirements)
        for cat in key_to_cat.values()
    }
    for i, bf in enumerate(verified_brief_fields):
        cat = key_to_cat.get(bf.key)
        if cat and bf.is_confirmed and not cat_has_confirmed.get(cat, False):
            verified_brief_fields[i] = DraftBriefField(
                key=bf.key,
                label=bf.label,
                value=TBC_TEXT,
                is_confirmed=False,
                source_quote=None,
            )

    for i, bf in enumerate(verified_brief_fields):
        if bf.is_confirmed:
            continue
        cat = key_to_cat.get(bf.key)
        if not cat:
            continue
        matches = [
            r for r in verified_requirements if r.category == cat and r.status == "confirmed" and r.quote_verified and r.source_quote
        ]
        if matches:
            verified_brief_fields[i] = DraftBriefField(
                key=bf.key,
                label=bf.label,
                value="; ".join(r.title for r in matches[:3]),
                is_confirmed=True,
                source_quote=matches[0].source_quote,
            )

    # Keep Project Summary free of hedged quotes ("maybe", "later", "idk") when narrower clean quotes exist
    _HEDGE_QUOTE_RE = re.compile(r"\b(?:maybe|later|idk|possibly|not\s+sure|tbd|tbc)\b", flags=re.IGNORECASE)
    for i, bf in enumerate(verified_brief_fields):
        if bf.key != "summary" or not bf.is_confirmed or not bf.source_quote:
            continue
        if not _HEDGE_QUOTE_RE.search(bf.source_quote):
            continue
        clean_confirmed = [
            r
            for r in verified_requirements
            if r.status == "confirmed"
            and r.quote_verified
            and r.source_quote
            and not _HEDGE_QUOTE_RE.search(r.source_quote)
        ]
        if clean_confirmed:
            clean_confirmed.sort(key=lambda r: len(r.source_quote.split()))
            best = clean_confirmed[0]
            verified_brief_fields[i] = DraftBriefField(
                key=bf.key,
                label=bf.label,
                value=bf.value,
                is_confirmed=True,
                source_quote=best.source_quote,
            )
        else:
            verified_brief_fields[i] = DraftBriefField(
                key=bf.key,
                label=bf.label,
                value=TBC_TEXT,
                is_confirmed=False,
                source_quote=None,
            )

    # Verify checklist items
    verified_checklist: list[ChecklistItem] = []
    seen_labels: set[str] = set()
    for idx, raw_c in enumerate(raw_checklist or []):
        label = str(raw_c.get("label") or "").strip()
        if not label or label.lower() in seen_labels:
            continue
        seen_labels.add(label.lower())
        cat = raw_c.get("category") or "deliverables"
        if cat not in {
            "deliverables",
            "features",
            "constraints",
            "dates",
            "responsibilities",
            "budget",
            "acceptance",
            "other",
        }:
            cat = "deliverables"

        raw_quote = raw_c.get("source_quote")
        requested_status = raw_c.get("status") or "tbc"
        matched_q, span, mode = find_verbatim_span(original_text, raw_quote)

        if requested_status == "confirmed" and mode != "none" and matched_q and span:
            # Make sure a checklist item doesn't sneak in as confirmed if it carries a blocking vague term like "etc."
            if _blocking_vague_terms_in_quote(matched_q) and re.search(
                r"\b(etc\.?|and more|some|several|few|various|tbd|tbc|later)\b", matched_q, flags=re.IGNORECASE
            ):
                verified_checklist.append(
                    ChecklistItem(
                        id=str(raw_c.get("id") or f"chk-{idx + 1}"),
                        label=label if TBC_TEXT.lower() in label.lower() else f"{label} ({TBC_TEXT})",
                        category=cat,
                        status="tbc",
                        source_quote=matched_q,
                        quote_verified=True,
                        quote_span=span,
                        quote_indices=[span.start, span.end],
                        done=False,
                    )
                )
            else:
                verified_checklist.append(
                    ChecklistItem(
                        id=str(raw_c.get("id") or f"chk-{idx + 1}"),
                        label=label,
                        category=cat,
                        status="confirmed",
                        source_quote=matched_q,
                        quote_verified=True,
                        quote_span=span,
                        quote_indices=[span.start, span.end],
                        done=False,
                    )
                )
        else:
            verified_checklist.append(
                ChecklistItem(
                    id=str(raw_c.get("id") or f"chk-{idx + 1}"),
                    label=label if TBC_TEXT.lower() in label.lower() else f"{label} ({TBC_TEXT})",
                    category=cat,
                    status="tbc",
                    source_quote=matched_q if mode != "none" else None,
                    quote_verified=mode != "none",
                    quote_span=span if mode != "none" else None,
                    quote_indices=[span.start, span.end] if (mode != "none" and span) else None,
                    done=False,
                )
            )

    # Sort and deduplicate questions by risk
    verified_questions: list[ClientQuestion] = []
    seen_q: set[str] = set()
    for idx, raw_q in enumerate(raw_questions or []):
        q_text = str(raw_q.get("question") or "").strip()
        if not q_text or q_text.lower() in seen_q:
            continue
        seen_q.add(q_text.lower())
        risk = raw_q.get("risk") or "medium"
        if risk not in {"high", "medium", "low"}:
            risk = "medium"
        cat = raw_q.get("category") or "other"
        if cat not in {
            "deliverables",
            "features",
            "constraints",
            "dates",
            "responsibilities",
            "budget",
            "acceptance",
            "other",
        }:
            cat = "other"
        verified_questions.append(
            ClientQuestion(
                id=str(raw_q.get("id") or f"q-{idx + 1}"),
                question=q_text,
                why_it_matters=str(raw_q.get("why_it_matters") or "Prevents misaligned scope and rework.").strip(),
                risk=risk,
                category=cat,
                related_item_id=raw_q.get("related_item_id"),
                included=True,
            )
        )

    # Auto-surface a linked follow-up question for:
    #   (a) any embedded vague qualifier on Confirmed items, and
    #   (b) any flagged vague term from the left-pane lexicon scan (e.g., "next week", "fast", "SEO-friendly")
    # so zero flagged terms are silently dropped from the Questions tab.
    def _clarification_for_term(term: str) -> tuple[str, str]:
        for pattern, _label, reason, clarification, _blocks in VAGUE_LEXICON:
            if re.search(pattern, term, flags=re.IGNORECASE):
                return clarification, reason
        return (
            f"Could you clarify what you expect specifically by \"{term}\"?",
            f"\"{term}\" appears inside a confirmed item and could be interpreted multiple ways.",
        )

    def _term_covered(term: str, blob: str) -> bool:
        low = term.strip().lower()
        if not low:
            return True
        if low in blob:
            return True
        # Match close equivalents so we never duplicate an already-answered question
        synonyms: dict[str, tuple[str, ...]] = {
            "next week": ("exact date", "calendar date", "when will", "handoff date", "photos"),
            "fast": ("load-time", "load speed", "performance", "core web vitals", "benchmark"),
            "seo-friendly": ("seo", "meta tags", "sitemap", "search engine"),
            "seo": ("seo", "meta tags", "sitemap", "search engine"),
            "before the festive season": ("festive", "deadline", "launch date", "calendar date"),
            "sleek": ("reference", "look and", "style", "competitor", "design"),
            "modern": ("reference", "look and", "style", "competitor", "brand"),
            "easy": ("checkout flow", "payment gateway", "guest checkout", "easy"),
        }
        for key, needles in synonyms.items():
            if key in low and any(n in blob for n in needles):
                return True
        return False

    existing_q_blob = " ".join(q.question.lower() for q in verified_questions)
    for req in verified_requirements:
        if req.status != "confirmed" or not req.vague_terms:
            continue
        for term in req.vague_terms:
            clean_term = term.strip()
            if _term_covered(clean_term, existing_q_blob):
                continue
            q_prompt, q_reason = _clarification_for_term(clean_term)
            if q_prompt.lower() in seen_q:
                continue
            seen_q.add(q_prompt.lower())
            existing_q_blob += " " + q_prompt.lower() + " " + clean_term.lower()
            verified_questions.append(
                ClientQuestion(
                    id=f"q-vague-{len(verified_questions) + 1}",
                    question=f"{q_prompt} (regarding \"{req.title}\")",
                    why_it_matters=f"Clarifies ambiguous qualifier \"{clean_term}\" — {q_reason}",
                    risk="medium" if clean_term.lower() in {"next week", "asap", "quickly", "soon", "easy"} else "low",
                    category=req.category,
                    related_item_id=req.id,
                    included=True,
                )
            )

    # Also ensure standalone left-pane flagged vague terms (like "fast", "SEO-friendly", "next week")
    # have a matching question (capped at 9 total questions so the email stays focused).
    for vf in vague_flags:
        if len(verified_questions) >= 9:
            break
        if _term_covered(vf.term, existing_q_blob):
            continue
        q_prompt = vf.suggested_clarification.strip()
        if not q_prompt or q_prompt.lower() in seen_q:
            continue
        seen_q.add(q_prompt.lower())
        existing_q_blob += " " + q_prompt.lower() + " " + vf.term.lower()
        verified_questions.append(
            ClientQuestion(
                id=f"q-term-{len(verified_questions) + 1}",
                question=q_prompt,
                why_it_matters=f"Clarifies flagged vague term \"{vf.term}\" — {vf.reason}",
                risk="medium" if vf.term.lower() in {"next week", "asap", "quickly", "soon", "before the festive season"} else "low",
                category="other",
                related_item_id=None,
                included=True,
            )
        )

    verified_questions.sort(key=lambda q: RISK_ORDER[q.risk])

    confirmed_count = sum(1 for r in verified_requirements if r.status == "confirmed")
    unclear_count = sum(1 for r in verified_requirements if r.status == "unclear")
    missing_count = sum(1 for r in verified_requirements if r.status == "missing")

    stats = VerificationStats(
        total_extracted=len(verified_requirements),
        confirmed_count=confirmed_count,
        unclear_count=unclear_count,
        missing_count=missing_count,
        quotes_checked=quotes_checked,
        quotes_verified=quotes_verified,
        quotes_downgraded=quotes_downgraded,
        vague_terms_flagged=len(vague_flags),
    )

    return (
        verified_requirements,
        vague_flags,
        verified_brief_fields,
        verified_checklist,
        verified_questions,
        stats,
    )
