"""Typed application settings loaded from environment variables / .env."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal
from urllib.parse import urlsplit

from pydantic import (
    AliasChoices,
    EmailStr,
    Field,
    TypeAdapter,
    field_validator,
    model_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

from .database_url import normalize_database_url

# Sentinel default; production startup refuses to run with it (see validator).
_DEFAULT_SECRET = "change-me-in-.env"  # noqa: S105


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
        hide_input_in_errors=True,
    )

    # --- Application ---
    app_env: Literal["local", "test", "production"] = "local"
    log_level: str = "INFO"
    # The deployed commit. Render sets RENDER_GIT_COMMIT; GIT_SHA overrides it.
    git_sha: str = Field(default="", validation_alias=AliasChoices("GIT_SHA", "RENDER_GIT_COMMIT"))

    # --- Error tracking (optional; blank DSN means Sentry stays off) ---
    sentry_dsn: str = Field(default="", repr=False)
    # Enables POST /api/v1/debug/sentry-test for callers sending it as
    # X-Sentry-Test-Token. Blank (or under 32 characters) leaves the route a 404.
    sentry_test_token: str = Field(default="", repr=False)

    # --- Database ---
    database_url: str = "sqlite:///./searchscribe.db"

    # --- Auth ---
    secret_key: str = _DEFAULT_SECRET
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 14
    jwt_algorithm: str = "HS256"
    google_client_id: str = ""

    # --- Transactional security email ---
    mail_provider: Literal["disabled", "brevo", "resend"] = "disabled"
    security_email_links_enabled: bool = False
    public_site_url: str = "http://localhost:3000"
    mail_from_name: str = "SearchScribe AI"
    mail_from_email: str = ""
    mail_reply_to_email: str = ""
    brevo_api_key: str = Field(default="", repr=False)
    resend_api_key: str = Field(default="", repr=False)
    mail_timeout_seconds: int = Field(default=10, ge=1, le=30)
    password_reset_expire_minutes: int = Field(default=30, ge=5, le=60)
    email_verification_expire_hours: int = Field(default=24, ge=1, le=48)
    security_email_requests_per_hour: int = Field(default=3, ge=1, le=10)
    security_ip_requests_per_hour: int = Field(default=20, ge=1, le=100)
    # Resend's free tier allows 100 messages a day; stay under it by default.
    mail_daily_limit: int = Field(default=90, ge=1, le=299)
    mail_recovery_reserve: int = Field(default=50, ge=0, le=298)

    # --- CORS ---
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # --- Trusted client IP from the frontend proxy ---
    # Shared with frontend/proxy.ts. Blank means X-Client-IP is never trusted.
    proxy_shared_secret: str = Field(default="", repr=False)

    # --- User-selected article photos (public metadata API; no key) ---
    photo_provider: Literal["commons", "disabled"] = "commons"

    # --- AI provider ---
    ai_provider: Literal["gemini", "groq", "mock"] = "gemini"
    ai_model: str = Field(default="gemini-3.8-flash", min_length=1, max_length=60)
    gemini_api_key: str = Field(default="", repr=False)
    ai_timeout_seconds: int = Field(default=60, ge=1, le=120)
    ai_operation_timeout_seconds: int = Field(default=100, ge=10, le=180)
    ai_max_retries: int = Field(default=2, ge=0, le=2)
    ai_max_output_tokens: int = Field(default=8192, ge=128, le=16384)
    # Both fields are blank by default. A fallback never enables itself.
    ai_fallback_provider: Literal["", "gemini", "groq"] = ""
    ai_fallback_model: str = Field(default="", max_length=60)
    groq_api_key: str = Field(default="", repr=False)
    groq_max_output_tokens: int = Field(default=2048, ge=128, le=8192)
    groq_max_input_chars: int = Field(default=32000, ge=2000, le=32000)
    groq_max_response_bytes: int = Field(default=512000, ge=16384, le=512000)
    groq_reasoning_effort: Literal["", "none", "low", "medium", "high"] = ""
    groq_json_mode: Literal["json_schema", "json_object"] = "json_schema"

    # --- Bounded web research (a key enables search; mock AI remains offline) ---
    tavily_api_key: str = Field(default="", repr=False)
    # Blank pair reuses the article provider. Explicit role selection is topic-independent.
    research_planner_provider: Literal["", "gemini", "groq"] = ""
    research_planner_model: str = Field(default="", max_length=60)
    research_planner_fallback_provider: Literal["", "gemini", "groq"] = ""
    research_planner_fallback_model: str = Field(default="", max_length=60)
    research_reviewer_provider: Literal["", "gemini", "groq"] = ""
    research_reviewer_model: str = Field(default="", max_length=60)
    draft_reviewer_provider: Literal["", "gemini", "groq"] = ""
    draft_review_enabled: bool = False
    draft_reviewer_model: str = Field(default="", max_length=60)
    draft_reviewer_reasoning_effort: Literal["", "low", "medium", "high"] = "medium"
    draft_reviewer_thinking_budget: int | None = Field(default=1024, ge=0, le=8192)
    research_timeout_seconds: float = Field(default=12, ge=1, le=30)
    # Pages asked for in each search, whole; the best few become the article's sources.
    research_candidates: int = Field(default=15, ge=1, le=20)
    research_max_results: int = Field(default=6, ge=1, le=6)
    research_max_response_bytes: int = Field(default=800_000, ge=16_384, le=1_000_000)
    research_max_context_chars: int = Field(default=24_000, ge=2_000, le=24_000)
    research_max_excerpt_chars: int = Field(default=3_200, ge=200, le=6_000)
    research_min_score: float = Field(default=0.3, ge=0, le=1)
    research_recent_days: int = Field(default=30, ge=1, le=90)

    # --- Request limits ---
    max_query_length: int = 500
    max_rewrite_input_length: int = 20000
    max_article_title_length: int = 200
    # Requests with a larger body get 413 before anything parses them.
    max_request_body_bytes: int = Field(default=262_144, ge=16_384, le=5_000_000)

    # --- Rate limits (requests per minute) ---
    rate_limit_auth_per_minute: int = 10
    rate_limit_generation_per_minute: int = 5
    # Per refresh cookie value, plus a ceiling per client so random cookies are no bypass.
    rate_limit_refresh_per_minute: int = 30
    rate_limit_refresh_client_per_minute: int = 120
    # Persistent: password attempts per email address per window, success resets it.
    login_attempts_per_email: int = Field(default=10, ge=1, le=1000)
    login_attempt_window_minutes: int = Field(default=15, ge=1, le=1440)
    # Persistent: new password accounts per client IP per UTC day.
    signups_per_ip_per_day: int = Field(default=10, ge=1, le=10000)
    # Article saves, renames, duplicates and restores, per account.
    rate_limit_saves_per_minute: int = Field(default=30, ge=1, le=1000)
    # Generate and rewrite need a verified email (or a Google sign-in). Unset means
    # required in production only, so local and test stacks work without mail.
    ai_requires_verified_email: bool | None = None
    generation_daily_user_limit: int = Field(default=3, ge=1, le=10000)
    generation_daily_global_limit: int = Field(default=20, ge=1, le=100000)
    # Tailored story questions use a small AI call but no draft. Past these limits the
    # general questions are shown instead of an error.
    story_questions_daily_user_limit: int = Field(default=10, ge=0, le=10000)
    story_questions_daily_global_limit: int = Field(default=60, ge=0, le=100000)

    @field_validator("database_url")
    @classmethod
    def _normalize_database_url(cls, value: str) -> str:
        return normalize_database_url(value)

    @field_validator("draft_reviewer_thinking_budget", mode="before")
    @classmethod
    def _optional_review_budget(cls, value: object) -> object:
        return None if value in ("", "null") else value

    @field_validator("ai_model", "ai_fallback_model", "research_planner_model",
                     "research_reviewer_model", "draft_reviewer_model",
                     "research_planner_fallback_model")
    @classmethod
    def _validate_model_id(cls, value: str) -> str:
        value = value.strip()
        if any(character.isspace() or ord(character) < 32 for character in value):
            raise ValueError("AI model IDs must not contain whitespace or control characters")
        return value

    @model_validator(mode="after")
    def _validate_fallback(self) -> Settings:
        if not self.ai_model:
            raise ValueError("AI_MODEL must not be blank")
        self.gemini_api_key = self.gemini_api_key.strip()
        self.groq_api_key = self.groq_api_key.strip()
        self.research_planner_model = self.research_planner_model.strip()
        if bool(self.research_planner_provider) != bool(self.research_planner_model):
            raise ValueError(
                "RESEARCH_PLANNER_PROVIDER and RESEARCH_PLANNER_MODEL must be set together"
            )
        if self.research_planner_provider:
            key = (self.groq_api_key if self.research_planner_provider == "groq"
                   else self.gemini_api_key)
            if not key:
                raise ValueError("The configured research planner requires its provider API key")
        if bool(self.research_planner_fallback_provider) != bool(
            self.research_planner_fallback_model
        ):
            raise ValueError("Research planner fallback provider/model must be set together")
        if self.research_planner_fallback_provider:
            key = (self.groq_api_key if self.research_planner_fallback_provider == "groq"
                   else self.gemini_api_key)
            if not key:
                raise ValueError("Research planner fallback requires its provider API key")
            if (self.research_planner_fallback_provider, self.research_planner_fallback_model) == (
                self.research_planner_provider or self.ai_provider,
                self.research_planner_model or self.ai_model,
            ):
                raise ValueError("Research planner fallback must select a different model/provider")
        if bool(self.research_reviewer_provider) != bool(self.research_reviewer_model):
            raise ValueError(
                "RESEARCH_REVIEWER_PROVIDER and RESEARCH_REVIEWER_MODEL must be set together"
            )
        if self.research_reviewer_provider:
            key = (self.groq_api_key if self.research_reviewer_provider == "groq"
                   else self.gemini_api_key)
            if not key:
                raise ValueError("The configured evidence reviewer requires its provider API key")
        if bool(self.draft_reviewer_provider) != bool(self.draft_reviewer_model):
            raise ValueError(
                "DRAFT_REVIEWER_PROVIDER and DRAFT_REVIEWER_MODEL must be set together"
            )
        if self.draft_reviewer_provider:
            key = (self.groq_api_key if self.draft_reviewer_provider == "groq"
                   else self.gemini_api_key)
            if not key:
                raise ValueError("The configured draft reviewer requires its provider API key")
        if bool(self.ai_fallback_provider) != bool(self.ai_fallback_model):
            raise ValueError("AI_FALLBACK_PROVIDER and AI_FALLBACK_MODEL must be set together")
        if self.ai_fallback_provider:
            if self.ai_provider == "mock":
                raise ValueError("Mock AI must remain offline; fallback cannot be configured")
            if (
                self.ai_fallback_provider == self.ai_provider
                and self.ai_fallback_model == self.ai_model
            ):
                raise ValueError("AI fallback must select a different provider or model")
            key = self.groq_api_key if self.ai_fallback_provider == "groq" else self.gemini_api_key
            if not key.strip():
                raise ValueError("The configured AI fallback requires its provider API key")
        return self

    @field_validator("proxy_shared_secret")
    @classmethod
    def _validate_proxy_secret(cls, value: str) -> str:
        value = value.strip()
        if value and len(value) < 32:
            raise ValueError("PROXY_SHARED_SECRET must contain at least 32 characters")
        return value

    @field_validator("public_site_url")
    @classmethod
    def _validate_public_site_url(cls, value: str) -> str:
        parsed = urlsplit(value.strip())
        try:
            _ = parsed.port
        except ValueError:
            raise ValueError("PUBLIC_SITE_URL must be a valid site origin") from None
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.hostname
            or parsed.username is not None
            or parsed.password is not None
            or parsed.path not in {"", "/"}
            or parsed.query
            or parsed.fragment
            or any(character in value for character in "?#\\")
            or any(character.isspace() for character in value)
            or (
                parsed.scheme == "http"
                and parsed.hostname not in {"localhost", "127.0.0.1", "::1"}
            )
        ):
            raise ValueError(
                "PUBLIC_SITE_URL must be an HTTPS site origin (HTTP localhost is local only)"
            )
        return value.strip().rstrip("/")

    @model_validator(mode="after")
    def _default_verified_email_gate(self) -> Settings:
        if self.ai_requires_verified_email is None:
            self.ai_requires_verified_email = self.app_env == "production"
        return self

    @model_validator(mode="after")
    def _validate_mail(self) -> Settings:
        if self.mail_recovery_reserve >= self.mail_daily_limit:
            raise ValueError("MAIL_RECOVERY_RESERVE must be below MAIL_DAILY_LIMIT")
        if self.mail_provider in {"brevo", "resend"}:
            key_field = "brevo_api_key" if self.mail_provider == "brevo" else "resend_api_key"
            key = getattr(self, key_field).strip()
            if not key:
                raise ValueError(
                    f"{key_field.upper()} is required when MAIL_PROVIDER={self.mail_provider}"
                )
            setattr(self, key_field, key)
            try:
                self.mail_from_email = str(
                    TypeAdapter(EmailStr).validate_python(self.mail_from_email)
                )
            except ValueError:
                raise ValueError("MAIL_FROM_EMAIL must be a valid email address") from None
            if self.mail_reply_to_email:
                try:
                    self.mail_reply_to_email = str(
                        TypeAdapter(EmailStr).validate_python(self.mail_reply_to_email)
                    )
                except ValueError:
                    raise ValueError("MAIL_REPLY_TO_EMAIL must be a valid email address") from None
            if not self.mail_from_name.strip() or any(
                ord(char) < 32 or ord(char) == 127 for char in self.mail_from_name
            ):
                raise ValueError(
                    "MAIL_FROM_NAME must be nonblank and contain no control characters"
                )
            if self.mail_provider == "brevo" and self.security_email_links_enabled:
                raise ValueError("Brevo cannot guarantee untracked SECURITY_EMAIL_LINKS_ENABLED")
            if self.is_production and urlsplit(self.public_site_url).scheme != "https":
                raise ValueError("Production security email requires an HTTPS PUBLIC_SITE_URL")
        return self

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @model_validator(mode="after")
    def _validate_security(self) -> Settings:
        if not self.is_production:
            return self
        if self.secret_key == _DEFAULT_SECRET or len(self.secret_key) < 32:
            raise ValueError(
                "SECRET_KEY must contain at least 32 characters in production; "
                "generate a strong random value"
            )
        if self.proxy_shared_secret and self.proxy_shared_secret == self.secret_key:
            raise ValueError("PROXY_SHARED_SECRET must differ from SECRET_KEY")
        if make_url(self.database_url).get_backend_name() != "postgresql":
            raise ValueError("Production requires persistent PostgreSQL; SQLite is local/test only")
        if self.ai_provider == "mock":
            raise ValueError("AI_PROVIDER=mock is local/test only")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
