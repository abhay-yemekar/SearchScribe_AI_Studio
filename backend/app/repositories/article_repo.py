"""Data access for articles, versions, and SEO metadata. Always user-scoped."""

from __future__ import annotations

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..db.base import utc_now
from ..db.models import Article, ArticleVersion, SeoMetadata

DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 50


class ArticleRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    # --- reads ---

    def get_for_user(self, user_id: int, article_id: int) -> Article | None:
        return self.db.scalar(
            select(Article).where(Article.id == article_id, Article.user_id == user_id)
        )

    def list_for_user(
        self, user_id: int, *, limit: int, cursor: int | None, search: str = "",
    ) -> list[Article]:
        """Newest-first cursor pagination (cursor = last seen article id)."""
        query = (
            select(Article)
            .where(Article.user_id == user_id)
            .order_by(Article.id.desc())
            .limit(min(limit, MAX_PAGE_SIZE + 1))
        )
        if cursor is not None:
            query = query.where(Article.id < cursor)
        # Every word must appear in the title or the topic; autoescape keeps % and _ literal.
        # PostgreSQL text can't hold a NUL, so a search with one would be an error.
        for word in search.replace("\0", " ").split():
            query = query.where(or_(Article.title.icontains(word, autoescape=True),
                                    Article.query.icontains(word, autoescape=True)))
        return list(self.db.scalars(query))

    def latest_version(self, article_id: int) -> ArticleVersion | None:
        return self.db.scalar(
            select(ArticleVersion)
            .where(ArticleVersion.article_id == article_id)
            .order_by(ArticleVersion.version.desc())
            .limit(1)
        )

    def latest_versions(self, article_ids: list[int]) -> dict[int, ArticleVersion]:
        latest = (
            select(ArticleVersion.article_id, func.max(ArticleVersion.version).label("version"))
            .where(ArticleVersion.article_id.in_(article_ids))
            .group_by(ArticleVersion.article_id)
            .subquery()
        )
        rows = self.db.scalars(
            select(ArticleVersion).join(
                latest,
                (ArticleVersion.article_id == latest.c.article_id)
                & (ArticleVersion.version == latest.c.version),
            )
        )
        return {row.article_id: row for row in rows}

    def get_version(self, article_id: int, version: int) -> ArticleVersion | None:
        return self.db.scalar(
            select(ArticleVersion).where(
                ArticleVersion.article_id == article_id,
                ArticleVersion.version == version,
            )
        )

    def versions_for_article(self, article_id: int) -> list[ArticleVersion]:
        return list(
            self.db.scalars(
                select(ArticleVersion)
                .where(ArticleVersion.article_id == article_id)
                .order_by(ArticleVersion.version.desc())
            )
        )

    def get_seo(self, article_id: int) -> SeoMetadata | None:
        return self.db.scalar(select(SeoMetadata).where(SeoMetadata.article_id == article_id))

    def count_for_user(self, user_id: int) -> int:
        return int(
            self.db.scalar(
                select(func.count()).select_from(Article).where(Article.user_id == user_id)
            )
            or 0
        )

    # --- writes ---

    def create(self, *, user_id: int, title: str, query: str, status: str = "ready") -> Article:
        article = Article(user_id=user_id, title=title, query=query, status=status)
        self.db.add(article)
        self.db.flush()
        return article

    def add_version(
        self,
        article: Article,
        *,
        version: int,
        content: str,
        change_type: str,
        seo_snapshot: str | None = None,
    ) -> ArticleVersion:
        record = ArticleVersion(
            article_id=article.id,
            version=version,
            content=content,
            change_type=change_type,
            seo_snapshot=seo_snapshot,
        )
        # Every save, restore, rewrite and photo change lands here. The column's
        # onupdate fires only when an `articles` column changes, so set it here.
        article.updated_at = utc_now()
        self.db.add(record)
        self.db.flush()
        return record

    def set_seo(self, article: Article, seo_values: dict) -> SeoMetadata:
        """Insert or replace the 1:1 SEO row for an article."""
        existing = self.get_seo(article.id)
        if existing is not None:
            self.db.delete(existing)
            self.db.flush()
        row = SeoMetadata(article_id=article.id, **seo_values)
        self.db.add(row)
        self.db.flush()
        return row

    def rename(self, article: Article, title: str) -> Article:
        article.title = title
        self.db.commit()
        return article

    def delete_for_user(self, user_id: int, article_id: int) -> bool:
        article = self.get_for_user(user_id, article_id)
        if article is None:
            return False
        self.db.delete(article)
        self.db.commit()
        return True
