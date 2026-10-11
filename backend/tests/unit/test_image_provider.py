import asyncio
import base64
import json
from io import BytesIO

import httpx
import pytest
import requests
from PIL import Image

from app.ai_assistant import image_provider as provider

@pytest.fixture
def png():
    image = Image.new("RGB", (64, 64), "red")
    image.paste("blue", (16, 0, 48, 64))
    output = BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


def openai_response(content):
    return {"data": [{"b64_json": base64.b64encode(content).decode()}]}


def fail_transport(status):
    response = requests.Response()
    response.status_code = status
    cause = requests.HTTPError("private-token-must-not-be-logged", response=response)
    raise provider.ProviderError(f"AI service returned HTTP {status}.") from cause


@pytest.mark.parametrize("status,message", [
    (503, "not retried automatically"), (429, "quota reached"), (403, "OPENAI_API_KEY"),
])
def test_image_transport_errors_identify_stage_without_retrying(monkeypatch, caplog, status, message):
    calls = []
    def post(*args, **kwargs):
        calls.append(1)
        fail_transport(status)
    monkeypatch.setattr(provider, "post_json", post)
    with pytest.raises(provider.ProviderError) as error:
        provider.image_post_json("OpenAI image generation", "test-url", {}, {})
    assert "OpenAI image generation" in str(error.value) and message in str(error.value)
    assert len(calls) == 1
    assert "private-token-must-not-be-logged" not in caplog.text


def test_image_sends_saved_settings_and_user_request_directly_to_openai(monkeypatch, png):
    calls = []
    def call(payload):
        calls.append(payload)
        return openai_response(png)
    monkeypatch.setattr(provider, "openai_run", call)
    context = {"world": {"description": "A city of silver towers without magic at dusk."}}
    request = {"target_name": "Silver City", "aspect_ratio": "16:9", "style": "watercolor", "prompt": "Show the city at dusk"}
    content, mime = provider.generate_image(context, request, provider.prepare_brief(context, request))
    assert mime == "image/jpeg"
    with Image.open(BytesIO(content)) as image:
        assert image.size == (64, 36)
    assert calls[0]["size"] == "1536x864"
    assert calls[0]["n"] == 1
    assert calls[0]["quality"] == "medium"
    assert calls[0]["output_format"] == "jpeg"
    assert calls[0]["output_compression"] == 80
    assert "Silver City" in calls[0]["prompt"]
    assert "without magic" in calls[0]["prompt"]
    assert "watercolor painting" in calls[0]["prompt"]
    assert "16:9" in calls[0]["prompt"]
    assert "saved_settings" in calls[0]["prompt"]
    assert "Show the city at dusk" in calls[0]["prompt"]
    assert len(calls[0]["prompt"]) <= 32000


@pytest.mark.parametrize("data", [{"data": []}, {"data": [{}]},
    {"data": [{"b64_json": "not base64"}]}, {"data": [{"b64_json": None}]},
    openai_response(b"not an image"), openai_response(b"\x89PNG\r\n\x1a\n" + b"\x00" * 32), []])
def test_failed_missing_and_invalid_openai_images_are_rejected(monkeypatch, data):
    monkeypatch.setattr(provider, "openai_run", lambda payload: data)
    request = {"aspect_ratio": "1:1"}
    with pytest.raises(provider.ProviderError):
        provider.generate_image({}, request, provider.prepare_brief({}, request))


@pytest.mark.parametrize("ratio,size", [("1:1", (64, 64)), ("3:4", (48, 64)), ("4:3", (64, 48)), ("16:9", (64, 36))])
def test_generated_preview_has_selected_ratio_and_keeps_center(monkeypatch, png, ratio, size):
    monkeypatch.setattr(provider, "openai_run", lambda payload: openai_response(png))
    request = {"aspect_ratio": ratio}
    content, mime = provider.generate_image({}, request, provider.prepare_brief({}, request))
    assert mime == "image/jpeg"
    with Image.open(BytesIO(content)) as image:
        assert image.size == size
        red, green, blue = image.getpixel((image.width // 2, image.height // 2))
        assert blue > 240 and red < 15 and green < 15


def test_oversized_settings_do_not_spend_image_quota(monkeypatch):
    monkeypatch.setattr(provider, "openai_run", lambda *args: pytest.fail("Oversized inputs must not call API"))
    with pytest.raises(provider.ProviderError, match="32,000"):
        provider.prepare_brief({"world": {"description": "x" * 32000}}, {"aspect_ratio": "1:1"})


def test_openai_uses_image_endpoint_and_separate_key(monkeypatch):
    monkeypatch.setattr(provider.settings, "openai_api_key", "test-openai-key")
    monkeypatch.setattr(provider.settings, "model", "gpt-image-2.5-flare")
    calls = []
    def post(url, payload, headers, **kwargs):
        calls.append((url, payload, headers))
        return {"data": []}
    monkeypatch.setattr(provider, "post_json", post)
    provider.openai_run({"prompt": "A portrait"})
    assert calls[0][0] == "https://api.openai.com/v1/images/generations"
    assert calls[0][1]["model"] == "gpt-image-2.5-flare"
    assert calls[0][2] == {"Authorization": "Bearer test-openai-key"}


@pytest.mark.parametrize("key,model,message", [
    ("", "gpt-image-2.5-flare", "OPENAI_API_KEY"),
    ("   ", "gpt-image-2.5-flare", "OPENAI_API_KEY"),
    ("test-key", "gemini-3.1-flash-image", "AI_IMAGE_MODEL")])
def test_openai_configuration_errors_do_not_fall_back(monkeypatch, key, model, message):
    monkeypatch.setattr(provider.settings, "openai_api_key", key)
    monkeypatch.setattr(provider.settings, "model", model)
    monkeypatch.setattr(provider, "post_json", lambda *args, **kwargs: pytest.fail("Invalid settings must not call API"))
    with pytest.raises(provider.ProviderError, match=message):
        provider.openai_run({"prompt": "A portrait"})


@pytest.fixture
def cloudflare(monkeypatch):
    monkeypatch.setattr(provider.settings, "cloudflare_account_id", "a" * 32)
    monkeypatch.setattr(provider.settings, "cloudflare_api_token", "test-cloudflare-token")


@pytest.mark.parametrize("failure", ["timeout", "quota", "missing", "invalid", "configuration"])
def test_sync_failure_tries_cloudflare_once_with_saved_inputs(monkeypatch, png, cloudflare, failure):
    calls = []
    def openai(payload):
        calls.append("openai")
        if failure == "missing":
            return {"data": []}
        if failure == "invalid":
            return openai_response(b"not an image")
        raise provider.ProviderError(f"OpenAI {failure}")
    def post(url, payload, headers, **kwargs):
        calls.append("cloudflare")
        assert url.endswith("/ai/run/@cf/black-forest-labs/flux-1-schnell")
        assert headers == {"Authorization": "Bearer test-cloudflare-token"}
        assert payload["steps"] == 4 and len(payload["prompt"]) <= 2048
        assert "Silver hair, blind left eye." in payload["prompt"]
        assert request["prompt"] in payload["prompt"]
        assert "watercolor painting" in payload["prompt"]
        assert "3:4" in payload["prompt"]
        return {"success": True, "result": {"image": base64.b64encode(png).decode()}}
    monkeypatch.setattr(provider, "openai_run", openai)
    monkeypatch.setattr(provider, "post_json", post)
    context = {"entity:1": {"body": "Silver hair, blind left eye."}}
    request = {"prompt": "A portrait at dusk", "style": "watercolor", "aspect_ratio": "3:4", "target_key": "entity:1"}
    brief = provider.prepare_brief(context, request)
    original = dict(brief)
    content, mime = provider.generate_image(context, request, brief)
    assert calls == ["openai", "cloudflare"] and mime == "image/jpeg"
    assert brief == original
    assert request["generation_metadata"]["image_provider"] == "cloudflare"
    with Image.open(BytesIO(content)) as image:
        assert image.size == (48, 64)


def test_successful_gpt_does_not_call_configured_fallback(monkeypatch, png, cloudflare):
    monkeypatch.setattr(provider, "openai_run", lambda payload: openai_response(png))
    monkeypatch.setattr(provider, "post_json", lambda *a, **kw: pytest.fail("GPT succeeded"))
    request = {"aspect_ratio": "1:1"}
    provider.generate_image({}, request, provider.prepare_brief({}, request))
    assert request["generation_metadata"]["image_provider"] == "openai"


def test_both_sync_providers_fail_once_with_both_diagnostics(monkeypatch, cloudflare):
    calls = []
    def fail_openai(payload):
        raise provider.ProviderError("GPT quota reached")
    def post(*args, **kwargs):
        calls.append(1)
        fail_transport(403)
    monkeypatch.setattr(provider, "openai_run", fail_openai)
    monkeypatch.setattr(provider, "post_json", post)
    request = {"aspect_ratio": "1:1"}
    with pytest.raises(provider.ProviderError, match="GPT quota reached.*Cloudflare fallback failed.*CLOUDFLARE_API_TOKEN"):
        provider.generate_image({}, request, provider.prepare_brief({}, request))
    assert len(calls) == 1


def test_oversized_world_falls_back_with_bounded_prompt(monkeypatch, cloudflare, png):
    def fail(payload):
        raise provider.ProviderError("GPT unavailable")
    monkeypatch.setattr(provider, "openai_run", fail)
    calls = []
    def post(url, payload, headers, **kwargs):
        calls.append(payload)
        assert len(payload["prompt"]) <= 2048
        assert "Winter Realm" in payload["prompt"] and "Snow bridge at dusk" in payload["prompt"]
        return {"success": True, "result": {"image": base64.b64encode(png).decode()}}
    monkeypatch.setattr(provider, "post_json", post)
    request = {"target_kind": "world_cover", "aspect_ratio": "16:9", "prompt": "Snow bridge at dusk"}
    context = {"world": {"name": "Winter Realm", "description": "A winter realm with stone bridges. " * 500}}
    brief = provider.prepare_brief(context, request)
    original = dict(brief)
    assert provider.generate_image(context, request, brief)[1] == "image/jpeg"
    assert len(calls) == 1 and brief == original
    assert request["generation_metadata"]["fallback_prompt"] == calls[0]["prompt"]


@pytest.mark.parametrize("text", ["Long scene description. " * 120, "雪山之上有一座城堡。" * 300])
def test_cloudflare_budget_keeps_all_selected_subjects_with_long_inputs(text):
    context = {"world": {"name": "Winter Realm", "description": text},
               **{f"entity:{i}": {"name": f"Selected {i}", "description": text} for i in range(5)},
               **{f"entity:auto{i}": {"name": f"Scenery {i}", "description": text} for i in range(2)}}
    request = {"target_kind": "world_cover", "aspect_ratio": "16:9", "style": "ink", "prompt": text,
               "source_roles": {f"entity:{i}": "selected" for i in range(5)}}
    brief = provider.prepare_brief(context, request)
    prompt = provider.cloudflare_payload(request, brief)["prompt"]
    assert len(prompt) <= 2048
    assert "ink illustration" in prompt and "16:9" in prompt and "Winter Realm" in prompt
    assert "Scene:" in prompt and "Background:" in prompt
    assert all(f"Selected {i}" in prompt for i in range(5))


@pytest.mark.parametrize("data", [{"success": False}, {"success": True, "result": {}},
    {"success": True, "result": {"image": "invalid"}}, [], {"success": True, "result": {"image": base64.b64encode(b"invalid").decode()}}])
def test_unusable_cloudflare_images_are_rejected(data):
    with pytest.raises(provider.ProviderError, match="Cloudflare returned no complete usable image"):
        provider.cloudflare_image(data, "1:1")


@pytest.mark.parametrize("failure", ["quota", "timeout", "interrupted", "invalid", "configuration"])
def test_stream_failure_tries_cloudflare_and_closes_both_requests(monkeypatch, png, cloudflare, failure):
    monkeypatch.setattr(provider.settings, "openai_api_key", "" if failure == "configuration" else "test-openai-key")
    calls, closed = [], []
    class Body(httpx.AsyncByteStream):
        async def __aiter__(self):
            if failure == "invalid":
                yield b'data: {"type":"image_generation.completed","b64_json":"invalid"}\n\n'
            else:
                yield ("data: " + json.dumps({"type": "image_generation.partial_image", "b64_json": base64.b64encode(png).decode()}) + "\n\n").encode()
        async def aclose(self):
            closed.append(True)
    def handle(request):
        calls.append(request.url.host)
        if request.url.host == "api.openai.com":
            if failure == "quota":
                return httpx.Response(429, json={"error": {"message": "Quota reached"}})
            if failure == "timeout":
                raise httpx.ReadTimeout("Timed out", request=request)
            return httpx.Response(200, stream=Body())
        assert json.loads(request.content)["steps"] == 4
        return httpx.Response(200, json={"success": True, "result": {"image": base64.b64encode(png).decode()}})
    original_client = httpx.AsyncClient
    monkeypatch.setattr(provider.httpx, "AsyncClient", lambda **kw: original_client(transport=httpx.MockTransport(handle), **kw))
    request = {"aspect_ratio": "1:1"}
    async def consume():
        events = [event async for event in provider.stream_image(request, provider.prepare_brief({}, request))]
        assert [event["type"] for event in events if event["type"] != "preview"] == ["status", "request", "complete"]
        assert events[-1]["generation_metadata"]["image_provider"] == "cloudflare"
        assert events[-1]["mime_type"] == "image/jpeg"
    asyncio.run(consume())
    assert calls == (["api.cloudflare.com"] if failure == "configuration" else ["api.openai.com", "api.cloudflare.com"])
    assert len(closed) == (1 if failure in {"interrupted", "invalid"} else 0)


def test_closing_gpt_stream_does_not_trigger_configured_fallback(monkeypatch, png, cloudflare):
    closed = []
    async def stream(*args):
        try:
            yield {"type": "preview", "content": png, "mime_type": "image/png"}
            pytest.fail("Closed stream must not continue")
        finally:
            closed.append(True)
    monkeypatch.setattr(provider, "stream_openai_image", stream)
    monkeypatch.setattr(provider, "cloudflare_payload", lambda *args: pytest.fail("Stopping must not trigger fallback"))
    request = {"aspect_ratio": "1:1"}
    async def consume():
        stream = provider.stream_image(request, provider.prepare_brief({}, request))
        assert (await anext(stream))["type"] == "preview"
        await stream.aclose()
    asyncio.run(consume())
    assert closed == [True]


@pytest.mark.parametrize("status", [403, 429, 503])
def test_both_stream_providers_fail_once_with_both_diagnostics(monkeypatch, cloudflare, status):
    monkeypatch.setattr(provider.settings, "openai_api_key", "test-openai-key")
    calls = []
    def handle(request):
        calls.append(request.url.host)
        return httpx.Response(status, json={"error": {"message": "Provider unavailable"}})
    original_client = httpx.AsyncClient
    monkeypatch.setattr(provider.httpx, "AsyncClient", lambda **kw: original_client(transport=httpx.MockTransport(handle), **kw))
    async def consume():
        with pytest.raises(provider.ProviderError, match=f"OpenAI.*HTTP {status}.*Cloudflare fallback failed.*HTTP {status}"):
            async for _ in provider.stream_image({"aspect_ratio": "1:1"}, {"input_mode": "direct", "generation_prompt": "A portrait"}):
                pass
    asyncio.run(consume())
    assert calls == ["api.openai.com", "api.cloudflare.com"]


def test_cancelling_cloudflare_closes_request_without_completion(monkeypatch, cloudflare):
    monkeypatch.setattr(provider.settings, "openai_api_key", "")
    closed = []
    async def consume():
        started = asyncio.Event()
        class Body(httpx.AsyncByteStream):
            async def __aiter__(self):
                started.set()
                await asyncio.Event().wait()
                yield b""
            async def aclose(self):
                closed.append(True)
        original_client = httpx.AsyncClient
        monkeypatch.setattr(provider.httpx, "AsyncClient", lambda **kw: original_client(
            transport=httpx.MockTransport(lambda request: httpx.Response(200, stream=Body())), **kw))
        async def generate():
            async for event in provider.stream_image({"aspect_ratio": "1:1"}, {"input_mode": "direct", "generation_prompt": "A portrait"}):
                assert event["type"] != "complete"
        task = asyncio.create_task(generate())
        await asyncio.wait_for(started.wait(), timeout=2)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
    asyncio.run(consume())
    assert closed == [True]


def test_settings_preparation_preserves_non_english_facts_without_calling_a_model(monkeypatch):
    monkeypatch.setattr(provider, "post_json", lambda *args, **kwargs: pytest.fail("Preparing settings must not call an AI service"))
    context = {"entity:1": {"body": "银色头发"}}
    request = {"prompt": "Draw a portrait", "target_key": "entity:1", "aspect_ratio": "3:4"}
    brief = provider.prepare_brief(context, request)
    assert brief["input_mode"] == "direct" and brief["conflicts"] == []
    assert brief["scene"] == request["prompt"]
    inputs = json.loads(brief["generation_prompt"].split("\n", 1)[1])
    assert inputs["saved_settings"] == context
    assert inputs["target_key"] == "entity:1"
    assert inputs["image_request"] == "Draw a portrait"


def test_manual_profile_crop_saves_selected_area(png):
    content, mime = provider.crop_profile_image(png, "image/png", {"x": 0.25, "y": 0.25, "size": 0.5})
    assert mime == "image/jpeg"
    with Image.open(BytesIO(content)) as image:
        assert image.size == (32, 32)
        red, green, blue = image.getpixel((0, 0))
        assert blue > 240 and red < 15


@pytest.mark.parametrize("crop", [{"x": 0.8, "y": 0, "size": 0.5}, {"x": 0, "y": 0.8, "size": 0.5}, {"x": 0, "y": 0, "size": 0.001}])
def test_profile_crop_outside_image_or_too_small_is_rejected(png, crop):
    with pytest.raises(provider.ProviderError):
        provider.crop_profile_image(png, "image/png", crop)


def test_missing_physical_description_allows_image_generation(monkeypatch, png):
    monkeypatch.setattr(provider, "post_json", lambda *args, **kwargs: pytest.fail("Preparing settings must not call an AI service"))
    request = {"prompt": "Create a portrait following saved settings.", "aspect_ratio": "3:4"}
    context = {"entity:harry": {"name": "Harry", "summary": "A student."}}
    prepared = provider.prepare_brief(context, request)
    assert prepared["conflicts"] == []
    monkeypatch.setattr(provider, "openai_run", lambda payload: openai_response(png))
    assert provider.generate_image(context, request, prepared)[1] == "image/jpeg"


def test_explicit_saved_facts_and_user_request_are_both_retained():
    context = {"entity:1": {"body": "The guardian has silver hair."}}
    request = {"prompt": "Please make their hair red.", "aspect_ratio": "1:1"}
    prepared = provider.prepare_brief(context, request)
    inputs = json.loads(prepared["generation_prompt"].split("\n", 1)[1])
    assert inputs["saved_settings"] == context
    assert inputs["image_request"] == request["prompt"]
    assert "preserve the saved fact" in prepared["generation_prompt"]
    assert prepared["conflicts"] == []


@pytest.mark.parametrize("complete", [True, False])
def test_stream_requires_completion_and_closing_it_closes_upstream(monkeypatch, png, complete):
    monkeypatch.setattr(provider.settings, "openai_api_key", "test-openai-key")
    monkeypatch.setattr(provider.settings, "model", "gpt-image-2.5-flare")
    closed, calls = [], []
    class Body(httpx.AsyncByteStream):
        async def __aiter__(self):
            event = {"type": "image_generation.partial_image", "b64_json": base64.b64encode(png).decode()}
            yield ("data: " + json.dumps(event) + "\n\n").encode()
            if complete:
                event["type"] = "image_generation.completed"
                yield ("data: " + json.dumps(event) + "\n\n").encode()
        async def aclose(self):
            closed.append(True)
    def handle(request):
        calls.append(json.loads(request.content))
        return httpx.Response(200, headers={"Content-Type": "text/event-stream"}, stream=Body())
    original_client = httpx.AsyncClient
    monkeypatch.setattr(provider.httpx, "AsyncClient", lambda **kwargs: original_client(
        transport=httpx.MockTransport(handle), **kwargs))
    request = {"aspect_ratio": "1:1"}
    brief = provider.prepare_brief({}, request)
    async def consume():
        events = []
        if complete:
            async for event in provider.stream_image(request, brief):
                events.append(event["type"])
            assert events == ["preview", "complete"]
        else:
            with pytest.raises(provider.ProviderError, match="before completion"):
                async for event in provider.stream_image(request, brief):
                    events.append(event["type"])
            assert events == ["preview"]
        stream = provider.stream_image(request, brief)
        assert (await anext(stream))["type"] == "preview"
        await stream.aclose()
    asyncio.run(consume())
    assert len(closed) == 2
    assert len(calls) == 2 and all(call["stream"] and call["partial_images"] == 2 for call in calls)
