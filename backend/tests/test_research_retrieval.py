"""Dynamic search transport, budgets, safe source URLs and freshness failure states."""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import AsyncIterator, Callable
from datetime import UTC, datetime
from typing import Any

import httpx
import pytest
from pydantic import ValidationError

from app.ai import research, research_memory
from app.ai.research_plan import ResearchPlan
from app.ai.schemas import GeneratedArticle, ResearchSource
from app.core.config import Settings

EXCERPT = (
    "The report describes the post and its context, identifies the author and provides "
    "a dated account of the statements with links to supporting source material."
)


@pytest.fixture(autouse=True)
def _query_clock(monkeypatch: pytest.MonkeyPatch) -> None:
    class QueryClock(datetime):
        @classmethod
        def now(cls, tz=None):
            return cls(2026, 10, 13, 8, 30, tzinfo=UTC)

    monkeypatch.setattr(research, "datetime", QueryClock)


def _result(**updates: object) -> dict[str, object]:
    return {
        "url": "https://news.example.com/article", "title": "A dated report",
        "content": EXCERPT, "score": 0.9, "published_date": "Tue, 13 Oct 2026 04:00:00 GMT",
        **updates,
    }


def _response(results: list[object], status: int = 200) -> httpx.Response:
    return httpx.Response(
        status, headers={"content-type": "application/json"},
        stream=httpx.ByteStream(json.dumps({"results": results}).encode()),
    )


def _client(monkeypatch: pytest.MonkeyPatch, handler: Callable) -> list[dict[str, Any]]:
    options = []
    real = httpx.AsyncClient

    def client(**kwargs: Any) -> httpx.AsyncClient:
        options.append(kwargs.copy())
        return real(**kwargs, transport=httpx.MockTransport(handler))

    monkeypatch.setattr(research.httpx, "AsyncClient", client)
    monkeypatch.setattr(research.settings, "tavily_api_key", "fixture-key")
    return options


@pytest.mark.parametrize("query", [
    "Elon Musk latest tweet", "latest gardening methods", "आज की खबर", "current Claude models",
])
def test_actual_query_uses_only_fixed_basic_search_endpoint(
    monkeypatch: pytest.MonkeyPatch, query: str,
) -> None:
    requests = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return _response([_result()])

    options = _client(monkeypatch, handler)
    found = research.retrieve_sources(query)
    assert len(requests) == 1
    assert requests[0].method == "POST"
    assert str(requests[0].url) == research.TAVILY_SEARCH_URL
    payload = json.loads(requests[0].content)
    assert payload["query"] == query
    assert payload["search_depth"] == "basic" and payload["auto_parameters"] is False
    # Whole pages, and more of them, cost the same one credit.
    assert payload["max_results"] == 15 and payload["include_raw_content"] == "markdown"
    assert payload["include_answer"] is False
    assert "country" not in payload and "include_domains" not in payload
    assert found.summary.status == "sources_retrieved"
    assert found.summary.sources[0].published_at == "2026-10-13T04:00:00+00:00"
    assert found.summary.retrieved_at != found.summary.sources[0].published_at
    assert "not a publication date" in found.context and "provider estimates" in found.context
    assert options[0]["trust_env"] is False and options[0]["follow_redirects"] is False


def test_missing_key_does_not_request_or_leak_configuration(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    options = _client(monkeypatch, lambda _: pytest.fail("Unexpected network request"))
    monkeypatch.setattr(research.settings, "tavily_api_key", " ")
    found = research.retrieve_sources("latest news")
    assert found.failure == "not_configured" and options == []


@pytest.mark.parametrize("url", [
    "http://example.com", "https://localhost/private", "https://foo.local/private",
    "https://127.0.0.1/", "https://10.0.0.1/", "https://[::1]/", "https://2130706433/",
    "https://user:secret@example.com/", "https://example.com:8000/", "https://example.com:bad/",
    "javascript:alert(1)", "https://example.com/\nprivate", "https://example.com\\@localhost/",
])
def test_unsafe_sources_are_not_exposed_or_fetched(
    monkeypatch: pytest.MonkeyPatch, url: str,
) -> None:
    requests = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(str(request.url))
        return _response([_result(url=url)])

    _client(monkeypatch, handler)
    assert research.retrieve_sources("any topic").failure == "no_evidence"
    assert requests == [research.TAVILY_SEARCH_URL]
    with pytest.raises(ValidationError):
        ResearchSource(id="S1", title="Unsafe", url=url)


def test_duplicate_low_score_short_invalid_results_are_filtered(monkeypatch: pytest.MonkeyPatch):
    _client(monkeypatch, lambda _: _response([
        _result(score=0.01), _result(content="Too short"), _result(), _result(),
        _result(url="https://other.example.com/report", title="Another report",
                published_date="not a date"),
    ]))
    found = research.retrieve_sources("any topic")
    assert [s.id for s in found.summary.sources] == ["S1", "S2"]
    assert found.summary.sources[1].published_at is None


def test_context_and_result_counts_are_bounded(monkeypatch: pytest.MonkeyPatch) -> None:
    _client(monkeypatch, lambda _: _response([
        _result(url=f"https://news.example.com/{index}", content=EXCERPT * 40)
        for index in range(10)
    ]))
    found = research.retrieve_sources("any topic")
    assert len(found.summary.sources) <= 5
    assert len(found.context) <= research.settings.research_max_context_chars
    records = [json.loads(line) for line in found.context.splitlines()[1:]]
    assert [r["id"] for r in records] == [s.id for s in found.summary.sources]
    assert all(len(r["excerpt"]) <= research.settings.research_max_excerpt_chars for r in records)


@pytest.mark.parametrize("status", [301, 401, 429, 432, 500])
def test_provider_errors_do_not_retry_or_expose_body(monkeypatch: pytest.MonkeyPatch, status: int):
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return _response([_result(title="fixture-key")], status)

    _client(monkeypatch, handler)
    found = research.retrieve_sources("latest news")
    assert found.failure == "unavailable" and len(calls) == 1
    assert "fixture-key" not in found.context


def test_oversized_response_fails_closed(monkeypatch: pytest.MonkeyPatch) -> None:
    _client(monkeypatch, lambda _: _response([_result(content="x" * 20_000)]))
    monkeypatch.setattr(research.settings, "research_max_response_bytes", 16_384)
    assert research.retrieve_sources("latest news").failure == "unavailable"


def test_outer_deadline_closes_slow_stream(monkeypatch: pytest.MonkeyPatch) -> None:
    class SlowStream(httpx.AsyncByteStream):
        closed = False

        async def __aiter__(self) -> AsyncIterator[bytes]:
            await asyncio.sleep(0.1)
            yield b'{"results": []}'

        async def aclose(self) -> None:
            self.closed = True

    stream = SlowStream()
    _client(monkeypatch, lambda _: httpx.Response(
        200, headers={"content-type": "application/json"}, stream=stream,
    ))
    monkeypatch.setattr(research.settings, "research_timeout_seconds", 0.01)
    assert research.retrieve_sources("latest news").failure == "unavailable"
    assert stream.closed


def test_research_uses_remaining_shared_operation_budget(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.ai.budget import within_operation_budget

    class EndlessStream(httpx.AsyncByteStream):
        """Never finishes on its own: only a deadline ends the read."""

        started = False
        closed = False

        async def __aiter__(self) -> AsyncIterator[bytes]:
            self.started = True
            await asyncio.Event().wait()
            yield b""

        async def aclose(self) -> None:
            self.closed = True

    stream = EndlessStream()
    _client(monkeypatch, lambda _: httpx.Response(
        200, headers={"content-type": "application/json"}, stream=stream,
    ))
    monkeypatch.setattr(research.settings, "research_timeout_seconds", 30)
    # Far above event-loop start-up and Windows' ~16 ms monotonic tick. A 10 ms
    # budget sometimes ran out before the request was sent, so nothing was opened.
    monkeypatch.setattr(research.settings, "ai_operation_timeout_seconds", 1)

    start = time.monotonic()
    result = within_operation_budget(research.retrieve_sources)("latest news")
    elapsed = time.monotonic() - start

    assert result.failure == "unavailable"
    assert stream.started  # The deadline arrived mid-read, not before the request.
    assert stream.closed
    # The 1-second shared budget ended it, not the 30-second research timeout.
    assert elapsed < 10


def test_untrusted_source_title_cannot_inject_markdown_links() -> None:
    article = GeneratedArticle(
        title="A report", introduction="A useful introduction.",
        sections=[{"heading": "Context", "paragraphs": ["Supporting context."]}],
        conclusion="Read the sources.",
        research={"status": "sources_retrieved", "sources": [{
            "id": "S1", "title": "] (javascript:alert(1)) [malicious",
            "url": "https://news.example.com/post_(context)",
        }]},
    )
    markdown = article.to_markdown()
    assert "\\] \\(javascript:alert\\(1\\)\\) \\[malicious" in markdown
    assert "https://news.example.com/post_%28context%29" in markdown


@pytest.mark.parametrize("query,start,end", [
    ("Elon Musk latest tweet", "2026-09-13", "2026-10-14"),
    ("current gardening methods", "2026-09-13", "2026-10-14"),
    ("Recent earthquakes", "2026-09-13", "2026-10-14"),
    ("Today's reports", "2026-10-12", "2026-10-14"),
    ("आज की खबर", "2026-10-12", "2026-10-14"),
    ("Space discoveries this year", "2025-12-31", "2026-10-14"),
])
def test_relative_time_payload_and_context_preserve_actual_query(
    monkeypatch: pytest.MonkeyPatch, query: str, start: str, end: str,
) -> None:
    payloads = []

    def handler(request: httpx.Request) -> httpx.Response:
        payloads.append(json.loads(request.content))
        return _response([_result()])

    _client(monkeypatch, handler)
    found = research.retrieve_sources(query)
    assert len(payloads) == 1 and payloads[0]["query"] == query
    assert payloads[0]["start_date"] == start and payloads[0]["end_date"] == end
    assert payloads[0]["filter_by_published_date"] is True
    assert payloads[0]["search_depth"] == "basic" and payloads[0]["auto_parameters"] is False
    assert "Query UTC date: 2026-10-13" in found.context
    assert "Requested publication/update window:" in found.context
    assert "The retrieval timestamp is not a publication date" in found.context
    assert found.summary.retrieved_at == "2026-10-13T08:30:00+00:00"


@pytest.mark.parametrize("query", [
    "Latest tweets from 2024", "Current technology in 1995", "Recent discoveries of 2020",
    "Latest posts on 2026-01-01", "Forecasts for 2030", "Urban gardening basics",
    "New York history",
])
def test_historical_dates_and_general_queries_are_not_limited_to_today(
    monkeypatch: pytest.MonkeyPatch, query: str,
) -> None:
    payloads = []

    def handler(request: httpx.Request) -> httpx.Response:
        payloads.append(json.loads(request.content))
        return _response([_result(published_date="2024-05-01")])

    _client(monkeypatch, handler)
    found = research.retrieve_sources(query)
    assert len(payloads) == 1 and payloads[0]["query"] == query
    assert "start_date" not in payloads[0] and "end_date" not in payloads[0]
    assert "filter_by_published_date" not in payloads[0]
    assert found.summary.sources[0].published_at == "2024-05-01"


def test_configured_window_filters_stale_future_and_undated_sources_locally(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    payloads = []

    def handler(request: httpx.Request) -> httpx.Response:
        payloads.append(json.loads(request.content))
        return _response([
            _result(url="https://news.example.com/stale", published_date="2026-09-29"),
            _result(url="https://news.example.com/future", published_date="2026-10-14"),
            _result(url="https://news.example.com/undated", published_date=None),
            _result(url="https://news.example.com/boundary", title="The oldest allowed",
                    published_date="2026-09-30"),
            _result(url="https://news.example.com/today", title="From today",
                    published_date="2026-10-13"),
        ])

    _client(monkeypatch, handler)
    monkeypatch.setattr(research.settings, "research_recent_days", 14)
    found = research.retrieve_sources("latest posts")
    assert payloads[0]["start_date"] == "2026-09-29"
    assert [s.url for s in found.summary.sources] == [
        "https://news.example.com/boundary", "https://news.example.com/today",
    ]
    assert "2026-09-30 through 2026-10-13" in found.context
    assert "stale" not in found.context and "future" not in found.context


@pytest.mark.parametrize("reported_date", [None, "bad date", "2026-09-13", "2026-10-14"])
def test_relative_query_without_date_evidence_fails_closed(
    monkeypatch: pytest.MonkeyPatch, reported_date: str | None,
) -> None:
    _client(monkeypatch, lambda _: _response([_result(published_date=reported_date)]))
    found = research.retrieve_sources("latest tweet")
    assert found.failure == "no_evidence" and found.summary.sources == []
    assert "2026-09-14 through 2026-10-13 (UTC)" in (found.failure_message or "")
    assert "Undated sources were excluded" in (found.failure_message or "")


@pytest.mark.parametrize("days", [0, 91])
def test_recent_window_setting_is_bounded(days: int) -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, research_recent_days=days)


def _plan(mode="reference", supplemental_query="Publisher current overview", **updates):
    return ResearchPlan(
        mode=mode, supplemental_query=supplemental_query,
        requires_current_sources=True, primary_sources_only=True,
        clarification_question="", **updates,
    )


def test_reference_discovery_keeps_undated_and_older_docs_without_claiming_authority(monkeypatch):
    payloads = []

    def handler(request):
        payload = json.loads(request.content)
        payloads.append(payload)
        if payload["query"] == "Publisher current overview":
            return _response([_result(
                url="https://publisher.example.com/overview", title="The overview",
                published_date=None,
            )])
        return _response([_result(published_date="2024-06-01")])

    _client(monkeypatch, handler)
    found = research.retrieve_sources("Current service capabilities", plan=_plan())
    assert len(payloads) == 2
    assert {p["query"] for p in payloads} == {
        "Current service capabilities", "Publisher current overview",
    }
    assert all("start_date" not in p and "include_domains" not in p for p in payloads)
    assert [p["search_depth"] for p in payloads] == ["basic", "basic"]
    # Both are kept; for a current topic the two-year-old page comes last.
    assert [s.published_at for s in found.summary.sources] == [None, "2024-06-01"]
    assert "official/first-party evidence only" in found.context
    assert "does not verify currentness or primary authorship" in found.context


def test_reporting_never_relaxes_date_requirements_in_complementary_search(monkeypatch):
    payloads = []

    def handler(request):
        payloads.append(json.loads(request.content))
        return _response([_result(published_date=None), _result(published_date="2026-10-12")])

    _client(monkeypatch, handler)
    found = research.retrieve_sources("Today's announcement", plan=_plan("reporting"))
    assert len(payloads) == 2
    assert all(p["filter_by_published_date"] is True for p in payloads)
    assert found.failure == "no_evidence"


def test_complementary_discovery_is_bounded_deduplicated_and_survives_one_failed_lane(monkeypatch):
    calls = []

    def handler(request):
        query = json.loads(request.content)["query"]
        calls.append(query)
        return _response([_result()], 500) if query == "Current topic" else _response([
            _result(), _result(), *[
                _result(url=f"https://publisher.example.com/{i}", title=f"Overview, part {i}")
                for i in range(7)
            ],
        ])

    _client(monkeypatch, handler)
    found = research.retrieve_sources("Current topic", plan=_plan())
    assert len(calls) == 2
    assert len(found.summary.sources) == 6  # Eight different pages; six become sources.
    assert "Coverage is partial" in found.context
    assert len({s.url for s in found.summary.sources}) == len(found.summary.sources)


def test_future_docs_are_excluded_even_without_a_reporting_window(monkeypatch):
    _client(monkeypatch, lambda _: _response([_result(published_date="2026-10-14")]))
    assert research.retrieve_sources("Current docs", plan=_plan()).failure == "no_evidence"


# --- which pages become sources --------------------------------------------------------


def _general(**updates):
    return ResearchPlan(**{
        "mode": "general", "supplemental_query": "", "requires_current_sources": False,
        "primary_sources_only": False, "clarification_question": "", **updates,
    })


def _page(url: str, about: str, **updates: object) -> dict[str, object]:
    """A page of its own: the title, extract and text all say what it is about."""
    text = f"{about}. It explains the subject in enough words to be of use to somebody reading it."
    return _result(url=url, title=f"{about} ({url})", content=text,
                   raw_content=f"# {about}\n\n{text}\n", **updates)


def _found(monkeypatch: pytest.MonkeyPatch, plan: ResearchPlan | None,
           *answers: list[object], query: str = "Growing tomatoes") -> list[str]:
    """Run the searches with one prepared answer each; return the chosen URLs."""
    left = list(answers)
    _client(monkeypatch, lambda _: _response(left.pop(0) if left else []))
    return [source.url for source in research.retrieve_sources(query, plan=plan).summary.sources]


def test_official_sites_get_a_search_of_their_own(monkeypatch):
    payloads = []

    def handler(request):
        payloads.append(json.loads(request.content))
        return _response([_result()])

    _client(monkeypatch, handler)
    research.retrieve_sources("UPI limits", plan=_general(
        depends_on_place=True, country="India", supplemental_query="UPI daily limit India",
        official_sites=["npci.org.in"], official_query="per transaction limit circular",
    ))
    assert sorted(p["query"] for p in payloads) == [
        "UPI daily limit India", "UPI limits", "UPI limits: per transaction limit circular",
    ]
    limited = [p for p in payloads if "include_domains" in p]
    assert [p["include_domains"] for p in limited] == [["npci.org.in", "gov.in"]]
    assert all(p["country"] == "india" for p in payloads)
    assert all(p["search_depth"] == "basic" for p in payloads)  # Three credits at most.


def test_american_government_sites_are_asked_for_in_a_form_the_service_accepts(monkeypatch):
    sites = []

    def handler(request):
        sites.append(json.loads(request.content).get("include_domains"))
        return _response([_result()])

    _client(monkeypatch, handler)
    research.retrieve_sources("Selling home food", plan=_general(
        depends_on_place=True, country="USA", official_sites=["fda.gov"],
    ))
    assert ["fda.gov", "*.gov"] in sites


def _official_and_blogs(official: int) -> list[object]:
    # The blogs match better and repeat the question; the official pages are drier.
    return [
        *[_page(f"https://blog{i}.com/tomatoes", "How much water? Growing tomatoes in pots")
          for i in range(9)],
        *[_page(f"https://body{i}.gov.in/{part}", f"Water for tomatoes in pots, leaflet {i}{part}",
                score=0.75) for i in range(official) for part in "ab"],
    ]


_WATER = {"reader_questions": ["How much water in pots?", "How are pots for growing chosen?"]}


@pytest.mark.parametrize("available,used", [(1, 1), (2, 2), (9, 4)])
def test_official_sites_keep_a_place_and_readers_pages_too(monkeypatch, available, used):
    urls = _found(monkeypatch, _general(**_WATER), _official_and_blogs(available))
    official = [url for url in urls if ".gov.in" in url]
    assert len(urls) == 6 and min(available, 2) <= len(official) <= used
    assert len({url.split("/")[2] for url in official}) == len(official)  # Different bodies.


def test_an_official_page_about_something_else_gets_no_place(monkeypatch):
    urls = _found(monkeypatch, None, [
        *[_page(f"https://blog{i}.com/tomatoes", "Growing tomatoes in pots") for i in range(6)],
        _page("https://sugar.gov.in/directorate", "Directorate of sugar", score=0.5),
    ])
    assert len(urls) == 6 and not any("gov.in" in url for url in urls)


@pytest.mark.parametrize("mode,most", [("general", 1), ("reference", 3)])
def test_one_site_cannot_fill_the_article_but_documentation_can(monkeypatch, mode, most):
    urls = _found(monkeypatch, _general(mode=mode), [
        *[_page(f"https://www.docs.com/{i}", f"Growing tomatoes, part {i}") for i in range(5)],
        *[_page(f"https://site{i}.co.in/x", "Growing tomatoes", score=0.7) for i in range(6)],
    ])
    assert len(urls) == 6 and sum("docs.com" in url for url in urls) == most


# With only a few local pages, an answer from elsewhere is better than none.
@pytest.mark.parametrize("local_pages,kept", [(4, False), (2, True)])
def test_pages_from_another_country_are_left_out_when_local_ones_suffice(
    monkeypatch, local_pages, kept,
):
    abroad = "https://kent.co.uk/tomatoes"
    urls = _found(monkeypatch, _general(depends_on_place=True, country="india"), [
        _page(abroad, "Growing tomatoes after the last frost"),
        *[_page(f"https://garden{i}.in/tomatoes", "Growing tomatoes in Indian cities", score=0.7)
          for i in range(local_pages)],
    ])
    assert (abroad in urls) is kept and len(urls) == local_pages + kept


@pytest.mark.parametrize("mode,first", [("general", "blog"), ("reporting", "x.com")])
def test_posts_by_anyone_come_last_unless_the_news_is_a_post(monkeypatch, mode, first):
    urls = _found(monkeypatch, _general(mode=mode), [
        _page("https://x.com/someone/status/1", "Growing tomatoes", score=0.9),
        _page("https://blog.example.org/tomatoes", "Growing tomatoes", score=0.8),
    ])
    assert first in urls[0] and len(urls) == 2


def test_copies_of_one_page_count_once(monkeypatch):
    same = "Growing tomatoes at home"
    urls = _found(monkeypatch, None, [
        _page("https://www.garden.com/tomatoes", same),
        _page("https://garden.com/tomatoes/", same),
        _page("https://m.garden.com/amp/tomatoes", same),
        _page("https://garden.com/tomatoes.md", same),
        _page("https://translate.google.com/translate?u=https://garden.com/tomatoes", same),
        {**_page("https://www.garden.com/tomatoes", same), "url": "https://old-garden.com/t"},
    ])
    assert urls == ["https://www.garden.com/tomatoes"]


@pytest.mark.parametrize("title,shown", [
    ("https://pib.gov.in/x?PRID=1", "UPI limits for hospitals: The daily limit is now five lakh"),
    ("<u>CIRCULAR</u>", "UPI limits for hospitals: The daily limit is now five lakh"),
    ("--- title: Models overview url: https://docs.example.com", "Models overview"),
    ("<b>A dated</b> report", "A dated report"),
    ("モデル概要", "モデル概要"),
])
def test_sources_have_titles_people_can_read(monkeypatch, title, shown):
    body = ("# UPI limits for hospitals\n\nThe daily limit is now five lakh rupees for payments to "
            "verified hospitals and schools, from the date of this circular.\n")
    _client(monkeypatch, lambda _: _response([_result(title=title, raw_content=body)]))
    source = research.retrieve_sources("UPI limits").summary.sources[0]
    assert source.title.startswith(shown)


def test_the_writer_gets_the_useful_part_of_the_whole_page(monkeypatch):
    filler = "This part is about the history of the company and its many awards. " * 10
    sowing = "## Sowing\n\nSow the seeds in October or November, not in May.\n"
    shipping = "Another long part about shipping and returns. " * 14
    _client(monkeypatch, lambda _: _response([_result(
        raw_content=f"# Tomatoes\n\n{filler}\n\n{sowing}\n{shipping}",
    )]))
    found = research.retrieve_sources("tomatoes", plan=_general(
        reader_questions=["When should the seeds be sown?"],
    ))
    assert "October or November" in found.excerpts["S1"]
    assert "October or November" in found.context


# --- trying again ----------------------------------------------------------------------


def _count_searches(monkeypatch, answer):
    calls = []

    def handler(request):
        calls.append(request)
        return answer(len(calls))

    _client(monkeypatch, handler)
    return calls


def test_the_same_topic_soon_after_costs_no_search(monkeypatch):
    calls = _count_searches(monkeypatch, lambda _: _response([_result()]))
    first = research.retrieve_sources("Growing tomatoes")
    assert research.retrieve_sources("growing TOMATOES") == first
    assert len(calls) == 1
    research.retrieve_sources("Growing chillies")
    assert len(calls) == 2


@pytest.mark.parametrize("query,hours", [("Growing tomatoes", 6), ("latest news", 1)])
def test_remembered_research_expires(monkeypatch, query, hours):
    clock = [1000.0]
    monkeypatch.setattr(research_memory.time, "monotonic", lambda: clock[0])
    calls = _count_searches(monkeypatch, lambda _: _response([_result()]))
    research.retrieve_sources(query)
    clock[0] += hours * 3600 - 1
    research.retrieve_sources(query)
    assert len(calls) == 1
    clock[0] += 2
    research.retrieve_sources(query)
    assert len(calls) == 2


@pytest.mark.parametrize("answer", [
    lambda _: _response([], 503), lambda _: _response([]),
    lambda n: _response([_result()] if n % 2 else [], 200 if n % 2 else 503),
])
def test_failed_or_partial_research_is_tried_again(monkeypatch, answer):
    calls = _count_searches(monkeypatch, answer)
    plan = _general(supplemental_query="Tomatoes in pots")
    research.retrieve_sources("Growing tomatoes", plan=plan)
    research.retrieve_sources("Growing tomatoes", plan=plan)
    assert len(calls) == 4


def test_memory_is_bounded() -> None:
    for number in range(research_memory.MAX_ENTRIES + 5):
        research_memory.remember(number, "x", seconds=60)
    assert research_memory.recall(0) is None
    assert research_memory.recall(research_memory.MAX_ENTRIES + 4) == "x"
