from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class SensitiveActionWarning(BaseModel):
    """Structured warning for a potentially sensitive browser action."""

    category: str = Field(..., description="Risk category such as payment, submission, authentication, or deletion.")
    severity: Literal["high", "medium"] = Field(..., description="Severity of the potentially sensitive action.")
    reason: str = Field(..., description="Human-readable explanation of why this action warrants review.")
    matched_phrase: str = Field(..., description="Keyword or phrase detected in the user instruction.")


class IntentPreviewRequest(BaseModel):
    """Request payload for generating a pre-execution WebIntentOS intent preview."""

    prompt: str = Field(..., min_length=1, max_length=20000, description="Natural-language automation instruction.")
    url: str | None = Field(default=None, description="Optional starting URL provided alongside the instruction.")
    data_schema: Any = Field(default=None, description="Optional structured extraction schema.")


class IntentPreviewResponse(BaseModel):
    """Structured pre-execution plan and risk preview for user confirmation."""

    objective: str
    planned_actions: list[str]
    websites_involved: list[str]
    expected_result: str
    sensitive_actions: list[SensitiveActionWarning]
    requires_confirmation: bool
