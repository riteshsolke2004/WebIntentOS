from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, field_validator, model_validator


def _normalize_email(value: str) -> str:
    return value.strip().lower()


class WebUser(BaseModel):
    """Public representation of an authenticated WebIntentOS user."""

    user_id: str
    email: str
    full_name: str
    avatar_url: str | None = None
    email_verified: bool = False
    google_linked: bool = False
    organization_id: str
    is_active: bool = True
    last_login_at: datetime | None = None
    created_at: datetime


class WebOrganizationSummary(BaseModel):
    """Workspace organization linked to the authenticated user."""

    organization_id: str
    organization_name: str


class WebSessionResponse(BaseModel):
    """Response returned upon registration, login, or session validation."""

    user: WebUser
    organization: WebOrganizationSummary
    csrf_token: str
    expires_at: datetime


class AuthProvidersResponse(BaseModel):
    """Available authentication methods configured on the backend."""

    password_enabled: bool = True
    google_enabled: bool = False


class RegisterRequest(BaseModel):
    """Email/password user registration payload."""

    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=3, max_length=320)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        cleaned = " ".join(value.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        normalized = _normalize_email(value)
        if "@" not in normalized or "." not in normalized.split("@", 1)[-1]:
            raise ValueError("Enter a valid email address.")
        local, domain = normalized.split("@", 1)
        if not local or not domain or " " in normalized:
            raise ValueError("Enter a valid email address.")
        return normalized

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters.")
        if not any(ch.isalpha() for ch in value) or not any(ch.isdigit() for ch in value):
            raise ValueError("Password must contain at least one letter and one number.")
        return value

    @model_validator(mode="after")
    def validate_passwords_match(self) -> RegisterRequest:
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self


class LoginRequest(BaseModel):
    """Email/password login payload."""

    email: str = Field(..., min_length=3, max_length=320)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        normalized = _normalize_email(value)
        if "@" not in normalized:
            raise ValueError("Enter a valid email address.")
        return normalized


class LogoutResponse(BaseModel):
    """Response returned when a session is invalidated."""

    ok: bool = True
