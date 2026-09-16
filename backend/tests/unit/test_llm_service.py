"""Unit tests for the legacy LLM provider boundary; no network is used."""

import pytest


class FakeResponse:
    def __init__(self, payload, error=None):
        self._payload = payload
        self._error = error

    def raise_for_status(self):
        if self._error:
            raise self._error

    def json(self):
        return self._payload


@pytest.fixture
def captured_openai_call(monkeypatch):
    import app.services.llm_service as llm_module

    calls = []

    def fake_post(url, headers=None, json=None, timeout=None):
        calls.append({"url": url, "headers": headers, "json": json, "timeout": timeout})
        return FakeResponse({"choices": [{"message": {"content": "Mocked completion."}}]})

    monkeypatch.setattr(llm_module.requests, "post", fake_post)
    return calls


def make_service(api_key="sk-test", model="gpt-4o-mini", temperature=0.4):
    from app.services.llm_service import LLMService

    service = LLMService()
    service.api_key = api_key
    service.model = model
    service.temperature = temperature
    return service


def test_service_returns_placeholder_without_a_key(captured_openai_call):
    service = make_service(api_key=None)
    text = service.generate_world_content("some context", "my prompt")

    assert "OPENAI_API_KEY" in text
    assert "my prompt" in text
    assert captured_openai_call == [], "no HTTP call may be made without a key"


def test_service_returns_the_model_completion(captured_openai_call):
    service = make_service()
    assert service.generate_world_content("ctx", "prompt") == "Mocked completion."


def test_service_sends_the_expected_request(captured_openai_call):
    service = make_service(model="gpt-4o", temperature=0.9)
    service.generate_world_content("WORLD CONTEXT", "USER PROMPT")

    call = captured_openai_call[0]
    assert call["url"] == "https://api.openai.com/v1/chat/completions"
    assert call["headers"]["Authorization"] == "Bearer sk-test"
    assert call["timeout"] == 60
    assert call["json"]["model"] == "gpt-4o"
    assert call["json"]["temperature"] == 0.9

    system, user = call["json"]["messages"]
    assert system["role"] == "system"
    assert user["role"] == "user"
    assert "WORLD CONTEXT" in user["content"]
    assert "USER PROMPT" in user["content"]


def test_service_propagates_http_errors(monkeypatch):
    import app.services.llm_service as llm_module

    def failing_post(*args, **kwargs):
        return FakeResponse({}, error=RuntimeError("429 Too Many Requests"))

    monkeypatch.setattr(llm_module.requests, "post", failing_post)

    with pytest.raises(RuntimeError, match="429"):
        make_service().generate_world_content("ctx", "prompt")
