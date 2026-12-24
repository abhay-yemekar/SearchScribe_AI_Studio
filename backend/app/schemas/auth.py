"""Auth request/response schemas."""

from __future__ import annotations

import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from .timestamps import UtcDateTime

_PASSWORD_RULE = re.compile(r"^(?=.*[A-Za-z])(?=.*\d).{8,128}$")


class SignupRequest(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        if not _PASSWORD_RULE.match(value):
            raise ValueError(
                "Password must be 8+ characters and contain a letter and a digit"
            )
        return value

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        # One line, whatever was pasted; PostgreSQL text can't hold a NUL.
        value = " ".join(value.replace("\x00", " ").split())
        if not value:
            raise ValueError("Name cannot be blank")
        return value


class UpdateProfileRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        return SignupRequest.strip_name(value)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class SecurityTokenRequest(BaseModel):
    token: str = Field(min_length=20, max_length=200)


class ResetPasswordRequest(SecurityTokenRequest):
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        return SignupRequest.password_strength(value)


class MessageOut(BaseModel):
    message: str


class GoogleRequest(BaseModel):
    credential: str = Field(min_length=1, max_length=10000)


class GoogleLinkRequest(GoogleRequest):
    password: str = Field(min_length=1, max_length=128)


class PasswordAddRequest(GoogleRequest):
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        return SignupRequest.password_strength(value)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        return SignupRequest.password_strength(value)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    name: str
    email_verified: bool
    created_at: UtcDateTime


class TokenOut(BaseModel):
    """Access token payload. The refresh token lives only in an HttpOnly cookie."""

    access_token: str
    token_type: str = "bearer"  # noqa: S105 - OAuth token type, not a secret
    expires_in: int  # seconds
    user: UserOut
