"""Which parts of a web page reach the writer."""

from __future__ import annotations

import time

import pytest

from app.ai.passages import CUT_PAGE_CHARS, GAP, PageReader, PageText, split_passages

FILLER = "This paragraph talks about something else entirely, at some length and without a point. "

GARDEN = f"""[Home](/) [Shop](/shop) [Contact us](/contact)

![A red tomato](/tomato.jpg)

Call now

# Growing tomatoes in Pune

{FILLER * 4}

## When to sow

| Region | Sowing time |
| --- | --- |
| Maharashtra | October to November |

{FILLER * 4}

## How much water

Water the pot every morning in summer, and every second day in winter, until it drains.

{FILLER * 4}
"""


def _best(page: str, topic: str, questions: list[str] | None = None, *, count: int = 1,
          extract: str = "", max_chars: int = 3000) -> str:
    return PageReader([PageText(page, extract)], topic, questions or []).best(
        0, count=count, max_chars=max_chars,
    )


def test_menus_pictures_and_buttons_are_not_evidence() -> None:
    text = " ".join(split_passages(GARDEN))
    assert "Maharashtra | October to November" in text  # Tables hold the facts people need.
    for noise in ("Contact us", "tomato.jpg", "Call now", "---", "##"):
        assert noise not in text


def test_a_readers_question_finds_its_own_part_of_the_page() -> None:
    assert "October to November" in _best(GARDEN, "tomatoes", ["When to sow, which region?"])
    assert "every morning" in _best(GARDEN, "tomatoes", ["How much water in summer?"])
    both = _best(GARDEN, "tomatoes", ["Sowing time by region?", "How much water in summer?"],
                 count=2)
    assert "October to November" in both and "every morning" in both


def test_passages_keep_the_order_of_the_page_and_the_limits() -> None:
    questions = ["How much water in summer?", "Sowing time by region?"]
    text = _best(GARDEN, "tomatoes", questions, count=2)
    assert text.index("October") < text.index(GAP) < text.index("every morning")
    assert len(_best(GARDEN, "tomatoes", questions, count=9, max_chars=900)) <= 900


def test_a_hindi_page_is_read_by_whole_words() -> None:
    page = (f"# दही जमाने का तरीका\n\n{'यह हिस्सा किसी और बात के बारे में है। ' * 12}\n\n"
            "## सही तापमान\n\nदूध को उबालकर हल्का गुनगुना होने तक ठंडा करें, फिर दो चम्मच जामन मिलाएं। "
            "सर्दियों में दस घंटे तक किसी गर्म जगह पर रखें।\n")
    assert "गुनगुना" in _best(page, "घर पर दही", ["दूध का तापमान कितना रखें?"])


def test_the_search_services_own_match_counts_when_no_word_is_shared() -> None:
    match = "Water the pot every morning in summer, and every second day in winter"
    assert "every morning" in _best(GARDEN, "टमाटर को पानी", extract=match)


def test_an_unreadable_page_falls_back_to_the_search_extract() -> None:
    extract = f"First useful part of a video description.{GAP}Second useful part."
    assert _best("", "video", extract=extract, count=4) == extract
    assert _best("[Log in](/login)", "video", extract=extract, count=4) == extract


def test_a_page_cut_off_by_the_service_does_not_end_mid_sentence() -> None:
    page = f"# Title\n\n{'A complete sentence about pots. ' * (CUT_PAGE_CHARS // 31)}Then it sto"
    assert len(page) >= CUT_PAGE_CHARS
    assert split_passages(page)[-1].endswith("pots.")


def test_a_table_at_the_end_of_a_cut_page_keeps_its_whole_rows() -> None:
    rows = "\n".join(f"| Bank {i} | {i} lakh a day |" for i in range(20))
    page = f"# Limits\n\n{'A complete sentence about banks. ' * 310}\n\n{rows}\n| Bank 20 | 20 la"
    assert len(page) >= CUT_PAGE_CHARS
    last = split_passages(page)[-1]
    assert "| Bank 19 | 19 lakh a day |" in last and "Bank 20" not in last


def test_the_page_that_answers_more_questions_ranks_higher() -> None:
    reader = PageReader(
        [PageText(f"# Tomatoes\n\n{FILLER * 3}", ""), PageText(GARDEN, "")],
        "tomatoes", ["When to sow?", "How much water in summer?"],
    )
    assert 0 <= reader.answers(0) < reader.answers(1) <= 1


def test_markdown_front_matter_is_not_text() -> None:
    page = f"---\ntitle: Models\nurl: https://docs.example.com\n---\n\n{FILLER * 2}"
    assert "docs.example.com" not in split_passages(page)[0]


def test_notes_from_the_page_reader_are_not_text() -> None:
    page = (f"URL Source: https://park.example.com\n\nPublished Time: 2024-11-11T02:54:25+00:00"
            f"\n\nMarkdown Content:\n# The park\n\n{FILLER * 2}")
    assert split_passages(page)[0].startswith("The park:")


@pytest.mark.parametrize("hostile", ["[" * 10_000, "![" * 5_000, "[a](" * 2_500, "# " * 5_000,
                                     "| " * 5_000, "---\n" * 2_500, "a" * 10_000],
                         ids=["brackets", "images", "links", "headings", "table", "rules", "word"])
def test_a_hostile_page_is_read_quickly(hostile: str) -> None:
    started = time.perf_counter()
    split_passages(hostile)
    assert time.perf_counter() - started < 1
