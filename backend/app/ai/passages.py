"""Pick the useful parts of a web page. Pure text work: no network, no AI call.

The search service returns whole pages as Markdown. Most of a page is menus, adverts
and paragraphs about something else, so each page is cleaned, cut into passages and
only the passages closest to the topic go on to the evidence review.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass

PASSAGE_CHARS = 750
CUT_PAGE_CHARS = 10_000
GAP = " [...] "

_FRONT_MATTER = re.compile(r"\A\s*---\n.*?\n---\n", re.DOTALL)
# Lengths are bounded so that a page of brackets cannot make these slow.
_IMAGE = re.compile(r"!\[[^\]]{0,500}\]\([^)\s]{0,2000}[^)]{0,300}\)")
_LINK = re.compile(r"\[([^\[\]]{0,500})\]\([^)]{0,2000}\)")
# Lines a page reader puts above the text of some pages.
_READER_LINE = re.compile(r"^(?:URL Source|Published Time|Markdown Content|Number of Pages):")
_HEADING = re.compile(r"^#{1,6}\s+")
_LIST_OR_TABLE = re.compile(r"^(?:[-*+•]|\d{1,2}[.)]|\|)\s*\S")
_TABLE_RULE = re.compile(r"^[\s|:=_*#-]+$")
_INLINE_MARKS = re.compile(r"\*\*|__|(?<=\s)#{1,6}\s")
_SENTENCE_END = re.compile(r"(?<=[.!?।])\s+")
# Split on punctuation, not \w: Hindi vowel signs are not "word" characters to Python.
# After ASCII: danda, double danda, dashes and curly quotes, ellipsis, rupee sign.
_WORD = re.compile(
    r"[^\s!-/:-@\[-`{-~\u0964\u0965\u2010-\u201f\u2026\u20b9]+"
)


def _words(text: str) -> list[str]:
    """Comparable words. Six letters is a crude stem: tomato/tomatoes, limit/limits."""
    return [word[:6] for word in _WORD.findall(text.casefold()) if len(word) > 2]


def _lines(markdown: str) -> list[tuple[str, bool]]:
    """Readable lines as (text, is_heading), without menus, images and buttons."""
    kept: list[tuple[str, bool]] = []
    markdown = _FRONT_MATTER.sub("", markdown)
    for raw in _IMAGE.sub(" ", markdown).splitlines():
        linked = sum(len(text) for text in _LINK.findall(raw))
        line = " ".join(_LINK.sub(r"\1", raw).split())
        heading = bool(_HEADING.match(line))
        text = _INLINE_MARKS.sub("", _HEADING.sub("", line)).strip()
        if not text or _TABLE_RULE.match(text) or _READER_LINE.match(text):
            continue
        if linked > len(text) * 0.6:
            continue
        # "Call now", "Share", "4 min read": short lines that are not a sentence, a list
        # item, a table row or a heading.
        if (not heading and len(text) < 40 and not _LIST_OR_TABLE.match(text)
                and text[-1] not in ".!?।:"):
            continue
        kept.append((text, heading))
    return kept


def split_passages(markdown: str) -> list[str]:
    """Cut a page into blocks of about PASSAGE_CHARS, each starting at a heading or line."""
    # The service stops long pages at about 10,000 characters, often inside a word. Only the
    # broken line or sentence is dropped: the rest of a table may be what readers need.
    if len(markdown) >= CUT_PAGE_CHARS:
        markdown = markdown[:max(markdown.rfind(end) for end in ("\n", ". ", "। ", "? ")) + 1]
    passages: list[str] = []
    block = ""

    def close() -> None:
        nonlocal block
        if len(block) >= 80:
            passages.append(block)
        block = ""

    for text, heading in _lines(markdown):
        if heading:
            if len(block) >= PASSAGE_CHARS // 3:
                close()
            text = text if text[-1] in ".!?।:" else f"{text}:"
        for sentence in _SENTENCE_END.split(text) if len(text) > PASSAGE_CHARS else [text]:
            for start in range(0, len(sentence), PASSAGE_CHARS):
                part = sentence[start:start + PASSAGE_CHARS]
                if block and len(block) + len(part) + 1 > PASSAGE_CHARS:
                    close()
                block = f"{block} {part}" if block else part
    close()
    return passages


@dataclass(frozen=True)
class PageText:
    """One search result: the whole page if it was readable, and the search's own extract."""

    page: str
    extract: str


class PageReader:
    """Compares pages found for one topic, and picks what is worth reading in each."""

    def __init__(self, pages: list[PageText], topic: str, questions: list[str]) -> None:
        self._extracts = [
            [set(_words(part)) for part in page.extract.split(GAP.strip())] for page in pages
        ]
        self._passages: list[list[str]] = []
        for page in pages:
            passages = split_passages(page.page)
            # A blocked page or a video still has the search's own extract.
            if sum(map(len, passages)) < len(page.extract) / 2:
                passages = [part.strip() for part in page.extract.split(GAP.strip())]
            self._passages.append(passages)
        self._words = [[set(_words(text)) for text in passages] for passages in self._passages]
        # The rarer a word is across all the pages, the more it says about a passage.
        self._seen_in = Counter(word for page in self._words for words in page for word in words)
        self._total = sum(map(len, self._words)) or 1
        self._topic = self._closeness(topic)
        self._questions = [self._closeness(question) for question in questions]

    def _closeness(self, subject: str) -> Callable[[set[str]], float]:
        weights = {word: math.log(1 + self._total / self._seen_in[word])
                   for word in set(_words(subject)) if self._seen_in[word]}
        full = sum(weights.values()) or 1
        return lambda words: sum(weight for word, weight in weights.items() if word in words) / full

    def answers(self, page: int) -> float:
        """From 0 to 1: how well the page covers the topic and the readers' questions."""
        found = self._words[page]
        return sum(max(map(close, found), default=0) for close in (self._topic, *self._questions)
                   ) / (1 + len(self._questions))

    def best(self, page: int, *, count: int, max_chars: int) -> str:
        """The passages that help most, in reading order.

        Three signals are added. The search service already marks the parts it matched by
        meaning (this also works for a Hindi topic on an English page). Topic words count.
        And a passage that answers a question better than the ones already taken counts for
        that question.
        """
        passages, words = self._passages[page], self._words[page]
        base = [self._topic(found) + max(
            (len(found & part) / len(part) for part in self._extracts[page] if part), default=0,
        ) for found in words]
        answers = [[close(found) for close in self._questions] for found in words]
        answered = [0.0] * len(self._questions)
        left, taken, used = set(range(len(passages))), set[int](), 0
        while left and len(taken) < count:
            # An answer is worth more than one more mention of the topic.
            best = max(left, key=lambda i: (base[i] + 1.5 * sum(
                max(0.0, new - old) for new, old in zip(answers[i], answered, strict=True)
            ), -i))
            left.discard(best)
            if used + len(passages[best]) + len(GAP) > max_chars:
                continue
            taken.add(best)
            used += len(passages[best]) + len(GAP)
            answered = [max(pair) for pair in zip(answers[best], answered, strict=True)]
        return GAP.join(passages[i] for i in sorted(taken))
