from __future__ import annotations

from urllib.parse import urlencode

import structlog
from fastapi import APIRouter, HTTPException, Query, Request, Response, status
from fastapi.responses import RedirectResponse

from skyvern.config import settings
from skyvern.forge import app
from skyvern.forge.sdk.db.repositories.web_auth import AuthenticatedSessionRecord
from skyvern.forge.sdk.schemas.web_auth import (
    AuthProvidersResponse,
    LoginRequest,
    LogoutResponse,
    RegisterRequest,
    WebOrganizationSummary,
    WebSessionResponse,
)
from skyvern.forge.sdk.services.web_auth_service import (
    build_google_authorize_redirect,
    clear_session_cookies,
    create_user_session,
    hash_password,
    hash_session_token,
    is_google_auth_enabled,
    resolve_active_web_session,
    set_session_cookies,
    verify_google_oauth_callback,
    verify_password,
)

LOG = structlog.get_logger()

web_auth_router = APIRouter(include_in_schema=False)


def _session_response(record: AuthenticatedSessionRecord) -> WebSessionResponse:
    return WebSessionResponse(
        user=record.user,
        organization=WebOrganizationSummary(
            organization_id=record.organization.organization_id,
            organization_name=record.organization.organization_name,
        ),
        csrf_token=record.csrf_token,
        expires_at=record.expires_at,
    )


def _frontend_redirect(path: str, *, params: dict[str, str] | None = None) -> RedirectResponse:
    base = settings.FRONTEND_BASE_URL.rstrip("/")
    query = f"?{urlencode(params)}" if params else ""
    return RedirectResponse(url=f"{base}{path}{query}", status_code=status.HTTP_302_FOUND)


@web_auth_router.get("/providers", response_model=AuthProvidersResponse)
async def get_auth_providers() -> AuthProvidersResponse:
    """Return authentication providers enabled on this backend."""
    return AuthProvidersResponse(
        password_enabled=True,
        google_enabled=is_google_auth_enabled(),
    )


@web_auth_router.post(
    "/register",
    response_model=WebSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register_user(
    payload: RegisterRequest,
    request: Request,
    response: Response,
) -> WebSessionResponse:
    """Register a new user with an isolated workspace and establish an HttpOnly session."""
    existing = await app.DATABASE.web_auth.get_user_by_email(payload.email)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    password_hash = hash_password(payload.password)
    user, organization = await app.DATABASE.web_auth.create_user_with_workspace(
        email=payload.email,
        full_name=payload.full_name,
        password_hash=password_hash,
        email_verified=False,
    )
    raw_token, session_record = await create_user_session(
        db=app.DATABASE,
        user_id=user.user_id,
        organization_id=organization.organization_id,
        request=request,
    )
    set_session_cookies(
        response,
        request,
        session_token=raw_token,
        csrf_token=session_record.csrf_token,
        expires_at=session_record.expires_at,
    )
    response.headers["Cache-Control"] = "no-store"
    LOG.info("Registered new WebIntentOS user", user_id=user.user_id, organization_id=organization.organization_id)
    return _session_response(session_record)


@web_auth_router.post("/login", response_model=WebSessionResponse)
async def login_user(
    payload: LoginRequest,
    request: Request,
    response: Response,
) -> WebSessionResponse:
    """Authenticate an existing user with email and password."""
    found = await app.DATABASE.web_auth.get_user_by_email(payload.email)
    if found is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    user, password_hash, google_sub = found
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated.",
        )

    if password_hash is None and google_sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This account uses Google Sign-In. Please continue with Google.",
        )

    if not verify_password(payload.password, password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    await app.DATABASE.web_auth.touch_user_login(user.user_id)
    raw_token, session_record = await create_user_session(
        db=app.DATABASE,
        user_id=user.user_id,
        organization_id=user.organization_id,
        request=request,
    )
    set_session_cookies(
        response,
        request,
        session_token=raw_token,
        csrf_token=session_record.csrf_token,
        expires_at=session_record.expires_at,
    )
    response.headers["Cache-Control"] = "no-store"
    return _session_response(session_record)


@web_auth_router.get("/me", response_model=WebSessionResponse)
async def get_current_session(
    request: Request,
    response: Response,
) -> WebSessionResponse:
    """Validate the HttpOnly session cookie and return the authenticated user & workspace."""
    raw_token = request.cookies.get(settings.WEB_AUTH_COOKIE_NAME)
    record = await resolve_active_web_session(
        raw_token,
        db=app.DATABASE,
        http_method="GET",
        enforce_csrf=False,
        renew_if_needed=True,
    )
    if record is None:
        if raw_token:
            clear_session_cookies(response, request)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    if raw_token:
        set_session_cookies(
            response,
            request,
            session_token=raw_token,
            csrf_token=record.csrf_token,
            expires_at=record.expires_at,
        )
    response.headers["Cache-Control"] = "no-store"
    return _session_response(record)


@web_auth_router.post("/logout", response_model=LogoutResponse)
async def logout_user(
    request: Request,
    response: Response,
) -> LogoutResponse:
    """Revoke the current server-side session and clear session cookies."""
    raw_token = request.cookies.get(settings.WEB_AUTH_COOKIE_NAME)
    if raw_token:
        csrf_header = request.headers.get("x-csrf-token")
        record = await resolve_active_web_session(
            raw_token,
            db=app.DATABASE,
            csrf_header=csrf_header,
            http_method="POST",
            enforce_csrf=True,
            renew_if_needed=False,
        )
        if record is not None:
            await app.DATABASE.web_auth.revoke_session_by_token_hash(hash_session_token(raw_token))
    clear_session_cookies(response, request)
    response.headers["Cache-Control"] = "no-store"
    return LogoutResponse(ok=True)


@web_auth_router.get("/google/login")
async def google_login(
    request: Request,
    next_path: str | None = Query(default=None, alias="next"),
) -> Response:
    """Initiate Google OpenID Connect authorization code flow with PKCE."""
    if not is_google_auth_enabled():
        return _frontend_redirect("/login", params={"error": "google_not_configured"})

    redirect_response = RedirectResponse(url="/", status_code=status.HTTP_302_FOUND)
    auth_url = build_google_authorize_redirect(request, redirect_response, next_path=next_path)
    redirect_response.headers["location"] = auth_url
    return redirect_response


@web_auth_router.get("/google/callback")
async def google_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> Response:
    """Handle Google OAuth callback, verify ID token, link/create user, and start session."""
    if error:
        return _frontend_redirect("/login", params={"error": f"google_{error}"})

    if not code or not state:
        return _frontend_redirect("/login", params={"error": "google_missing_code"})

    redirect_response = _frontend_redirect("/discover")
    try:
        identity = await verify_google_oauth_callback(
            request,
            redirect_response,
            code=code,
            state=state,
        )
    except HTTPException as exc:
        LOG.warning("Google OAuth callback rejected", detail=exc.detail)
        err_redirect = _frontend_redirect("/login", params={"error": "google_auth_failed"})
        for header_name, header_val in redirect_response.raw_headers:
            if header_name.lower() == b"set-cookie":
                err_redirect.raw_headers.append((header_name, header_val))
        return err_redirect

    # 1. Lookup by verified Google subject first.
    existing_by_sub = await app.DATABASE.web_auth.get_user_by_google_sub(identity.sub)
    if existing_by_sub is not None:
        user, _, _ = existing_by_sub
        if not user.is_active:
            return _frontend_redirect("/login", params={"error": "account_disabled"})
        await app.DATABASE.web_auth.touch_user_login(user.user_id)
    else:
        # 2. Lookup by verified email to securely link existing account without duplicates.
        existing_by_email = await app.DATABASE.web_auth.get_user_by_email(identity.email)
        if existing_by_email is not None:
            existing_user, _, existing_google_sub = existing_by_email
            if not existing_user.is_active:
                return _frontend_redirect("/login", params={"error": "account_disabled"})
            if existing_google_sub and existing_google_sub != identity.sub:
                return _frontend_redirect("/login", params={"error": "google_account_mismatch"})
            linked = await app.DATABASE.web_auth.link_google_account(
                user_id=existing_user.user_id,
                google_sub=identity.sub,
                avatar_url=identity.avatar_url,
                full_name=identity.full_name,
            )
            user = linked or existing_user
        else:
            # 3. Create brand-new user + isolated personal Organization workspace.
            user, _ = await app.DATABASE.web_auth.create_user_with_workspace(
                email=identity.email,
                full_name=identity.full_name,
                password_hash=None,
                google_sub=identity.sub,
                email_verified=True,
                avatar_url=identity.avatar_url,
            )

    raw_token, session_record = await create_user_session(
        db=app.DATABASE,
        user_id=user.user_id,
        organization_id=user.organization_id,
        request=request,
    )
    final_redirect = _frontend_redirect(identity.next_path)
    # Preserve state-cookie deletion header alongside new session cookies.
    for header_name, header_val in redirect_response.raw_headers:
        if header_name.lower() == b"set-cookie":
            final_redirect.raw_headers.append((header_name, header_val))
    set_session_cookies(
        final_redirect,
        request,
        session_token=raw_token,
        csrf_token=session_record.csrf_token,
        expires_at=session_record.expires_at,
    )
    final_redirect.headers["Cache-Control"] = "no-store"
    return final_redirect
