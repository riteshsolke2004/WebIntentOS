from __future__ import annotations

import structlog
from fastapi import Depends

from skyvern.forge.sdk.routes.routers import base_router, legacy_base_router
from skyvern.forge.sdk.schemas.intent_preview import (
    IntentPreviewRequest,
    IntentPreviewResponse,
)
from skyvern.forge.sdk.schemas.organizations import Organization
from skyvern.forge.sdk.services import org_auth_service
from skyvern.services.intent_preview_service import build_intent_preview

LOG = structlog.get_logger()


@base_router.post(
    "/intent/preview",
    response_model=IntentPreviewResponse,
    tags=["Intent"],
    summary="Preview task intent before execution",
)
@legacy_base_router.post(
    "/intent/preview",
    response_model=IntentPreviewResponse,
    include_in_schema=False,
)
async def preview_intent(
    request: IntentPreviewRequest,
    current_org: Organization = Depends(org_auth_service.get_current_org),
) -> IntentPreviewResponse:
    """Generate a structured Intent Preview before executing a browser automation task."""
    LOG.info(
        "Generating intent preview",
        organization_id=current_org.organization_id,
        prompt_length=len(request.prompt),
    )
    return build_intent_preview(
        prompt=request.prompt,
        url=request.url,
        data_schema=request.data_schema,
    )
