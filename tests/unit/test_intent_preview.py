from __future__ import annotations

import sys
from types import ModuleType, SimpleNamespace
from unittest.mock import MagicMock

from skyvern.forge.sdk.schemas.intent_preview import IntentPreviewRequest
from skyvern.services.intent_preview_service import build_intent_preview


def test_build_intent_preview_extracts_websites_and_steps() -> None:
    preview = build_intent_preview(
        "Open https://example.com/pricing, search for Enterprise tier, and prepare a summary."
    )

    assert preview.websites_involved == ["https://example.com/pricing"]
    assert len(preview.planned_actions) >= 3
    assert preview.requires_confirmation is False
    assert preview.sensitive_actions == []
    assert "summary" in preview.expected_result.lower()


def test_build_intent_preview_flags_sensitive_actions() -> None:
    preview = build_intent_preview(
        "Log in to portal.vendor.com, upload invoice.pdf, and submit the payment checkout."
    )

    categories = {item.category for item in preview.sensitive_actions}
    assert "authentication" in categories
    assert "file_transfer" in categories
    assert "financial_transaction" in categories
    assert preview.requires_confirmation is True


def test_build_intent_preview_respects_negated_checkout() -> None:
    preview = build_intent_preview(
        "Go to https://www.finditparts.com, add item to cart, and do not attempt to checkout."
    )

    categories = {item.category for item in preview.sensitive_actions}
    assert "financial_transaction" not in categories


def test_intent_preview_route_module_registers_endpoint() -> None:
    import importlib.util
    import inspect

    recorded_paths: list[str] = []

    class _FakeRouter:
        def __init__(self, **_: object) -> None:
            pass

        def post(self, path: str, **_: object):
            def decorator(fn):
                recorded_paths.append(path)
                return fn

            return decorator

    structlog_stub = ModuleType("structlog")
    structlog_stub.get_logger = lambda: MagicMock()

    routers_stub = ModuleType("skyvern.forge.sdk.routes.routers")
    routers_stub.base_router = _FakeRouter()
    routers_stub.legacy_base_router = _FakeRouter()

    org_stub = ModuleType("skyvern.forge.sdk.schemas.organizations")
    org_stub.Organization = object

    services_stub = ModuleType("skyvern.forge.sdk.services")
    services_stub.org_auth_service = SimpleNamespace(get_current_org=lambda: None)

    stubs = {
        "structlog": structlog_stub,
        "skyvern.forge.sdk.routes": ModuleType("skyvern.forge.sdk.routes"),
        "skyvern.forge.sdk.routes.routers": routers_stub,
        "skyvern.forge.sdk.schemas.organizations": org_stub,
        "skyvern.forge.sdk.services": services_stub,
    }
    previous = {k: sys.modules.get(k) for k in stubs}
    sys.modules.update(stubs)

    try:
        spec = importlib.util.spec_from_file_location(
            "intent_preview_route_test",
            "skyvern/forge/sdk/routes/intent_preview.py",
        )
        assert spec is not None and spec.loader is not None
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)

        assert recorded_paths == ["/intent/preview", "/intent/preview"]

        assert inspect.iscoroutinefunction(mod.preview_intent)
        fake_org = SimpleNamespace(organization_id="o_test")
        coro = mod.preview_intent(
            IntentPreviewRequest(prompt="Go to example.com and summarize the homepage."),
            current_org=fake_org,
        )
        try:
            coro.send(None)
        except StopIteration as stop:
            result = stop.value
        else:
            raise AssertionError("Expected preview_intent coroutine to return synchronously")
        assert "example.com" in result.websites_involved
        assert result.objective.startswith("Go to example.com")
    finally:
        for k, v in previous.items():
            if v is None:
                sys.modules.pop(k, None)
            else:
                sys.modules[k] = v
