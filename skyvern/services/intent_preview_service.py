from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

from skyvern.forge.sdk.schemas.intent_preview import (
    IntentPreviewResponse,
    SensitiveActionWarning,
)

_URL_PATTERN = re.compile(r"https?://[^\s<>\"')]+", re.IGNORECASE)
_DOMAIN_PATTERN = re.compile(
    r"\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+"
    r"(?:com|org|net|io|ai|co|dev|app|gov|edu|uk|de|ca|in)\b",
    re.IGNORECASE,
)

_SENSITIVE_RULES: tuple[tuple[str, str, str, tuple[str, ...]], ...] = (
    (
        "financial_transaction",
        "high",
        "Involves checkout, payment, or purchasing actions that can incur charges.",
        ("purchase", "checkout", "buy", "payment", "credit card", "pay now", "place order"),
    ),
    (
        "destructive_action",
        "high",
        "Involves deleting, removing, or canceling records or subscriptions.",
        ("delete", "remove account", "cancel subscription", "terminate", "erase"),
    ),
    (
        "form_submission",
        "medium",
        "Submits a form, application, or external message to a third-party site.",
        ("submit", "send message", "apply", "post comment", "contact form", "publish"),
    ),
    (
        "authentication",
        "medium",
        "Requires signing in with credentials, tokens, or two-factor authentication.",
        ("log in", "login", "sign in", "password", "2fa", "totp", "otp"),
    ),
    (
        "file_transfer",
        "medium",
        "Uploads or downloads files from the target website.",
        ("upload", "download", "attach", "resume", "invoice"),
    ),
)


def extract_websites(prompt: str, starting_url: str | None = None) -> list[str]:
    """Extract unique target URLs or domains referenced by the instruction."""
    seen: set[str] = set()
    websites: list[str] = []

    def _add(candidate: str) -> None:
        cleaned = candidate.strip().rstrip(".,;:!?")
        if not cleaned:
            return
        lowered = cleaned.lower()
        if lowered not in seen:
            seen.add(lowered)
            websites.append(cleaned)

    if starting_url:
        _add(starting_url)

    for match in _URL_PATTERN.findall(prompt):
        _add(match)

    existing_hosts = {urlparse(site).netloc.lower() for site in websites if "://" in site}
    for domain in _DOMAIN_PATTERN.findall(prompt):
        if domain.lower() not in existing_hosts and domain.lower() not in seen:
            _add(domain)

    return websites


def detect_sensitive_actions(prompt: str) -> list[SensitiveActionWarning]:
    """Identify potentially sensitive browser actions mentioned in the prompt."""
    lowered = prompt.lower()
    warnings: list[SensitiveActionWarning] = []

    negated_phrases = {
        phrase
        for phrase in (
            "do not submit",
            "don't submit",
            "stop before submitting",
            "do not attempt to checkout",
        )
        if phrase in lowered
    }

    for category, severity, reason, keywords in _SENSITIVE_RULES:
        for keyword in keywords:
            if keyword not in lowered:
                continue
            if (
                category == "form_submission"
                and keyword == "submit"
                and any("submit" in neg for neg in negated_phrases)
            ):
                continue
            if (
                category == "financial_transaction"
                and keyword == "checkout"
                and any("checkout" in neg for neg in negated_phrases)
            ):
                continue
            warnings.append(
                SensitiveActionWarning(
                    category=category,
                    severity=severity,  # type: ignore[arg-type]
                    reason=reason,
                    matched_phrase=keyword,
                )
            )
            break

    return warnings


def build_planned_actions(
    prompt: str,
    websites: list[str],
    data_schema: Any = None,
) -> list[str]:
    """Derive a concise, ordered sequence of browser actions from the instruction."""
    lowered = prompt.lower()
    actions: list[str] = []

    if websites:
        actions.append(f"Open target website ({websites[0]}) in an isolated browser session.")
    else:
        actions.append("Open a browser session and navigate to the requested destination.")

    if any(token in lowered for token in ("log in", "login", "sign in", "authenticate")):
        actions.append("Authenticate into the account using configured credentials or 2FA.")

    if any(token in lowered for token in ("search", "find", "look up", "filter", "navigate")):
        actions.append("Search and navigate through relevant pages to locate the required information.")

    if any(token in lowered for token in ("fill", "enter", "type", "select", "upload", "add to cart")):
        actions.append("Interact with page forms or controls according to the provided details.")

    if any(
        token in lowered
        for token in ("extract", "collect", "pull", "summarize", "summary", "price", "quote")
    ):
        actions.append("Extract the requested information and compile a structured summary.")

    if any(token in lowered for token in ("download", "invoice", "pdf")):
        actions.append("Download requested documents and attach them as run artifacts.")

    if data_schema is not None and "Extract" not in " ".join(actions):
        actions.append("Map captured outputs to the requested structured data schema.")

    if len(actions) == 1:
        actions.append("Inspect page elements, complete the requested steps, and verify the outcome.")

    return actions


def build_intent_preview(
    prompt: str,
    url: str | None = None,
    data_schema: Any = None,
) -> IntentPreviewResponse:
    """Analyze a natural-language task prompt into a structured Intent Preview."""
    normalized_prompt = " ".join(prompt.strip().split())
    first_sentence = re.split(r"(?<=[.!?])\s+", normalized_prompt, maxsplit=1)[0]
    objective = first_sentence if len(first_sentence) <= 220 else f"{first_sentence[:217]}..."

    websites = extract_websites(normalized_prompt, starting_url=url)
    planned_actions = build_planned_actions(normalized_prompt, websites, data_schema=data_schema)
    sensitive_actions = detect_sensitive_actions(normalized_prompt)

    lowered = normalized_prompt.lower()
    if data_schema is not None:
        expected_result = "Structured JSON output matching your schema, plus step screenshots and logs."
    elif any(token in lowered for token in ("summary", "summarize", "extract", "report", "list")):
        expected_result = "Extracted findings and a concise summary returned upon task completion."
    elif any(token in lowered for token in ("download", "pdf", "invoice")):
        expected_result = "Downloaded target files saved to run artifacts with execution confirmation."
    else:
        expected_result = "Completed browser workflow state verified with final screenshot and execution log."

    return IntentPreviewResponse(
        objective=objective,
        planned_actions=planned_actions,
        websites_involved=websites,
        expected_result=expected_result,
        sensitive_actions=sensitive_actions,
        requires_confirmation=len(sensitive_actions) > 0,
    )
