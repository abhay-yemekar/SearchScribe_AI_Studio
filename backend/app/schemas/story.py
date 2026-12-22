"""The writer's own experience: their answers, and the lines a draft took from them."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

MAX_STORY_ANSWERS = 5


class StoryQuestion(BaseModel):
    question: str
    why: str


PostLanguage = Literal["english", "hindi", "hinglish"]


class StoryAnswer(BaseModel):
    question: str = Field(min_length=1, max_length=300)
    answer: str = Field(min_length=1, max_length=1500)

    @field_validator("question", "answer", mode="before")
    @classmethod
    def strip_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class OwnLine(BaseModel):
    """Text in the article that came from answer number ``answer`` (from 1)."""

    answer: int = Field(ge=1, le=MAX_STORY_ANSWERS)
    text: str = Field(min_length=1)


class ArticleStory(BaseModel):
    """Server-owned, like research and photos: a save can't add or change it."""

    answers: list[StoryAnswer] = Field(max_length=MAX_STORY_ANSWERS)
    lines: list[OwnLine] = Field(default_factory=list)

    def present_in(self, blocks: list[str]) -> ArticleStory:
        """Drop lines an edit has since reworded or removed."""
        return self.model_copy(update={
            "lines": [line for line in self.lines if any(line.text in block for block in blocks)],
        })


class StoryQuestionsRequest(BaseModel):
    # Same bounds as GenerateArticleRequest.query; the topic is sent again with the draft.
    query: str = Field(min_length=3, max_length=500)

    @field_validator("query", mode="before")
    @classmethod
    def strip_query(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class StoryQuestionsOut(BaseModel):
    questions: list[StoryQuestion]
    # False when the AI was unavailable or over its limit and these are the general ones.
    tailored: bool
