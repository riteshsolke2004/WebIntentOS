from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from skyvern.forge.sdk.db._error_handling import db_operation
from skyvern.forge.sdk.db.base_alchemy_db import read_retry
from skyvern.forge.sdk.db.base_repository import BaseRepository
from skyvern.forge.sdk.db.id import generate_org_id, generate_user_id, generate_user_session_id
from skyvern.forge.sdk.db.models import OrganizationModel, UserModel, UserSessionModel
from skyvern.forge.sdk.db.utils import convert_to_organization
from skyvern.forge.sdk.schemas.organizations import Organization
from skyvern.forge.sdk.schemas.web_auth import WebUser
from skyvern.utils.organization_slug import (
    OrganizationSlugCollisionError,
    derive_org_slug,
    is_org_slug_unique_violation,
    iter_org_slug_candidates,
)


def utcnow_naive() -> datetime:
    """Return a timezone-naive UTC datetime matching SQLAlchemy DateTime columns."""
    return datetime.now(UTC).replace(tzinfo=None)


@dataclass(frozen=True)
class AuthenticatedSessionRecord:
    """Validated user session paired with its user and isolated workspace organization."""

    session_id: str
    user: WebUser
    organization: Organization
    csrf_token: str
    expires_at: datetime
    password_hash: str | None = None


def _to_web_user(model: UserModel) -> WebUser:
    return WebUser(
        user_id=model.user_id,
        email=model.email,
        full_name=model.full_name,
        avatar_url=model.avatar_url,
        email_verified=bool(model.email_verified),
        google_linked=bool(model.google_sub),
        organization_id=model.organization_id,
        is_active=bool(model.is_active),
        last_login_at=model.last_login_at,
        created_at=model.created_at,
    )


class WebAuthRepository(BaseRepository):
    """Database operations for user accounts, workspace bindings, and server-side sessions."""

    @read_retry()
    @db_operation("get_user_by_email")
    async def get_user_by_email(self, email: str) -> tuple[WebUser, str | None, str | None] | None:
        normalized = email.strip().lower()
        async with self.Session() as session:
            row = (await session.scalars(select(UserModel).filter_by(email=normalized))).first()
            if row is None:
                return None
            return _to_web_user(row), row.password_hash, row.google_sub

    @read_retry()
    @db_operation("get_user_by_google_sub")
    async def get_user_by_google_sub(self, google_sub: str) -> tuple[WebUser, str | None, str | None] | None:
        async with self.Session() as session:
            row = (await session.scalars(select(UserModel).filter_by(google_sub=google_sub))).first()
            if row is None:
                return None
            return _to_web_user(row), row.password_hash, row.google_sub

    @db_operation("create_user_with_workspace")
    async def create_user_with_workspace(
        self,
        *,
        email: str,
        full_name: str,
        password_hash: str | None = None,
        google_sub: str | None = None,
        email_verified: bool = False,
        avatar_url: str | None = None,
    ) -> tuple[WebUser, Organization]:
        """Atomically create an isolated Organization workspace and User account."""
        normalized_email = email.strip().lower()
        now = utcnow_naive()
        org_id = generate_org_id()
        workspace_name = f"{full_name}'s Workspace"
        base_slug = derive_org_slug(workspace_name, org_id)
        slug_candidates = tuple(iter_org_slug_candidates(base_slug, org_id))

        last_collision: IntegrityError | None = None
        async with self.Session() as session:
            for slug_candidate in slug_candidates:
                org_model = OrganizationModel(
                    organization_id=org_id,
                    organization_name=workspace_name,
                    slug=slug_candidate,
                    max_steps_per_run=50,
                    max_retries_per_step=3,
                    created_at=now,
                    modified_at=now,
                )
                session.add(org_model)
                try:
                    await session.flush()
                except IntegrityError as exc:
                    exc.hide_parameters = True
                    await session.rollback()
                    if not is_org_slug_unique_violation(exc):
                        raise
                    last_collision = exc
                    continue

                user_model = UserModel(
                    user_id=generate_user_id(),
                    email=normalized_email,
                    full_name=full_name,
                    password_hash=password_hash,
                    google_sub=google_sub,
                    email_verified=email_verified,
                    avatar_url=avatar_url,
                    organization_id=org_id,
                    is_active=True,
                    last_login_at=now,
                    created_at=now,
                    modified_at=now,
                )
                session.add(user_model)
                await session.commit()
                await session.refresh(org_model)
                await session.refresh(user_model)
                return _to_web_user(user_model), convert_to_organization(org_model)

        raise OrganizationSlugCollisionError(
            f"Could not assign a unique slug to organization {org_id}"
        ) from last_collision

    @db_operation("link_google_account")
    async def link_google_account(
        self,
        *,
        user_id: str,
        google_sub: str,
        avatar_url: str | None = None,
        full_name: str | None = None,
    ) -> WebUser | None:
        """Link a verified Google subject identifier to an existing user account."""
        now = utcnow_naive()
        async with self.Session() as session:
            row = (await session.scalars(select(UserModel).filter_by(user_id=user_id))).first()
            if row is None:
                return None
            row.google_sub = google_sub
            row.email_verified = True
            if avatar_url and not row.avatar_url:
                row.avatar_url = avatar_url
            if full_name and not row.full_name:
                row.full_name = full_name
            row.last_login_at = now
            row.modified_at = now
            await session.commit()
            await session.refresh(row)
            return _to_web_user(row)

    @db_operation("touch_user_login")
    async def touch_user_login(self, user_id: str) -> WebUser | None:
        now = utcnow_naive()
        async with self.Session() as session:
            row = (await session.scalars(select(UserModel).filter_by(user_id=user_id))).first()
            if row is None:
                return None
            row.last_login_at = now
            row.modified_at = now
            await session.commit()
            await session.refresh(row)
            return _to_web_user(row)

    @db_operation("create_session")
    async def create_session(
        self,
        *,
        user_id: str,
        organization_id: str,
        token_hash: str,
        csrf_token: str,
        expires_at: datetime,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> AuthenticatedSessionRecord:
        now = utcnow_naive()
        async with self.Session() as session:
            session_model = UserSessionModel(
                session_id=generate_user_session_id(),
                user_id=user_id,
                organization_id=organization_id,
                token_hash=token_hash,
                csrf_token=csrf_token,
                expires_at=expires_at,
                user_agent=user_agent[:512] if user_agent else None,
                ip_address=ip_address[:128] if ip_address else None,
                created_at=now,
                last_seen_at=now,
            )
            session.add(session_model)
            await session.commit()
            await session.refresh(session_model)

            user_row = (await session.scalars(select(UserModel).filter_by(user_id=user_id))).one()
            org_row = (
                await session.scalars(select(OrganizationModel).filter_by(organization_id=organization_id))
            ).one()
            return AuthenticatedSessionRecord(
                session_id=session_model.session_id,
                user=_to_web_user(user_row),
                organization=convert_to_organization(org_row),
                csrf_token=session_model.csrf_token,
                expires_at=session_model.expires_at,
                password_hash=user_row.password_hash,
            )

    @read_retry()
    @db_operation("get_active_session_by_token_hash")
    async def get_active_session_by_token_hash(self, token_hash: str) -> AuthenticatedSessionRecord | None:
        now = utcnow_naive()
        async with self.Session() as session:
            stmt = (
                select(UserSessionModel, UserModel, OrganizationModel)
                .join(UserModel, UserSessionModel.user_id == UserModel.user_id)
                .join(OrganizationModel, UserSessionModel.organization_id == OrganizationModel.organization_id)
                .where(
                    UserSessionModel.token_hash == token_hash,
                    UserSessionModel.revoked_at.is_(None),
                    UserSessionModel.expires_at > now,
                    UserModel.is_active.is_(True),
                )
            )
            result = (await session.execute(stmt)).first()
            if result is None:
                return None
            sess_row, user_row, org_row = result
            return AuthenticatedSessionRecord(
                session_id=sess_row.session_id,
                user=_to_web_user(user_row),
                organization=convert_to_organization(org_row),
                csrf_token=sess_row.csrf_token,
                expires_at=sess_row.expires_at,
                password_hash=user_row.password_hash,
            )

    @db_operation("extend_session_expiry")
    async def extend_session_expiry(self, session_id: str, new_expires_at: datetime) -> None:
        now = utcnow_naive()
        async with self.Session() as session:
            await session.execute(
                update(UserSessionModel)
                .where(UserSessionModel.session_id == session_id, UserSessionModel.revoked_at.is_(None))
                .values(expires_at=new_expires_at, last_seen_at=now)
            )
            await session.commit()

    @db_operation("revoke_session_by_token_hash")
    async def revoke_session_by_token_hash(self, token_hash: str) -> None:
        now = utcnow_naive()
        async with self.Session() as session:
            await session.execute(
                update(UserSessionModel)
                .where(UserSessionModel.token_hash == token_hash, UserSessionModel.revoked_at.is_(None))
                .values(revoked_at=now)
            )
            await session.commit()
