"""Questions about the writer's own experience, and which sentences came from the answers.

The draft model wraps text taken from an answer in tags: <y1>...</y1> for the first
answer. The tags are removed before anything is stored, shown or exported; the wrapped
text is kept beside the article instead, so the article stays clean.
"""

from __future__ import annotations

import json
import re

from pydantic import BaseModel

from ..schemas.story import ArticleStory, OwnLine, StoryAnswer, StoryQuestion
from .base import LLMProvider, ProviderResponse, SchemaValidationError
from .budget import attempt_budget
from .schemas import ArticleSection, GeneratedArticle, SeoCandidate

QUESTION_COUNT = 3
_QUESTION_SECONDS = 15
_TRANSLATION_SECONDS = 15
_MAX_SECTIONS = 12  # GeneratedArticle.sections allows no more.
_MAX_CHARS = 220

GENERAL_QUESTIONS = [
    StoryQuestion(
        question="What happened when you tried this yourself?",
        why="Your own experience is the part no other page has.",
    ),
    StoryQuestion(
        question="What went wrong, or surprised you?",
        why="Readers trust a post that admits a mistake.",
    ),
    StoryQuestion(
        question="What would you tell a friend before they start?",
        why="Honest advice is worth more than a list of tips.",
    ),
]


class StoryQuestionSet(BaseModel):
    """Sent to the providers as a response format, so its bounds are checked below."""

    questions: list[StoryQuestion]


class StoryAnswerSet(BaseModel):
    answers: list[str]


def _prompt_json(value: object) -> str:
    # Keeps user text from closing the prompt's data tags.
    return (json.dumps(value, ensure_ascii=False)
            .replace("<", "\\u003c").replace(">", "\\u003e"))


def story_json(answers: list[StoryAnswer]) -> str:
    return _prompt_json([
        {"tag": f"y{number}", "question": item.question, "answer": item.answer}
        for number, item in enumerate(answers, start=1)
    ])


def suggest_questions(query: str, provider: LLMProvider) -> ProviderResponse[StoryQuestionSet]:
    with attempt_budget(_QUESTION_SECONDS):
        response = provider.generate(
            "story_questions", "v1", {"topic_json": _prompt_json(query)}, StoryQuestionSet,
        )
    kept: list[StoryQuestion] = []
    for item in response.data.questions:
        question, why = " ".join(item.question.split()), " ".join(item.why.split())
        if (question and why and max(len(question), len(why)) <= _MAX_CHARS
                and question.casefold() not in {k.question.casefold() for k in kept}):
            kept.append(StoryQuestion(question=question, why=why))
    if len(kept) < QUESTION_COUNT:
        failure = SchemaValidationError("Too few usable story questions")
        failure.provider, failure.model = response.provider, response.model
        raise failure
    response.data.questions = kept[:QUESTION_COUNT]
    return response


def translate_answers(
    answers: list[StoryAnswer], post_language: str, provider: LLMProvider,
) -> tuple[list[StoryAnswer], ProviderResponse[StoryAnswerSet]]:
    """The answers in the post's language, so the draft model has nothing to translate.

    Asked to translate while writing, a model often copied Hinglish answers into an
    English post. An answer that loses a number on the way keeps its original words.
    """
    with attempt_budget(_TRANSLATION_SECONDS):
        response = provider.generate("story_answers", "v1", {
            "answers_json": _prompt_json([item.answer for item in answers]),
            "post_language": post_language,
        }, StoryAnswerSet)
    texts = [" ".join(text.split()) for text in response.data.answers]
    if len(texts) != len(answers):
        failure = SchemaValidationError("Wrong number of translated answers")
        failure.provider, failure.model = response.provider, response.model
        raise failure
    return [
        item.model_copy(update={"answer": text})
        if text and _numbers(item.answer) <= _numbers(text) else item
        for item, text in zip(answers, texts, strict=True)
    ], response


def _numbers(text: str) -> set[str]:
    # int() reads Devanagari digits too, so "\u096a\u0966" and "40" count as the same number.
    return {str(int(digits)) for digits in re.findall(r"\d{1,18}", text.replace(",", ""))}


_SPAN = re.compile(r"<y(\d+)>(.*?)</y\1>", re.DOTALL | re.IGNORECASE)
_STRAY = re.compile(r"</?y\d+>|[ \t]*\[Y\d+\]", re.IGNORECASE)


def _read_block(block: str, answer_count: int) -> tuple[str, list[OwnLine]]:
    clean, position, lines = "", 0, []
    for span in _SPAN.finditer(block):
        clean += _STRAY.sub("", block[position:span.start()])
        position = span.end()
        inner = _STRAY.sub("", span.group(2))
        text = inner.strip()
        if clean and inner[:1].isspace() and not clean[-1].isspace():
            clean += " "
        clean += text
        if text and 1 <= int(span.group(1)) <= answer_count:
            lines.append(OwnLine(answer=int(span.group(1)), text=text))
    return (clean + _STRAY.sub("", block[position:])).strip(), lines


def _words(text: str) -> set[str]:
    return {word for word in re.findall(r"\w+", text.casefold()) if len(word) > 3 or word.isdigit()}


def _ended(text: str) -> str:
    if re.search(r"[.!?…।॥][\"')]*$", text):
        return text
    return text + ("।" if re.search(r"[\u0900-\u097f]", text) else ".")


def keep_every_answer(
    article: GeneratedArticle, story: ArticleStory, told: list[StoryAnswer], heading: str,
) -> ArticleStory:
    """Make sure no answer was dropped; ``told`` holds the answers as the model saw them.

    An answer the model retold without its tag is found by its words. One it left out is
    added as written: the writer took the trouble to answer, so the post must hold it.
    """
    lines, missing = list(story.lines), []
    paragraphs = [article.introduction,
                  *(text for section in article.sections for text in section.paragraphs)]
    for number, item in enumerate(told, start=1):
        if any(line.answer == number for line in lines):
            continue
        words = _words(item.answer)
        found = max(paragraphs, key=lambda text: len(words & _words(text)), default="")
        # A paragraph with a source or another answer in it isn't purely this answer.
        if (words and len(words & _words(found)) >= 0.6 * len(words) and "[S" not in found
                and not any(line.text in found for line in lines)):
            lines.append(OwnLine(answer=number, text=found))
        else:
            missing.append(OwnLine(answer=number, text=_ended(item.answer)))
    added = [line.text for line in missing]
    if added and len(article.sections) < _MAX_SECTIONS:
        article.sections.insert(0, ArticleSection(heading=heading, paragraphs=added))
    elif added:
        article.sections[0].paragraphs[:0] = added
    return story.model_copy(update={"lines": lines + missing})


def take_own_lines(article: GeneratedArticle, answers: list[StoryAnswer]) -> ArticleStory:
    """Remove the tags from ``article`` in place and return the text they wrapped."""
    lines: list[OwnLine] = []

    def read(text: str) -> str:
        clean, found = _read_block(text, len(answers))
        lines.extend(found)
        return clean

    # Only body text can be the writer's line; elsewhere a tag is just removed.
    article.title = _STRAY.sub("", article.title).strip()
    article.introduction = read(article.introduction)
    for section in article.sections:
        section.heading = _STRAY.sub("", section.heading).strip()
        section.paragraphs = [read(paragraph) for paragraph in section.paragraphs]
        section.bullets = [read(bullet) for bullet in section.bullets]
    article.conclusion = read(article.conclusion)
    unique = {line.text: line for line in reversed(lines)}
    ordered = [line for line in lines if unique.get(line.text) is line]
    return ArticleStory(answers=answers, lines=ordered)


def untagged_seo(seo: SeoCandidate | None) -> SeoCandidate | None:
    """The model writes the metadata in the same answer, so a tag can slip into it."""
    if seo is None:
        return None

    def clean(value: object) -> object:
        if isinstance(value, list):
            return [clean(item) for item in value]
        return _STRAY.sub("", value).strip() if isinstance(value, str) else value

    return SeoCandidate.model_validate({k: clean(v) for k, v in seo.model_dump().items()})


def with_tags(article: GeneratedArticle, story: ArticleStory) -> str:
    """Article Markdown with the own lines tagged again, for a rewrite to carry over."""
    markdown = article.to_markdown()
    for line in story.lines:
        markdown = markdown.replace(line.text, f"<y{line.answer}>{line.text}</y{line.answer}>", 1)
    return markdown


def article_blocks(article: GeneratedArticle) -> list[str]:
    return [
        article.introduction, article.conclusion,
        *(text for section in article.sections for text in (*section.paragraphs, *section.bullets)),
    ]
