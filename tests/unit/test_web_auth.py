from __future__ import annotations

from datetime import timedelta
from types import SimpleNamespace
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from fastapi import Depends, FastAPI

from skyvern.config import settings
from skyvern.forge import api_app as forge_api_app
from skyvern.forge import app as forge_app
from skyvern.forge.sdk.db.agent_db import AgentDB
from skyvern.forge.sdk.db.repositories.web_auth import utcnow_naive
from skyvern.forge.sdk.db.sqlite_schema import ensure_sqlite_schema
from skyvern.forge.sdk.routes.web_auth import web_auth_router
from skyvern.forge.sdk.schemas.organizations import Organization
from skyvern.forge.sdk.services import org_auth_service
from skyvern.forge.sdk.services.web_auth_service import hash_session_token


@pytest.fixture
async def web_auth_test_env(tmp_path, monkeypatch: pytest.MonkeyPatch):
    db_path = tmp_path / "web_auth_test.db"
    db_url = f"sqlite+aiosqlite:///{db_path}"
    db = AgentDB(db_url)
    await ensure_sqlite_schema(db.engine)

    monkeypatch.setattr(forge_app, "DATABASE", db)
    monkeypatch.setattr(org_auth_service.app, "DATABASE", db)
    monkeypatch.setattr(settings, "SECRET_KEY", "test-secret-key-for-web-auth-at-least-32-bytes")
    monkeypatch.setattr(settings, "FRONTEND_BASE_URL", "http://localhost:8080")
    monkeypatch.setattr(settings, "GOOGLE_AUTH_CLIENT_ID", None)
    monkeypatch.setattr(settings, "GOOGLE_AUTH_CLIENT_SECRET", None)
    monkeypatch.setattr(settings, "GOOGLE_AUTH_REDIRECT_URI", None)

    test_app = FastAPI()
    test_app.add_middleware(forge_api_app.WebSessionContextMiddleware)
    test_app.include_router(web_auth_router, prefix="/auth")
    test_app.include_router(web_auth_router, prefix="/api/v1/auth")

    @test_app.get("/api/v1/protected/items")
    async def list_protected_items(
        current_org: Organization = Depends(org_auth_service.get_current_org),
    ) -> dict[str, str]:
        return {"organization_id": current_org.organization_id}

    @test_app.post("/api/v1/protected/items")
    async def create_protected_item(
        current_org: Organization = Depends(org_auth_service.get_current_org),
    ) -> dict[str, str]:
        return {"created_for_org": current_org.organization_id}

    try:
        yield test_app, db
    finally:
        await db.engine.dispose()


@pytest.mark.asyncio
async def test_register_login_session_csrf_and_logout_flow(web_auth_test_env) -> None:
    test_app, db = web_auth_test_env

    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=test_app),
        base_url="http://localhost:8000",
    ) as client:
        # Unauthenticated request to protected route fails
        unauth = await client.get("/api/v1/protected/items")
        assert unauth.status_code == 403

        # Register new user
        reg_resp = await client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Alice Mercer",
                "email": "Alice@Example.com",
                "password": "Password123",
                "confirm_password": "Password123",
            },
        )
        assert reg_resp.status_code == 201
        reg_body = reg_resp.json()
        assert reg_body["user"]["email"] == "alice@example.com"
        assert reg_body["user"]["full_name"] == "Alice Mercer"
        csrf_token = reg_body["csrf_token"]
        alice_org_id = reg_body["organization"]["organization_id"]
        assert alice_org_id.startswith("o_")

        # Session cookie must be HttpOnly
        set_cookie_headers = reg_resp.headers.get_list("set-cookie")
        session_cookie_header = next(h for h in set_cookie_headers if h.startswith("wios_session="))
        assert "HttpOnly" in session_cookie_header
        assert "SameSite=lax" in session_cookie_header or "SameSite=Lax" in session_cookie_header

        # /auth/me restores session on refresh
        me_resp = await client.get("/api/v1/auth/me")
        assert me_resp.status_code == 200
        assert me_resp.json()["organization"]["organization_id"] == alice_org_id

        # Protected GET works with HttpOnly cookie
        items_resp = await client.get("/api/v1/protected/items")
        assert items_resp.status_code == 200
        assert items_resp.json()["organization_id"] == alice_org_id

        # Protected POST without CSRF token is rejected
        csrf_fail = await client.post("/api/v1/protected/items")
        assert csrf_fail.status_code == 403

        # Protected POST with valid CSRF token succeeds
        csrf_ok = await client.post(
            "/api/v1/protected/items",
            headers={"X-CSRF-Token": csrf_token},
        )
        assert csrf_ok.status_code == 200
        assert csrf_ok.json()["created_for_org"] == alice_org_id

        # Capture raw session cookie before logout to verify server-side revocation
        old_session_cookie = client.cookies.get("wios_session")
        assert old_session_cookie

        # Logout revokes session on server
        logout_resp = await client.post(
            "/api/v1/auth/logout",
            headers={"X-CSRF-Token": csrf_token},
        )
        assert logout_resp.status_code == 200

        # Replaying old session cookie fails
        client.cookies.clear()
        client.cookies.set("wios_session", old_session_cookie)
        replayed_protected = await client.get("/api/v1/protected/items")
        assert replayed_protected.status_code == 401
        replayed_me = await client.get("/api/v1/auth/me")
        assert replayed_me.status_code == 401
        replayed_after_clear = await client.get("/api/v1/protected/items")
        assert replayed_after_clear.status_code in (401, 403)

        # Re-login with email & password succeeds
        client.cookies.clear()
        login_resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "alice@example.com", "password": "Password123"},
        )
        assert login_resp.status_code == 200
        assert login_resp.json()["organization"]["organization_id"] == alice_org_id

        # Duplicate registration fails with 409
        dup_resp = await client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Alice Duplicate",
                "email": "alice@example.com",
                "password": "Password123",
                "confirm_password": "Password123",
            },
        )
        assert dup_resp.status_code == 409

        # Expired session in DB returns 401
        new_cookie = login_resp.cookies.get("wios_session")
        assert new_cookie
        record = await db.web_auth.get_active_session_by_token_hash(hash_session_token(new_cookie))
        assert record is not None
        await db.web_auth.extend_session_expiry(record.session_id, utcnow_naive() - timedelta(minutes=5))
        expired_me = await client.get("/api/v1/auth/me")
        assert expired_me.status_code == 401


@pytest.mark.asyncio
async def test_multi_user_workspace_isolation(web_auth_test_env) -> None:
    test_app, _ = web_auth_test_env

    async with (
        httpx.AsyncClient(transport=httpx.ASGITransport(app=test_app), base_url="http://localhost:8000") as client_a,
        httpx.AsyncClient(transport=httpx.ASGITransport(app=test_app), base_url="http://localhost:8000") as client_b,
    ):
        reg_a = await client_a.post(
            "/api/v1/auth/register",
            json={
                "full_name": "User One",
                "email": "user1@example.com",
                "password": "Password123",
                "confirm_password": "Password123",
            },
        )
        reg_b = await client_b.post(
            "/api/v1/auth/register",
            json={
                "full_name": "User Two",
                "email": "user2@example.com",
                "password": "Password123",
                "confirm_password": "Password123",
            },
        )
        assert reg_a.status_code == 201
        assert reg_b.status_code == 201

        org_a = (await client_a.get("/api/v1/protected/items")).json()["organization_id"]
        org_b = (await client_b.get("/api/v1/protected/items")).json()["organization_id"]
        assert org_a != org_b

        # Registering another user with the exact same full_name must not collide on organizations.slug
        reg_same_name = await client_a.post(
            "/api/v1/auth/register",
            json={
                "full_name": "User One",
                "email": "user1-second@example.com",
                "password": "Password123",
                "confirm_password": "Password123",
            },
        )
        assert reg_same_name.status_code == 201
        assert reg_same_name.json()["organization"]["organization_id"] != org_a


@pytest.mark.asyncio
async def test_google_oauth_signup_and_account_linking(
    web_auth_test_env,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    test_app, db = web_auth_test_env
    monkeypatch.setattr(settings, "GOOGLE_AUTH_CLIENT_ID", "google-client-id.apps.googleusercontent.com")
    monkeypatch.setattr(settings, "GOOGLE_AUTH_CLIENT_SECRET", "google-client-secret")
    monkeypatch.setattr(settings, "GOOGLE_AUTH_REDIRECT_URI", "http://localhost:8000/api/v1/auth/google/callback")

    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=test_app),
        base_url="http://localhost:8000",
        follow_redirects=False,
    ) as client:
        # Step 1: Providers endpoint reports google_enabled=True
        providers = await client.get("/api/v1/auth/providers")
        assert providers.status_code == 200
        assert providers.json()["google_enabled"] is True

        # Step 2: Initiate Google login -> sets signed state cookie & redirects to Google
        init_resp = await client.get("/api/v1/auth/google/login?next=/agents")
        assert init_resp.status_code == 302
        auth_url = urlparse(init_resp.headers["location"])
        assert auth_url.netloc == "accounts.google.com"
        query = parse_qs(auth_url.query)
        state = query["state"][0]
        nonce = query["nonce"][0]
        assert query["code_challenge_method"][0] == "S256"

        # Mock Google token endpoint + ID token verification
        class FakeGoogleHttpClient:
            def __init__(self, *args, **kwargs):
                pass

            async def __aenter__(self):
                return self

            async def __aexit__(self, exc_type, exc, tb):
                return False

            async def post(self, url, data=None):
                assert url == "https://oauth2.googleapis.com/token"
                assert data["code"] == "google-auth-code"
                return SimpleNamespace(status_code=200, json=lambda: {"id_token": "fake-google-id-token"})

        monkeypatch.setattr("skyvern.forge.sdk.services.web_auth_service.httpx.AsyncClient", FakeGoogleHttpClient)
        monkeypatch.setattr(
            "skyvern.forge.sdk.services.web_auth_service.google_id_token.verify_oauth2_token",
            lambda raw_tok, req, aud, **_kwargs: {
                "iss": "https://accounts.google.com",
                "aud": aud,
                "sub": "google-sub-12345",
                "email": "GoogleUser@Example.com",
                "email_verified": True,
                "name": "Google User",
                "picture": "https://example.com/avatar.png",
                "nonce": nonce,
            },
        )

        # Step 3: Callback creates user + workspace and redirects to /agents
        cb_resp = await client.get(f"/auth/google/callback?code=google-auth-code&state={state}")
        assert cb_resp.status_code == 302
        assert cb_resp.headers["location"] == "http://localhost:8080/agents"

        me_resp = await client.get("/api/v1/auth/me")
        assert me_resp.status_code == 200
        me_data = me_resp.json()
        assert me_data["user"]["email"] == "googleuser@example.com"
        assert me_data["user"]["google_linked"] is True
        assert me_data["user"]["email_verified"] is True

        # Step 4: Verify existing password user with same email links Google sub cleanly
        await db.web_auth.create_user_with_workspace(
            email="linked@example.com",
            full_name="Existing User",
            password_hash="pbkdf2_sha256$600000$abc$def",
            email_verified=False,
        )
        init_link = await client.get("/api/v1/auth/google/login?next=/discover")
        link_query = parse_qs(urlparse(init_link.headers["location"]).query)
        link_state = link_query["state"][0]
        link_nonce = link_query["nonce"][0]

        monkeypatch.setattr(
            "skyvern.forge.sdk.services.web_auth_service.google_id_token.verify_oauth2_token",
            lambda raw_tok, req, aud, **_kwargs: {
                "iss": "https://accounts.google.com",
                "aud": aud,
                "sub": "google-sub-linked-999",
                "email": "linked@example.com",
                "email_verified": True,
                "name": "Existing User",
                "nonce": link_nonce,
            },
        )
        cb_link = await client.get(f"/api/v1/auth/google/callback?code=google-auth-code&state={link_state}")
        assert cb_link.status_code == 302
        linked_user = await db.web_auth.get_user_by_email("linked@example.com")
        assert linked_user is not None
        assert linked_user[0].google_linked is True
        assert linked_user[2] == "google-sub-linked-999"
