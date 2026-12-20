from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

Category = Literal[
    "deliverables",
    "features",
    "constraints",
    "dates",
    "responsibilities",
    "budget",
    "acceptance",
    "other",
]

Status = Literal["confirmed", "unclear", "missing"]
RiskLevel = Literal["high", "medium", "low"]


class TextSpan(BaseModel):
    start: int
    end: int


class RequirementItem(BaseModel):
    id: str
    category: Category
    title: str
    detail: str
    status: Status
    original_status: Status | None = None
    source_quote: str | None = None
    quote_verified: bool = False
    quote_span: TextSpan | None = None
    quote_indices: list[int] | None = None
    verification_note: str | None = None
    vague_terms: list[str] = Field(default_factory=list)


class VagueTermFlag(BaseModel):
    id: str
    term: str
    context_quote: str
    span: TextSpan
    span_indices: list[int] | None = None
    reason: str
    suggested_clarification: str
    source: Literal["lexicon", "llm", "both"] = "lexicon"


class ChecklistItem(BaseModel):
    id: str
    label: str
    category: Category
    status: Literal["confirmed", "tbc"]
    source_quote: str | None = None
    quote_verified: bool = False
    quote_span: TextSpan | None = None
    quote_indices: list[int] | None = None
    done: bool = False


class ClientQuestion(BaseModel):
    id: str
    question: str
    why_it_matters: str
    risk: RiskLevel
    category: Category
    related_item_id: str | None = None
    included: bool = True


class DraftBriefField(BaseModel):
    key: str
    label: str
    value: str
    is_confirmed: bool
    source_quote: str | None = None


class VerificationStats(BaseModel):
    total_extracted: int
    confirmed_count: int
    unclear_count: int
    missing_count: int
    quotes_checked: int
    quotes_verified: int
    quotes_downgraded: int
    vague_terms_flagged: int


class SampleRequest(BaseModel):
    id: str
    label: str
    channel: str
    summary: str
    text: str


class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=12000)
    project_name: str | None = Field(default=None, max_length=120)
    simulate_hallucination_test: bool = False
    extraction_mode: Literal["auto", "llm", "deterministic"] = "auto"


class AnalyzeResponse(BaseModel):
    request_id: str
    original_text: str
    project_title: str
    engine: str
    llm_fallback_reason: str | None = None
    analyzed_at: str
    requirements: list[RequirementItem]
    vague_terms: list[VagueTermFlag]
    brief_fields: list[DraftBriefField]
    checklist: list[ChecklistItem]
    questions: list[ClientQuestion]
    email_subject: str
    verification_stats: VerificationStats
