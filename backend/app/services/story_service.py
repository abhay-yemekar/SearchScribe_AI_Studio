"""Interview questions for "Your story". Any failure falls back to general questions."""

from __future__ import annotations

import logging
from datetime import timedelta

from sqlalchemy.orm import Session

from ..ai.base import LLMError
from ..ai.budget import within_operation_budget
from ..ai.factory import get_provider
from ..ai.story import GENERAL_QUESTIONS, suggest_questions
from ..core.config import settings
from ..db.base import utc_now
from ..db.models import User
from ..repositories.generation_repo import GenerationRepository
from ..schemas.story import StoryQuestionsOut
from .security_buckets import take_bucket

logger = logging.getLogger(__name__)

_GENERAL = StoryQuestionsOut(questions=GENERAL_QUESTIONS, tailored=False)


class StoryService:
    def __init__(self, db: Session) -> None:
        self.db = db

    @within_operation_budget
    def questions(self, user: User, query: str) -> StoryQuestionsOut:
        user_id = user.id
        if not self._take_daily_use(user_id):
            return _GENERAL
        try:
            response = suggest_questions(query, get_provider())
        except (LLMError, ValueError) as exc:
            # The questions help the writer; they must never stand between them and a draft.
            logger.warning("story.questions_fallback",
                           extra={"user_id": user_id, "error": type(exc).__name__})
            return _GENERAL
        GenerationRepository(self.db).record(
            user_id=user_id, kind="story_questions", provider=response.provider,
            model=response.model, prompt_name=response.prompt_name,
            prompt_version=response.prompt_version, status="success",
            input_tokens=response.input_tokens, output_tokens=response.output_tokens,
            latency_ms=response.latency_ms,
        )
        return StoryQuestionsOut(questions=response.data.questions, tailored=True)

    def _take_daily_use(self, user_id: int) -> bool:
        start = utc_now().replace(hour=0, minute=0, second=0, microsecond=0)
        end = start + timedelta(days=1)
        for scope, value, limit in (
            ("story-questions:user", str(user_id), settings.story_questions_daily_user_limit),
            ("story-questions:global", "all", settings.story_questions_daily_global_limit),
        ):
            if limit < 1 or not take_bucket(self.db, scope, value, start, end, limit):
                self.db.rollback()
                return False
        self.db.commit()  # Before the AI call, so no transaction is held open during it.
        return True
