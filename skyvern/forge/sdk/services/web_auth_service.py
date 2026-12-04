from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import secrets
import time
from contextvars import ContextVar, Token
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import urlencode

import httpx
import jwt
import structlog
from fastapi import HTTPException, Request, Response, status
from google.auth.transport import requests as google_auth_requests
from google.oauth2 import id_token as google_id_token
from jwt.exceptions import PyJWTError

from skyvern.config import settings
from skyvern.forge import app
from skyvern.forge.sdk.db.agent_db import AgentDB
from skyvern.forge.sdk.db.repositories.web_auth import AuthenticatedSessionRecord, utcnow_naive

LOG = structlog.get_logger()

_PBKDF2_SCHEME = "pbkdf2_sha256"
_PBKDF2_ITERATIONS = 600_000
_UNSAFE_HTTP_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})
_GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
_GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
_GOOGLE_OAUTH_COOKIE_NAME = "wios_google_oauth"
_GOOGLE_OAUTH_STATE_TTL_SECONDS = 600


@dataclass(frozen=True)
class WebRequestAuthContext:
    """Per-request cookie & CSRF metadata captured by ASGI middleware."""

    session_token: str | None
    csrf_header: str | None
    http_method: str


_web_request_auth_ctx: ContextVar[WebRequestAuthContext | None] = ContextVar(
    "web_request_auth_ctx",
    default=None,
)


def set_web_request_auth_context(ctx: WebRequestAuthContext | None) -> Token[WebRequestAuthContext | None]:
    return _web_request_auth_ctx.set(ctx)


def reset_web_request_auth_context(token: Token[WebRequestAuthContext | None]) -> None:
    _web_request_auth_ctx.reset(token)


def get_web_request_auth_context() -> WebRequestAuthContext | None:
    return _web_request_auth_ctx.get()


def hash_password(password: str) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        _PBKDF2_ITERATIONS,
    )
    salt_b64 = base64.urlsafe_b64encode(salt).decode("ascii")
    hash_b64 = base64.urlsafe_b64encode(derived).decode("ascii")
    return f"{_PBKDF2_SCHEME}${_PBKDF2_ITERATIONS}${salt_b64}${hash_b64}"


def verify_password(password: str, stored_hash: str | None) -> bool:
    """Verify a plaintext password against a stored PBKDF2-HMAC-SHA256 hash in constant time."""
    if not stored_hash:
        return False
    parts = stored_hash.split("$")
    if len(parts) != 4 or parts[0] != _PBKDF2_SCHEME:
        return False
    try:
        iterations = int(parts[1])
        salt = base64.urlsafe_b64decode(parts[2].encode("ascii"))
        expected = base64.urlsafe_b64decode(parts[3].encode("ascii"))
    except (ValueError, TypeError):
        return False
    candidate = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        iterations,
    )
    return hmac.compare_digest(candidate, expected)


def generate_session_token() -> str:
    """Generate a high-entropy opaque session token."""
    return secrets.token_urlsafe(32)


def generate_csrf_token() -> str:
    """Generate a per-session CSRF token."""
    return secrets.token_urlsafe(32)


def hash_session_token(token: str) -> str:
    """Hash an opaque session token with SHA-256 before database lookup or storage."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def should_use_secure_cookie(request: Request) -> bool:
    """Determine whether cookies should carry the Secure flag."""
    if settings.WEB_AUTH_COOKIE_SECURE is not None:
        return settings.WEB_AUTH_COOKIE_SECURE
    forwarded_proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    if forwarded_proto:
        return forwarded_proto == "https"
    return request.url.scheme == "https"


def set_session_cookies(
    response: Response,
    request: Request,
    *,
    session_token: str,
    csrf_token: str,
    expires_at: datetime,
) -> None:
    """Attach HttpOnly session cookie and readable CSRF cookie to the HTTP response."""
    secure = should_use_secure_cookie(request)
    now = utcnow_naive()
    max_age = max(60, int((expires_at - now).total_seconds()))

    response.set_cookie(
        key=settings.WEB_AUTH_COOKIE_NAME,
        value=session_token,
        max_age=max_age,
        httponly=True,
        secure=secure,
        samesite=settings.WEB_AUTH_COOKIE_SAMESITE,
        path="/",
    )
    response.set_cookie(
        key=settings.WEB_AUTH_CSRF_COOKIE_NAME,
        value=csrf_token,
        max_age=max_age,
        httponly=False,
        secure=secure,
        samesite=settings.WEB_AUTH_COOKIE_SAMESITE,
        path="/",
    )


def clear_session_cookies(response: Response, request: Request) -> None:
    """Clear both session and CSRF cookies from the client."""
    secure = should_use_secure_cookie(request)
    response.delete_cookie(
        key=settings.WEB_AUTH_COOKIE_NAME,
        httponly=True,
        secure=secure,
        samesite=settings.WEB_AUTH_COOKIE_SAMESITE,
        path="/",
    )
    response.delete_cookie(
        key=settings.WEB_AUTH_CSRF_COOKIE_NAME,
        httponly=False,
        secure=secure,
        samesite=settings.WEB_AUTH_COOKIE_SAMESITE,
        path="/",
    )


async def create_user_session(
    *,
    db: AgentDB,
    user_id: str,
    organization_id: str,
    request: Request,
) -> tuple[str, AuthenticatedSessionRecord]:
    """Create a persistent DB-backed user session and return (raw_token, record)."""
    raw_token = generate_session_token()
    csrf_token = generate_csrf_token()
    expires_at = utcnow_naive() + timedelta(hours=settings.WEB_AUTH_SESSION_TTL_HOURS)
    client_host = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")
    record = await db.web_auth.create_session(
        user_id=user_id,
        organization_id=organization_id,
        token_hash=hash_session_token(raw_token),
        csrf_token=csrf_token,
        expires_at=expires_at,
        user_agent=user_agent,
        ip_address=client_host,
    )
    return raw_token, record


async def resolve_active_web_session(
    session_token: str | None,
    *,
    db: AgentDB | None = None,
    csrf_header: str | None = None,
    http_method: str = "GET",
    enforce_csrf: bool = True,
    renew_if_needed: bool = True,
) -> AuthenticatedSessionRecord | None:
    """Validate an opaque session cookie against the database and enforce CSRF on mutations."""
    if not session_token:
        return None

    database = db or app.DATABASE
    token_hash = hash_session_token(session_token)
    record = await database.web_auth.get_active_session_by_token_hash(token_hash)
    if record is None:
        return None

    if enforce_csrf and http_method.upper() in _UNSAFE_HTTP_METHODS:
        if not csrf_header or not hmac.compare_digest(csrf_header, record.csrf_token):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid or missing CSRF token",
            )

    if renew_if_needed and settings.WEB_AUTH_SLIDING_RENEWAL_THRESHOLD_HOURS > 0:
        remaining = record.expires_at - utcnow_naive()
        threshold = timedelta(hours=settings.WEB_AUTH_SLIDING_RENEWAL_THRESHOLD_HOURS)
        if remaining < threshold:
            new_expires_at = utcnow_naive() + timedelta(hours=settings.WEB_AUTH_SESSION_TTL_HOURS)
            await database.web_auth.extend_session_expiry(record.session_id, new_expires_at)
            record = AuthenticatedSessionRecord(
                session_id=record.session_id,
                user=record.user,
                organization=record.organization,
                csrf_token=record.csrf_token,
                expires_at=new_expires_at,
                password_hash=record.password_hash,
            )

    return record


def resolve_google_auth_settings() -> tuple[str | None, str | None, str]:
    """Return (client_id, client_secret, redirect_uri) for Google OIDC login/signup."""
    client_id = (settings.GOOGLE_AUTH_CLIENT_ID or "").strip() or None
    client_secret = (settings.GOOGLE_AUTH_CLIENT_SECRET or "").strip() or None
    redirect_uri = (settings.GOOGLE_AUTH_REDIRECT_URI or "").strip()
    if not redirect_uri:
        redirect_uri = f"http://localhost:{settings.PORT}/auth/google/callback"
    return client_id, client_secret, redirect_uri


def is_google_auth_enabled() -> bool:
    client_id, client_secret, _ = resolve_google_auth_settings()
    return bool(client_id and client_secret)


def sanitize_next_path(next_path: str | None, default: str = "/discover") -> str:
    """Allow only safe app-relative redirect paths."""
    if not next_path:
        return default
    candidate = next_path.strip()
    if not candidate.startswith("/") or candidate.startswith("//") or "\\" in candidate:
        return default
    if candidate.startswith("/login") or candidate.startswith("/signup"):
        return default
    return candidate


def _pkce_challenge(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")


def build_google_authorize_redirect(
    request: Request,
    response: Response,
    *,
    next_path: str | None = None,
) -> str:
    """Create PKCE/state/nonce cookie and return Google OAuth 2.0 authorization URL."""
    client_id, client_secret, redirect_uri = resolve_google_auth_settings()
    if not client_id or not client_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth is not configured on this server.",
        )

    state = secrets.token_urlsafe(32)
    nonce = secrets.token_urlsafe(32)
    code_verifier = secrets.token_urlsafe(48)
    safe_next = sanitize_next_path(next_path)

    signed_payload = jwt.encode(
        {
            "state": state,
            "nonce": nonce,
            "code_verifier": code_verifier,
            "next": safe_next,
            "exp": int(time.time()) + _GOOGLE_OAUTH_STATE_TTL_SECONDS,
        },
        settings.SECRET_KEY,
        algorithm=settings.SIGNATURE_ALGORITHM,
    )
    response.set_cookie(
        key=_GOOGLE_OAUTH_COOKIE_NAME,
        value=signed_payload,
        max_age=_GOOGLE_OAUTH_STATE_TTL_SECONDS,
        httponly=True,
        secure=should_use_secure_cookie(request),
        samesite="lax",
        path="/",
    )

    params = urlencode(
        {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "nonce": nonce,
            "code_challenge": _pkce_challenge(code_verifier),
            "code_challenge_method": "S256",
            "access_type": "online",
            "prompt": "select_account",
        }
    )
    return f"{_GOOGLE_AUTH_URL}?{params}"


@dataclass(frozen=True)
class VerifiedGoogleIdentity:
    """Verified Google user profile extracted from a server-validated ID token."""

    sub: str
    email: str
    full_name: str
    avatar_url: str | None
    email_verified: bool
    next_path: str


async def verify_google_oauth_callback(
    request: Request,
    response: Response,
    *,
    code: str,
    state: str,
) -> VerifiedGoogleIdentity:
    """Validate OAuth state cookie, exchange code with Google, and verify ID token."""
    raw_state_cookie = request.cookies.get(_GOOGLE_OAUTH_COOKIE_NAME)
    response.delete_cookie(
        key=_GOOGLE_OAUTH_COOKIE_NAME,
        httponly=True,
        secure=should_use_secure_cookie(request),
        samesite="lax",
        path="/",
    )
    if not raw_state_cookie:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing OAuth state cookie.")

    try:
        state_payload = jwt.decode(
            raw_state_cookie,
            settings.SECRET_KEY,
            algorithms=[settings.SIGNATURE_ALGORITHM],
        )
    except PyJWTError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Expired or invalid OAuth state.") from exc

    expected_state = str(state_payload.get("state") or "")
    expected_nonce = str(state_payload.get("nonce") or "")
    code_verifier = str(state_payload.get("code_verifier") or "")
    safe_next = sanitize_next_path(state_payload.get("next"))

    if not expected_state or not hmac.compare_digest(state, expected_state):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OAuth state parameter.")

    client_id, client_secret, redirect_uri = resolve_google_auth_settings()
    if not client_id or not client_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth is not configured on this server.",
        )

    async with httpx.AsyncClient(timeout=15.0) as http_client:
        token_resp = await http_client.post(
            _GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": client_id,
                "client_secret": client_secret,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
                "code_verifier": code_verifier,
            },
        )
    if token_resp.status_code != 200:
        LOG.warning("Google token exchange failed", status_code=token_resp.status_code)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Google authentication failed.")

    token_json = token_resp.json()
    raw_id_token = token_json.get("id_token")
    if not isinstance(raw_id_token, str) or not raw_id_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing Google ID token.")

    try:
        claims = await asyncio.to_thread(
            google_id_token.verify_oauth2_token,
            raw_id_token,
            google_auth_requests.Request(),
            client_id,
            clock_skew_in_seconds=10,
        )
    except Exception as exc:
        LOG.warning("Google ID token verification failed", error_type=type(exc).__name__)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google ID token.") from exc

    issuer = claims.get("iss")
    if issuer not in {"accounts.google.com", "https://accounts.google.com"}:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google token issuer.")

    token_nonce = claims.get("nonce")
    if not expected_nonce or not isinstance(token_nonce, str) or not hmac.compare_digest(token_nonce, expected_nonce):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google token nonce.")

    email_verified = bool(claims.get("email_verified"))
    raw_email = claims.get("email")
    sub = claims.get("sub")
    if not email_verified or not isinstance(raw_email, str) or not isinstance(sub, str) or not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account email must be verified.",
        )

    email = raw_email.strip().lower()
    raw_name = claims.get("name")
    full_name = raw_name.strip() if isinstance(raw_name, str) and raw_name.strip() else email.split("@", 1)[0]
    avatar_url = claims.get("picture") if isinstance(claims.get("picture"), str) else None

    return VerifiedGoogleIdentity(
        sub=sub,
        email=email,
        full_name=full_name,
        avatar_url=avatar_url,
        email_verified=email_verified,
        next_path=safe_next,
    )
