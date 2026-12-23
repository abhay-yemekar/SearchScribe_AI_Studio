"""Semantic research intent; the model never selects tools, hosts or date bounds."""

from __future__ import annotations

import json
import logging
import re
from dataclasses import replace
from datetime import UTC, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from ..core.config import settings
from .base import LLMError, LLMProvider, ProviderResponse, TransientLLMError
from .budget import attempt_budget
from .factory import _build_provider
from .places import GOVERNMENT_SITES, names_country, search_country

logger = logging.getLogger(__name__)
PLANNING_PROMPT_VERSION = "v2"
MAX_OFFICIAL_SITES = 4
MAX_READER_QUESTIONS = 6
_SITE = re.compile(r"[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,4}")
_TOO_WIDE = re.compile(r"(?:co|com|org|net|gen|ind|firm)\.[a-z]{2}")  # Half the web of a country.


def _ask_for_every_field(schema: dict[str, Any]) -> None:
    """A model may skip an optional field, so the request makes all of them required.
    Validation still accepts a plan without the newer ones."""
    schema["required"] = list(schema["properties"])
    for field in schema["properties"].values():
        field.pop("default", None)


# Sent to Gemini as the response format: trim new fields in a validator instead of adding
# length or count bounds, which it has answered with 400 before (#63).
class ResearchPlan(BaseModel):
    model_config = ConfigDict(json_schema_extra=_ask_for_every_field)

    mode: Literal["reference", "reporting", "general", "historical"]
    requires_current_sources: bool
    primary_sources_only: bool
    supplemental_query: str = Field(max_length=500)
    clarification_question: str = Field(max_length=300)
    # Where the readers are. It is only used when the answer depends on it, and only a name
    # from the search service's own list survives.
    depends_on_place: bool = False
    country: str = ""
    # Sites of the bodies responsible for the facts. A wrong guess finds nothing and does no
    # harm: these get a search of their own, beside the open ones.
    official_sites: list[str] = Field(default_factory=list)
    official_query: str = ""
    # What a reader wants answered. It decides which parts of each page are read.
    reader_questions: list[str] = Field(default_factory=list)

    @field_validator("official_sites")
    @classmethod
    def usable_sites(cls, value: list[str]) -> list[str]:
        sites = (re.sub(r"^(?:https?://)?(?:www\.|\*\.)?", "", site.strip().lower()).split("/")[0]
                 for site in value)
        return list(dict.fromkeys(site for site in sites if _SITE.fullmatch(site)
                                  and not _TOO_WIDE.fullmatch(site)))[:MAX_OFFICIAL_SITES]

    @field_validator("reader_questions")
    @classmethod
    def short_questions(cls, value: list[str]) -> list[str]:
        questions = (" ".join(question.split())[:160] for question in value)
        return list(dict.fromkeys(question for question in questions if question))[
            :MAX_READER_QUESTIONS]

    @field_validator("country")
    @classmethod
    def known_country(cls, value: str) -> str:
        return search_country(value)

    @model_validator(mode="after")
    def country_only_when_it_matters(self) -> ResearchPlan:
        if not self.depends_on_place:
            self.country = ""
        government = GOVERNMENT_SITES.get(self.country)
        if government and self.official_sites and government not in self.official_sites:
            self.official_sites.append(government)
        return self

    @field_validator("supplemental_query", "clarification_question", "official_query")
    @classmethod
    def plain_text(cls, value: str) -> str:
        return " ".join(value.split())[:500]


def research_provider(provider: LLMProvider, *, review: bool = False) -> LLMProvider:
    if review and settings.research_reviewer_provider:
        # Keep review output compatibility separate from article output policy.
        # Local schema and source/passage ownership checks still run before use.
        if settings.research_reviewer_provider == "groq":
            from .groq import GroqProvider

            return GroqProvider(model=settings.research_reviewer_model, json_mode="json_object")
        return _build_provider(
            settings.research_reviewer_provider, settings.research_reviewer_model,
        )
    if settings.research_planner_provider:
        return _build_provider(
            settings.research_planner_provider, settings.research_planner_model,
        )
    return provider


def _with_local_search(plan: ResearchPlan, query: str) -> ResearchPlan:
    """A topic that depends on a country is always searched once with the country's name."""
    if not plan.country or plan.clarification_question or any(
        names_country(text, plan.country) for text in (query, plan.supplemental_query)
    ):
        return plan
    local = f"{plan.supplemental_query or query} in {plan.country.title()}"
    return plan.model_copy(update={"supplemental_query": local})


def plan_research(
    query: str, provider: LLMProvider, time_zone: str | None = None,
) -> ProviderResponse[ResearchPlan]:
    provider = research_provider(provider)
    variables = {"topic_json": json.dumps(query, ensure_ascii=False).replace(
        "<", "\\u003c"
    ).replace(">", "\\u003e"), "current_date": datetime.now(UTC).date().isoformat(),
        "time_zone": time_zone or "unknown"}

    def attempt(selected: LLMProvider, seconds: int) -> ProviderResponse[ResearchPlan]:
        from .groq import GroqProvider

        if isinstance(selected, GroqProvider):
            selected = GroqProvider(selected.model, reasoning_effort="low", max_output_tokens=2048)
        with attempt_budget(seconds):
            response = selected.generate(
                "research_planning", PLANNING_PROMPT_VERSION, variables, ResearchPlan,
            )
            return replace(response, data=_with_local_search(response.data, query))

    # One primary attempt, plus one explicitly configured availability fallback.
    # Never retry refusals, invalid schema, or semantic clarification decisions.
    try:
        try:
            return attempt(provider, 15)
        except TransientLLMError:
            if not settings.research_planner_fallback_provider:
                raise
            provider = _build_provider(
                settings.research_planner_fallback_provider,
                settings.research_planner_fallback_model,
            )
        logger.warning("research.planner_fallback",
                       extra={"provider": provider.name, "model": provider.model})
        return attempt(provider, 10)
    except LLMError as exc:
        exc.provider, exc.model = provider.name, provider.model
        raise
