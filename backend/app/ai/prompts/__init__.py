"""Versioned prompt registry.

Prompts live as files under app/ai/prompts/ and are registered with an
(name, version) key. Generation metadata records both, making AI behavior
reproducible and debuggable.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from jinja2 import Environment, StrictUndefined

PROMPTS_DIR = Path(__file__).parent

# (name, version) -> file inside PROMPTS_DIR
_REGISTRY: dict[tuple[str, str], str] = {
    ("article_generation", "v1"): "article_generation_v1.md",
    ("article_generation", "v2"): "article_generation_v2.md",
    ("article_generation", "v3"): "article_generation_v3.md",
    ("article_generation", "v4"): "article_generation_v4.md",
    ("article_generation", "v5"): "article_generation_v5.md",
    # v6 is v5 plus the writer's own experience; v5 still serves drafts without one.
    ("article_generation", "v6"): "article_generation_v6.md",
    # v7 and v8 are v5 and v6 plus the readers' country.
    ("article_generation", "v7"): "article_generation_v7.md",
    ("article_generation", "v8"): "article_generation_v8.md",
    ("story_answers", "v1"): "story_answers_v1.md",
    ("story_questions", "v1"): "story_questions_v1.md",
    ("research_planning", "v1"): "research_planning_v1.md",
    ("research_planning", "v2"): "research_planning_v2.md",
    ("evidence_review", "v1"): "evidence_review_v1.md",
    ("evidence_review", "v2"): "evidence_review_v2.md",
    ("draft_review", "v1"): "draft_review_v1.md",
    ("draft_review", "v2"): "draft_review_v2.md",
    ("draft_review", "v3"): "draft_review_v3.md",
    ("draft_recheck", "v1"): "draft_recheck_v1.md",
    ("draft_recheck", "v2"): "draft_recheck_v2.md",
    ("seo_generation", "v1"): "seo_generation_v1.md",
    ("seo_generation", "v2"): "seo_generation_v2.md",
    ("seo_generation", "v3"): "seo_generation_v3.md",
    ("rewrite", "v1"): "rewrite_v1.md",
    ("rewrite", "v2"): "rewrite_v2.md",
}

_env = Environment(
    autoescape=False,  # noqa: S701 - plain-text model input, never rendered as HTML
    undefined=StrictUndefined,
    keep_trailing_newline=False,
)


class UnknownPromptError(KeyError):
    pass


@lru_cache(maxsize=64)
def _load(name: str, version: str) -> str:
    try:
        filename = _REGISTRY[(name, version)]
    except KeyError:
        raise UnknownPromptError(f"prompt {name}/{version} is not registered") from None
    return (PROMPTS_DIR / filename).read_text(encoding="utf-8")


def render_prompt(name: str, version: str, variables: dict[str, str]) -> str:
    """Load and render a registered prompt. Unknown variables raise."""
    template = _env.from_string(_load(name, version))
    return template.render(**variables)


def available_prompts() -> list[tuple[str, str]]:
    return sorted(_REGISTRY)
