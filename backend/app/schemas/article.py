"""Article/generation request and response schemas."""

from __future__ import annotations

from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from ..ai.schemas import GeneratedArticle, SeoReviewStatus
from ..core.config import settings
from .media import ArticleDocument
from .story import MAX_STORY_ANSWERS, PostLanguage, StoryAnswer
from .timestamps import UtcDateTime


class GenerateArticleRequest(BaseModel):
    query: str = Field(min_length=3, max_length=settings.max_query_length)
    # The writer's own experience. Empty means a draft from research alone.
    story: list[StoryAnswer] = Field(default_factory=list, max_length=MAX_STORY_ANSWERS)
    # Answers may be in another language than the post, so a story draft asks for one.
    language: PostLanguage | None = None
    # The browser's IANA zone, such as Asia/Kolkata. It tells the research which country
    # the readers are probably in when the topic names none.
    time_zone: str | None = Field(
        default=None, max_length=64, pattern=r"^[A-Za-z_]+(?:/[A-Za-z0-9_+-]+){0,2}$",
    )

    @field_validator("query", mode="before")
    @classmethod
    def strip_query(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class RewriteRequest(BaseModel):
    style: str = Field(min_length=1, max_length=30)


class UpdateArticleRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class SeoInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=400)
    keywords: list[Annotated[str, Field(max_length=80)]] = Field(min_length=1, max_length=15)
    og_title: str | None = Field(default=None, max_length=200)
    og_description: str | None = Field(default=None, max_length=400)
    canonical_url: str | None = Field(default=None, max_length=500)
    robots: Literal["index, follow", "noindex, follow"] = "index, follow"

    @field_validator("canonical_url")
    @classmethod
    def validate_canonical_url(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        value = value.strip()
        parsed = urlsplit(value)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("canonical_url must be an absolute HTTP(S) URL")
        return value


class RestoreVersionRequest(BaseModel):
    # The version the client is looking at; a newer one means its view is stale.
    base_version: int = Field(ge=1)


# Generous for any real draft; they bound what one saved version can hold.
MAX_BLOCK_CHARS = 5_000
MAX_PARAGRAPHS = 30
MAX_BULLETS = 50
MAX_BULLET_CHARS = 1_000


class SaveArticleRequest(BaseModel):
    base_version: int = Field(ge=1)
    content: GeneratedArticle
    seo: SeoInput

    @model_validator(mode="after")
    def validate_content_size(self) -> SaveArticleRequest:
        # Checked here rather than on GeneratedArticle: that schema is also sent to
        # the AI providers, and Gemini rejects it (400) with bounds this large.
        content = self.content
        if max(len(content.introduction), len(content.conclusion)) > MAX_BLOCK_CHARS:
            raise ValueError("introduction and conclusion are limited to 5,000 characters")
        for section in content.sections:
            if len(section.paragraphs) > MAX_PARAGRAPHS or any(
                len(paragraph) > MAX_BLOCK_CHARS for paragraph in section.paragraphs
            ):
                raise ValueError("a section allows 30 paragraphs of up to 5,000 characters")
            if len(section.bullets) > MAX_BULLETS or any(
                len(bullet) > MAX_BULLET_CHARS for bullet in section.bullets
            ):
                raise ValueError("a section allows 50 bullets of up to 1,000 characters")
        if len(content.to_markdown()) > settings.max_rewrite_input_length:
            raise ValueError("article content is too long")
        return self


class SeoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    title: str
    description: str
    keywords: list[str]
    og_title: str | None = None
    og_description: str | None = None
    canonical_url: str | None = None
    robots: str = "index, follow"
    review_status: SeoReviewStatus = "unknown"


class ArticleListItem(BaseModel):
    id: int
    title: str
    query: str
    status: str
    current_version: int
    created_at: UtcDateTime
    updated_at: UtcDateTime


class ArticleListOut(BaseModel):
    items: list[ArticleListItem]
    next_cursor: str | None = None


class ArticleDetailOut(BaseModel):
    id: int
    title: str
    query: str
    status: str
    current_version: int
    content: ArticleDocument
    markdown: str
    html: str
    seo: SeoOut | None = None
    created_at: UtcDateTime
    updated_at: UtcDateTime


class VersionListItem(BaseModel):
    version: int
    change_type: str
    word_count: int
    complete_snapshot: bool
    created_at: UtcDateTime


class VersionListOut(BaseModel):
    items: list[VersionListItem]


class VersionDetailOut(BaseModel):
    version: int
    change_type: str
    markdown: str
    created_at: UtcDateTime


class RewriteStyleOut(BaseModel):
    key: str
    label: str


class RewriteStylesOut(BaseModel):
    styles: list[RewriteStyleOut]
