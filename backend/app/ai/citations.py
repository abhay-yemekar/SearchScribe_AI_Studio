"""One spelling for source marks, so they are counted, shown and removed the same way."""

from __future__ import annotations

import re

from .schemas import GeneratedArticle

_LIST = r"S\d+(?:\s*(?:[,;&/]|and)\s*S\d+)*"
# "(S4)", "(source S4)", "\u3010S4\u3011" and "\u3010S1, S2\u2020L3\u3011" instead of "[S4]".
_OTHER_MARKS = re.compile(
    rf"\((?:[Ss]ources?:?\s+)?({_LIST})\)|\u3010({_LIST})(?:\u2020[^\u3011]*)?\u3011"
)


# Some models put invisible characters inside marks, so "[S1]" looks right but matches
# nothing. The two joiners that Hindi and other scripts need (U+200C, U+200D) are not here.
_INVISIBLE = re.compile("[\u200b\u2060\ufeff]")


def tidy_citations(article: GeneratedArticle, source_ids: set[str], topic: str) -> None:
    """Rewrite known source marks to square brackets, in place. Other text stays as it is.

    A name in the topic itself is not a mark: "(S4)" in a post about the Galaxy S4.
    """
    named_in_topic = set(re.findall(r"\bS\d+\b", topic.upper()))

    def square(match: re.Match[str]) -> str:
        ids = re.findall(r"S\d+", match[1] or match[2])
        if not set(ids) <= source_ids - named_in_topic:
            return match[0]
        return f"[{', '.join(dict.fromkeys(ids))}]"

    def tidy(text: str) -> str:
        return _OTHER_MARKS.sub(square, _INVISIBLE.sub("", text))

    article.introduction = tidy(article.introduction)
    article.conclusion = tidy(article.conclusion)
    for section in article.sections:
        section.paragraphs = [tidy(text) for text in section.paragraphs]
        section.bullets = [tidy(text) for text in section.bullets]
