"""Unit tests for assistant retrieval and provider adapters; no database or real HTTP."""

import asyncio
import json

import pytest

from app.ai_assistant import providers
from app.ai_assistant.retrieval import Index, chunks, retrieve


REAL_EMBED = providers.embed
REAL_GENERATE = providers.generate
REAL_STREAM_GENERATE = providers.stream_generate


@pytest.fixture
def fake_embedding_provider(monkeypatch):
    calls = []

    def embed(texts, query=False):
        calls.extend(texts)
        return [[1.0] + [0.0] * 767 for _ in texts]

    monkeypatch.setattr(providers, "embed", embed)
    return calls


def test_index_updates_changed_records_removes_deleted_records_and_preserves_cache_on_failure(
    fake_embedding_provider, monkeypatch
):
    cache = Index()
    records = {"world": {"name": "Test"}, "entity:1": {"name": "Old", "summary": "Old lore"}}
    cache.sync("one", records)
    count = len(fake_embedding_provider)

    cache.sync("one", records)
    assert len(fake_embedding_provider) == count

    records["entity:1"]["summary"] = "New lore"
    cache.sync("one", records)
    assert len(fake_embedding_provider) > count

    del records["entity:1"]
    current, _ = cache.sync("one", records)
    assert all(chunk.source == "world" for chunk in current)

    before = dict(cache.worlds)

    def unavailable(*args):
        raise providers.ProviderError("Unavailable")

    monkeypatch.setattr(providers, "embed", unavailable)
    with pytest.raises(providers.ProviderError):
        cache.sync("one", {"world": {"name": "Changed"}})
    assert cache.worlds == before


def test_chunk_header_falls_back_to_bare_source_when_the_name_is_too_long():
    long_name = "N" * 700
    result = chunks({"entity:a": {"name": long_name, "summary": "Short summary"}})

    header_line = result[0].text.split("\n", 1)[0]
    assert "source" in header_line
    assert long_name not in header_line


def test_index_evicts_the_oldest_world_beyond_eight_entries(fake_embedding_provider):
    cache = Index()
    for i in range(9):
        cache.sync(f"lru-world-{i}", {"world": {"name": f"World {i}"}})

    assert len(cache.worlds) == 8
    assert ("lru-world-0", providers.settings.embedding_model) not in cache.worlds
    assert ("lru-world-8", providers.settings.embedding_model) in cache.worlds


def test_retrieve_rejects_when_mandatory_records_exceed_the_budget(fake_embedding_provider, monkeypatch):
    monkeypatch.setattr(providers.settings, "context_chars", 20)
    records = {"world": {"name": "World"}, "entity:a": {"name": "A", "summary": "Some summary text"}}

    with pytest.raises(ValueError, match="too large"):
        retrieve("retrieve-budget", records, "prompt", ["a"])


def test_compact_retrieve_adds_a_relationship_extra_for_unselected_endpoints(fake_embedding_provider):
    from app.ai_assistant.retrieval import compact_retrieve

    records = {
        "world": {"name": "Test world"},
        "entity:a": {"name": "Selected", "summary": "Selected entity summary"},
        "entity:b": {"name": "Beacon Keeper", "summary": "Guards the beacon"},
        "entity:c": {"name": "Beacon Site", "summary": "Where the beacon stands"},
        "relationship:bc": {
            "name": "guards",
            "source_id": "b",
            "target_id": "c",
            "source_name": "Beacon Keeper",
            "target_name": "Beacon Site",
            "description": "Guards the ancient beacon",
        },
    }

    context = compact_retrieve("compact-relationship-extra", records, "Tell me about the beacon", ["a"])

    assert "relationship:bc" in context.supplied


def test_compact_retrieve_caps_extras_at_four(fake_embedding_provider):
    from app.ai_assistant.retrieval import compact_retrieve

    records = {"world": {"name": "Test world"}, "entity:selected": {"name": "Selected", "summary": "Selected entity"}}
    for letter in "bcdefg":  # six unselected candidates competing for four slots
        records[f"entity:{letter}"] = {"name": f"Beacon {letter}", "summary": f"Beacon site {letter}"}

    context = compact_retrieve("compact-cap-extras", records, "Tell me about the beacon", ["selected"])

    extra_keys = [key for key in context.supplied if key not in {"world", "entity:selected"}]
    assert len(extra_keys) == 4


def test_compact_retrieve_stops_adding_extras_once_the_budget_is_full(fake_embedding_provider, monkeypatch):
    from app.ai_assistant.retrieval import compact_retrieve

    records = {
        "world": {"name": "Test world"},
        "entity:selected": {"name": "Selected", "summary": "Selected entity"},
        "entity:b": {"name": "Beacon B", "summary": "Beacon site details " * 20},
        "entity:c": {"name": "Beacon C", "summary": "Beacon site details " * 20},
    }
    monkeypatch.setattr(providers.settings, "context_chars", 400)

    context = compact_retrieve("compact-budget-cap", records, "Tell me about the beacon", ["selected"])

    extra_keys = [key for key in context.supplied if key not in {"world", "entity:selected"}]
    assert len(extra_keys) < 2


def test_unicode_chunks_are_bounded_and_graph_sources_are_retrieved(fake_embedding_provider):
    result = chunks({"entity:1": {"name": "北方守卫", "summary": "设定。" * 3000}})
    assert len(result) > 1
    assert all(len(chunk.text.encode()) < 1900 for chunk in result)
    records = {
        "world": {"name": "No magic"},
        "entity:a": {"name": "Guard"},
        "entity:b": {"name": "Guild"},
        "relationship:r": {
            "name": "member of",
            "source_id": "a",
            "target_id": "b",
        },
    }
    assert set(retrieve("graph", records, "Guard", ["a"])) == set(records)


def test_real_provider_adapters_use_explicit_local_and_cloud_paths(monkeypatch):
    requests = []

    def response(url, payload, headers=None, *, timeout_seconds=90):
        requests.append((url, payload, headers))
        if url.endswith("/api/embed"):
            assert timeout_seconds == 90
            return {"embeddings": [[2.0] + [0.0] * 767]}
        if url.endswith("/api/chat"):
            assert timeout_seconds == providers.settings.generation_timeout_seconds
            return {"message": {"content": "Local lore"}}
        return {"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": "Cloud lore"}]}}]}

    monkeypatch.setattr(providers, "post_json", response)
    assert REAL_EMBED(["Guard"], query=True)[0][0] == 1
    assert requests[0][1]["truncate"] is False
    assert requests[0][1]["input"][0].startswith("task: search result | query:")
    monkeypatch.setattr(providers.settings, "provider", "ollama")
    assert REAL_GENERATE("{}", "request") == "Local lore"
    monkeypatch.setattr(providers.settings, "provider", "gemini")
    monkeypatch.setattr(providers.settings, "gemini_api_key", "test-key")
    assert REAL_GENERATE("{}", "request") == "Cloud lore"
    assert requests[-1][2] == {"x-goog-api-key": "test-key"}


def test_embedding_provider_normalizes_each_valid_vector(monkeypatch):
    vector = [3.0, 4.0, *([0.0] * 766)]
    monkeypatch.setattr(providers, "post_json", lambda *args, **kwargs: {"embeddings": [vector]})

    normalized = providers.embed(["Guard"])[0]

    assert normalized[:2] == pytest.approx([0.6, 0.8])
    assert sum(value * value for value in normalized) == pytest.approx(1.0)


@pytest.mark.parametrize(
    ("embeddings", "message"),
    [
        ([], "invalid batch"),
        ([[1.0] * 767], "finite 768-dimensional"),
        ([[float("nan"), *([0.0] * 767)]], "finite 768-dimensional"),
        ([[0.0] * 768], "empty vector"),
    ],
)
def test_embedding_provider_rejects_invalid_batches_and_vectors(monkeypatch, embeddings, message):
    monkeypatch.setattr(
        providers,
        "post_json",
        lambda *args, **kwargs: {"embeddings": embeddings},
    )

    with pytest.raises(providers.ProviderError, match=message):
        providers.embed(["Guard"])


@pytest.mark.parametrize(
    ("failure", "expected"),
    [
        ("timeout", "timed out"),
        ("connection", "Cannot connect"),
        (404, "not found"),
        (429, "quota reached"),
        (500, "HTTP 500"),
        ("json", "invalid or interrupted"),
    ],
)
def test_provider_errors_distinguish_local_failures_from_quota(monkeypatch, failure, expected):
    import requests

    def fail(*args, **kwargs):
        assert kwargs["timeout"] == (5, 180)
        if failure == "timeout":
            raise requests.ReadTimeout("private diagnostic")
        if failure == "connection":
            raise requests.ConnectionError("private diagnostic")
        if failure == "json":
            raise ValueError("private diagnostic")
        response = requests.Response()
        response.status_code = failure
        raise requests.HTTPError("private diagnostic", response=response)

    monkeypatch.setattr(providers.requests, "post", fail)
    with pytest.raises(providers.ProviderError) as error:
        providers.post_json("http://localhost/api/chat", {}, timeout_seconds=180)
    assert expected in str(error.value)
    assert "private diagnostic" not in str(error.value)
    assert ("quota" in str(error.value)) == (failure == 429)


def test_compact_context_keeps_facts_direction_and_full_freshness_snapshot(
    fake_embedding_provider, monkeypatch
):
    from app.ai_assistant.retrieval import compact_retrieve

    records = {
        "world": {"name": "Cold world", "description": "No magic."},
        "entity:a": {
            "name": "Mira",
            "type": "Character",
            "summary": "Mira guards the gate.",
            "attributes": {"role": "guard"},
            "body": "Winter gate patrol. " * 800,
            "version": 7,
            "schema": {"private": "metadata"},
        },
        "entity:b": {"name": "Watch", "summary": "A city organisation."},
        "relationship:r": {
            "name": "member of",
            "source_id": "a",
            "target_id": "b",
            "source_name": "Mira",
            "target_name": "Watch",
            "version": 2,
        },
    }
    context = compact_retrieve("compact", records, "winter gate", ["a"])
    assert context.origins["world"] == "world"
    assert context.origins["entity:a"] == "selected"
    assert context.origins["relationship:r"] == "selected_relationship"
    assert context.supplied["entity:a"]["summary"] == records["entity:a"]["summary"]
    assert context.supplied["entity:a"]["attributes"] == {"role": "guard"}
    assert context.supplied["relationship:r"]["source_name"] == "Mira"
    assert context.supplied["relationship:r"]["target_name"] == "Watch"
    assert "source_id" not in context.supplied["relationship:r"]
    assert "body" not in context.supplied["entity:a"]
    assert len(context.supplied["entity:a"].get("excerpts", [])) <= 2
    assert context.records["entity:a"] == records["entity:a"]
    encoded = json.dumps(list(context.supplied.values()), ensure_ascii=False, separators=(",", ":"))
    assert len(encoded.encode()) <= providers.settings.context_chars
    assert "schema" not in encoded and "version" not in encoded
    monkeypatch.setattr(providers.settings, "context_chars", 20)
    with pytest.raises(ValueError, match="required facts were not truncated"):
        compact_retrieve("compact", records, "winter", ["a"])


@pytest.mark.parametrize("ending", ["stop", "length", "eof", "malformed", "error"])
def test_real_stream_adapter_requires_complete_output_and_closes_http(monkeypatch, ending):
    import httpx

    closed, sent = [], []

    class Body(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield (
                json.dumps(
                    {
                        "message": {"content": "Snow falls.", "thinking": "Never show this"},
                        "done": False,
                    }
                )
                + "\n"
            ).encode()
            if ending in ("stop", "length"):
                yield (json.dumps({"done": True, "done_reason": ending}) + "\n").encode()
            elif ending == "malformed":
                yield b"not json\n"
            elif ending == "error":
                yield b'{"error":"private details"}\n'

        async def aclose(self):
            closed.append(True)

    def respond(request):
        sent.append(json.loads(request.content))
        return httpx.Response(200, stream=Body())

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        providers.httpx,
        "AsyncClient",
        lambda **kwargs: real_client(transport=httpx.MockTransport(respond), **kwargs),
    )
    monkeypatch.setattr(providers.settings, "provider", "ollama")

    async def consume():
        return "".join(
            [part async for part in REAL_STREAM_GENERATE("World: no magic", "Write a winter festival")]
        )

    if ending == "stop":
        assert asyncio.run(consume()) == "Snow falls."
    else:
        with pytest.raises(providers.ProviderError):
            asyncio.run(consume())
    assert closed == [True]
    assert sent[0]["stream"] is True and sent[0]["think"] is False
    assert sent[0]["options"]["num_predict"] == providers.settings.output_tokens


def test_post_json_returns_the_parsed_body_on_success(monkeypatch):
    """Every other post_json test mocks a failure; this covers the plain
    success path the failure tests never reach."""
    import requests

    def succeed(url, json=None, headers=None, timeout=None):
        response = requests.Response()
        response.status_code = 200
        response._content = b'{"ok": true}'
        return response

    monkeypatch.setattr(providers.requests, "post", succeed)

    assert providers.post_json("http://localhost/api/chat", {}) == {"ok": True}


def test_generate_surfaces_the_output_limit_on_ollama(monkeypatch):
    monkeypatch.setattr(providers.settings, "provider", "ollama")
    monkeypatch.setattr(
        providers, "post_json", lambda *a, **k: {"done_reason": "length", "message": {"content": "partial"}}
    )

    with pytest.raises(providers.ProviderError, match="output limit"):
        providers.generate("{}", "request")


def test_generate_rejects_an_unconfigured_provider(monkeypatch):
    monkeypatch.setattr(providers.settings, "provider", "none")
    monkeypatch.setattr(providers.settings, "gemini_api_key", None)

    with pytest.raises(providers.ProviderError, match="Configure AI_PROVIDER"):
        providers.generate("{}", "request")


@pytest.mark.parametrize(
    ("provider", "response"),
    [
        ("ollama", {"message": {"content": "   "}}),
        ("gemini", {"candidates": []}),
    ],
)
def test_generate_rejects_an_empty_draft(monkeypatch, provider, response):
    monkeypatch.setattr(providers.settings, "provider", provider)
    monkeypatch.setattr(providers.settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(providers, "post_json", lambda *a, **k: response)

    with pytest.raises(providers.ProviderError, match="no usable draft"):
        providers.generate("{}", "request")


def _mock_async_client(monkeypatch, respond):
    import httpx

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        providers.httpx,
        "AsyncClient",
        lambda **kwargs: real_client(transport=httpx.MockTransport(respond), **kwargs),
    )


def test_stream_generate_gemini_yields_the_completed_text(monkeypatch):
    import httpx

    def respond(request):
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "finishReason": "STOP",
                        "content": {
                            "parts": [
                                {"text": "hidden", "thought": True},
                                {"text": "Snowfall over the capital."},
                            ]
                        },
                    }
                ]
            },
        )

    _mock_async_client(monkeypatch, respond)
    monkeypatch.setattr(providers.settings, "provider", "gemini")
    monkeypatch.setattr(providers.settings, "gemini_api_key", "test-key")

    async def consume():
        return "".join([part async for part in REAL_STREAM_GENERATE("{}", "request")])

    assert asyncio.run(consume()) == "Snowfall over the capital."


@pytest.mark.parametrize(
    ("candidates", "match"),
    [
        ([], "did not finish"),
        ([{"finishReason": "MAX_TOKENS", "content": {"parts": [{"text": "x"}]}}], "did not finish"),
        ([{"finishReason": "STOP", "content": {"parts": [{"text": "   "}]}}], "no usable draft"),
    ],
)
def test_stream_generate_gemini_rejects_incomplete_or_empty_drafts(monkeypatch, candidates, match):
    import httpx

    def respond(request):
        return httpx.Response(200, json={"candidates": candidates})

    _mock_async_client(monkeypatch, respond)
    monkeypatch.setattr(providers.settings, "provider", "gemini")
    monkeypatch.setattr(providers.settings, "gemini_api_key", "test-key")

    async def consume():
        return "".join([part async for part in REAL_STREAM_GENERATE("{}", "request")])

    with pytest.raises(providers.ProviderError, match=match):
        asyncio.run(consume())


def test_stream_generate_rejects_an_unconfigured_provider(monkeypatch):
    monkeypatch.setattr(providers.settings, "provider", "none")
    monkeypatch.setattr(providers.settings, "gemini_api_key", None)

    async def consume():
        return "".join([part async for part in REAL_STREAM_GENERATE("{}", "request")])

    with pytest.raises(providers.ProviderError, match="Configure AI_PROVIDER"):
        asyncio.run(consume())


def test_stream_generate_ollama_skips_blank_lines_and_ignores_extra_deltas_after_done(monkeypatch):
    """Exercises the blank-line continue and confirms the loop still ends
    cleanly once a real delta and a done marker arrive."""
    import httpx

    class Body(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield b"\n"
            yield b"   \n"
            yield (json.dumps({"message": {"content": "Snow falls."}, "done": False}) + "\n").encode()
            yield (json.dumps({"done": True, "done_reason": "stop"}) + "\n").encode()

        async def aclose(self):
            pass

    def respond(request):
        return httpx.Response(200, stream=Body())

    _mock_async_client(monkeypatch, respond)
    monkeypatch.setattr(providers.settings, "provider", "ollama")

    async def consume():
        return "".join([part async for part in REAL_STREAM_GENERATE("{}", "request")])

    assert asyncio.run(consume()) == "Snow falls."


def test_stream_generate_ollama_rejects_a_non_string_delta(monkeypatch):
    import httpx

    class Body(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield (json.dumps({"message": {"content": ["not", "a", "string"]}, "done": False}) + "\n").encode()

        async def aclose(self):
            pass

    def respond(request):
        return httpx.Response(200, stream=Body())

    _mock_async_client(monkeypatch, respond)
    monkeypatch.setattr(providers.settings, "provider", "ollama")

    async def consume():
        return "".join([part async for part in REAL_STREAM_GENERATE("{}", "request")])

    with pytest.raises(providers.ProviderError, match="stream was interrupted"):
        asyncio.run(consume())


def test_stream_generate_ollama_rejects_a_draft_past_the_length_cap(monkeypatch):
    import httpx

    class Body(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield (json.dumps({"message": {"content": "x" * 20001}, "done": False}) + "\n").encode()

        async def aclose(self):
            pass

    def respond(request):
        return httpx.Response(200, stream=Body())

    _mock_async_client(monkeypatch, respond)
    monkeypatch.setattr(providers.settings, "provider", "ollama")

    async def consume():
        return "".join([part async for part in REAL_STREAM_GENERATE("{}", "request")])

    with pytest.raises(providers.ProviderError, match="exceeded the supported length"):
        asyncio.run(consume())


def test_stream_generate_wraps_a_connection_timeout(monkeypatch):
    import httpx

    def respond(request):
        raise httpx.TimeoutException("private diagnostic")

    _mock_async_client(monkeypatch, respond)
    monkeypatch.setattr(providers.settings, "provider", "ollama")

    async def consume():
        return "".join([part async for part in REAL_STREAM_GENERATE("{}", "request")])

    with pytest.raises(providers.ProviderError, match="timed out"):
        asyncio.run(consume())


def test_messages_rejects_a_request_that_leaves_no_room_for_the_reply(monkeypatch):
    monkeypatch.setattr(providers.settings, "output_tokens", 100)

    with pytest.raises(providers.ProviderError, match="too long"):
        providers.messages("x" * 9000, "request")


def test_messages_prioritize_selected_context_and_respect_explicit_word_limits():
    instruction = providers.messages("context", "Write exactly 50 words")[0]["content"]

    assert "Prioritize user-selected references over automatically retrieved context" in instruction
    assert "If the user explicitly requests a word limit, follow that limit" in instruction
    assert "Otherwise, return about 100-150 English words or a comparable length" in instruction
    assert "Integrate requested changes naturally into the draft prose without proposal labels or brackets" in instruction
    assert "Mark requested changes as proposals" not in instruction


@pytest.mark.parametrize(
    ("status", "match"),
    [
        (404, "ollama pull"),
        (429, "quota reached"),
        (500, "HTTP 500"),
    ],
)
def test_stream_generate_ollama_distinguishes_http_error_statuses(monkeypatch, status, match):
    import httpx

    def respond(request):
        return httpx.Response(status, json={"error": "boom"})

    _mock_async_client(monkeypatch, respond)
    monkeypatch.setattr(providers.settings, "provider", "ollama")

    async def consume():
        return "".join([part async for part in REAL_STREAM_GENERATE("{}", "request")])

    with pytest.raises(providers.ProviderError, match=match):
        asyncio.run(consume())
