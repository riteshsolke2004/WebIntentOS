"""Path-confined local artifact endpoints for single-port container deployments."""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any
from urllib.parse import unquote

import structlog
from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse

from skyvern.config import settings
from skyvern.constants import REPO_ROOT_DIR, SKYVERN_DIR

LOG = structlog.get_logger()
router = APIRouter(prefix="/artifact", tags=["artifacts"])

_RANGE_HEADER_RE = re.compile(r"bytes=(\d+)-(\d*)")
_VIDEO_CHUNK_BYTES = 1_000_000


def _allowed_artifact_roots() -> list[Path]:
    """Return resolved directory roots allowed for local artifact reads."""
    candidates: list[str | Path] = [
        REPO_ROOT_DIR / "artifacts",
        REPO_ROOT_DIR / "videos",
        REPO_ROOT_DIR / "har",
        REPO_ROOT_DIR / "downloads",
        REPO_ROOT_DIR / "temp",
        REPO_ROOT_DIR / "log",
        SKYVERN_DIR,
        "/data/artifacts",
        "/data/videos",
        "/data/har",
        "/data/downloads",
    ]
    for configured in (
        settings.ARTIFACT_STORAGE_PATH,
        settings.VIDEO_PATH,
        settings.HAR_PATH,
        settings.DOWNLOAD_PATH,
        settings.LOG_PATH,
    ):
        if configured:
            candidates.append(configured)

    roots: list[Path] = []
    seen: set[Path] = set()
    for candidate in candidates:
        resolved = Path(candidate).expanduser().resolve()
        if resolved not in seen:
            seen.add(resolved)
            roots.append(resolved)
    return roots


def _resolve_safe_artifact_path(raw_path: str) -> Path | None:
    """Resolve `raw_path` and verify it stays strictly inside an approved artifact root."""
    candidate = raw_path.strip()
    if not candidate:
        return None
    if candidate.startswith("file://"):
        candidate = unquote(candidate[7:])
        if len(candidate) >= 3 and candidate[0] == "/" and candidate[2] == ":" and candidate[1].isalpha():
            candidate = candidate[1:]
    try:
        resolved = Path(candidate).expanduser().resolve()
    except OSError:
        return None

    for root in _allowed_artifact_roots():
        if resolved == root or resolved.is_relative_to(root):
            return resolved
    return None


def _require_existing_artifact(raw_path: str) -> Path:
    """Validate path safety and confirm the artifact file exists."""
    safe_path = _resolve_safe_artifact_path(raw_path)
    if safe_path is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden artifact path")
    if not safe_path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found")
    return safe_path


@router.get("/image", include_in_schema=False)
async def get_local_artifact_image(path: str = Query(...)) -> FileResponse:
    """Serve a local image artifact from an approved artifact directory."""
    safe_path = _require_existing_artifact(path)
    return FileResponse(safe_path)


@router.get("/recording", include_in_schema=False)
async def get_local_artifact_recording(request: Request, path: str = Query(...)) -> Response:
    """Stream a local MP4 recording with HTTP 206 byte-range support."""
    safe_path = _require_existing_artifact(path)
    range_header = request.headers.get("range")
    if not range_header:
        return FileResponse(safe_path, media_type="video/mp4")

    match = _RANGE_HEADER_RE.match(range_header.strip())
    if not match:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid range header")

    file_size = safe_path.stat().st_size
    if file_size == 0:
        raise HTTPException(status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE, detail="Empty file")

    start = int(match.group(1))
    requested_end = int(match.group(2)) if match.group(2) else min(start + _VIDEO_CHUNK_BYTES, file_size - 1)
    end = min(requested_end, file_size - 1)
    if start >= file_size or end < start:
        raise HTTPException(
            status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
            detail="Requested range not satisfiable",
        )

    chunk_size = end - start + 1
    with safe_path.open("rb") as fp:
        fp.seek(start)
        data = fp.read(chunk_size)

    return Response(
        content=data,
        status_code=status.HTTP_206_PARTIAL_CONTENT,
        media_type="video/mp4",
        headers={
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Accept-Ranges": "bytes",
            "Content-Length": str(len(data)),
        },
    )


@router.get("/json", include_in_schema=False)
async def get_local_artifact_json(path: str = Query(...)) -> JSONResponse:
    """Serve a parsed JSON artifact from an approved artifact directory."""
    safe_path = _require_existing_artifact(path)
    try:
        payload: Any = json.loads(safe_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        LOG.warning("Failed to parse JSON artifact", path=str(safe_path), error=str(exc))
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Invalid JSON artifact") from exc
    return JSONResponse(content=payload)


@router.get("/text", include_in_schema=False)
async def get_local_artifact_text(path: str = Query(...)) -> PlainTextResponse:
    """Serve a text/log artifact from an approved artifact directory."""
    safe_path = _require_existing_artifact(path)
    content = safe_path.read_text(encoding="utf-8", errors="replace")
    return PlainTextResponse(content=content)


def is_local_artifact_serving_enabled() -> bool:
    """Return whether local `/artifact/*` routes should be mounted on the API server."""
    return settings.SKYVERN_STORAGE_TYPE == "local" or os.getenv("ENABLE_LOCAL_ARTIFACT_ROUTES", "").lower() == "true"
