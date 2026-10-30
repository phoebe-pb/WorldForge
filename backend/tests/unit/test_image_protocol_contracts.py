"""Image transport boundary tests: real decoding, deterministic HTTP, no providers."""
import asyncio
import base64
import builtins
import json
from io import BytesIO

import httpx
import pytest
from PIL import Image

from app.ai_assistant import image_provider as provider
from app.ai_assistant.schemas import GenerateRequest, RelationshipIntent


@pytest.fixture
def png_bytes():
    output = BytesIO()
    Image.new("RGB", (64, 64), "red").save(output, "PNG")
    return output.getvalue()


@pytest.mark.parametrize("account,token,message", [("", "token", "Configure"), ("a"*32, "", "Configure"), ("not-account", "token", "32-character")])
def test_invalid_fallback_configuration_is_rejected_before_http(monkeypatch, account, token, message):
    monkeypatch.setattr(provider.settings, "cloudflare_account_id", account)
    monkeypatch.setattr(provider.settings, "cloudflare_api_token", token)
    with pytest.raises(provider.ProviderError, match=message):
        provider.cloudflare_endpoint()


@pytest.mark.parametrize("status", [401, 429, 418, None])
def test_transport_diagnostics_keep_stage_and_do_not_repeat_requests(monkeypatch, status):
    calls = []
    def post(*args, **kwargs):
        calls.append(1)
        if status is None:
            raise provider.ProviderError("Network unavailable")
        response = httpx.Response(status)
        cause = httpx.HTTPStatusError("HTTP failed", request=httpx.Request("POST", "https://unit.invalid"), response=response)
        raise provider.ProviderError("Request failed") from cause
    monkeypatch.setattr(provider, "post_json", post)
    with pytest.raises(provider.ProviderError) as error:
        provider.image_post_json("Cloudflare image generation", "https://unit.invalid", {}, {})
    assert "Cloudflare image generation" in str(error.value)
    assert (f"HTTP {status}" if status else "Network unavailable") in str(error.value)
    if status == 401:
        assert "CLOUDFLARE_API_TOKEN" in str(error.value)
    assert calls == [1]


@pytest.mark.parametrize("status,message", [(401, "permissions"), (429, "quota"), (503, "temporarily unavailable"), (418, "No partial image")])
def test_missing_provider_error_body_has_safe_actionable_diagnostic(status, message):
    assert message in str(provider.image_generation_error([], status=status))


def test_provider_error_details_are_bounded_and_credentials_are_redacted(monkeypatch, caplog):
    monkeypatch.setattr(provider.settings, "openai_api_key", "test-private-key")
    error = provider.image_generation_error({"error": {"code": "policy", "type": "image_error", "param": "prompt",
        "message": "test-private-key sk-verysecret Bearer tokenvalue " + "x"*1000,
        "moderation_details": {"moderation_stage": "input", "categories": ["unsafe"]}}}, status=400, request_id="request-1")
    text = str(error)
    assert "policy" in text and "parameter: prompt" in text and "request-1" in text
    for secret in ["test-private-key", "sk-verysecret", "tokenvalue"]:
        assert secret not in text and secret not in caplog.text
    assert len(text) < 900
    assert "unsafe" in caplog.text


@pytest.mark.parametrize("prepared", ["legacy", "legacy\n[]", "legacy\nnot-json"])
def test_legacy_fallback_prompt_remains_bounded_and_preserves_requested_scene(prepared):
    result = provider.cloudflare_payload({"aspect_ratio": "1:1", "prompt": "A silver city"},
        {"input_mode": "direct", "generation_prompt": prepared})
    assert "A silver city" in result["prompt"]
    assert len(result["prompt"]) <= provider.CLOUDFLARE_PROMPT_LIMIT


def test_large_legacy_reference_list_keeps_priority_scene_within_provider_budget():
    records = {"world": {"name": "Realm", "description": "Stone towers"}, "entity:hero": {"name": "Hero", "attributes": {"hair": "silver"}}}
    records.update({f"entity:{i}": {"name": "Reference" + str(i), "source_name": "Hero", "target_name": "City"} for i in range(100)})
    supplied = {"saved_settings": records, "source_roles": {"entity:hero": "selected"}, "target_key": "entity:hero", "image_request": "Show the hero at dusk"}
    brief = {"input_mode": "direct", "generation_prompt": "Settings\n" + json.dumps(supplied)}
    prompt = provider.cloudflare_payload({"aspect_ratio": "1:1"}, brief)["prompt"]
    assert len(prompt) <= provider.CLOUDFLARE_PROMPT_LIMIT
    assert "Show the hero at dusk" in prompt and "Hero" in prompt


@pytest.mark.parametrize("image_request,brief", [({"aspect_ratio": "1:1"}, {}), ({"aspect_ratio": "unknown"}, {"input_mode": "direct", "generation_prompt": "Draw"})])
def test_unsupported_draft_or_ratio_fails_before_generation(image_request, brief):
    with pytest.raises(provider.ProviderError):
        provider.image_payload(image_request, brief)


@pytest.mark.parametrize("profile", [False, True])
def test_missing_optional_image_decoder_reports_installation_instruction(monkeypatch, png_bytes, profile):
    original_import = builtins.__import__
    def blocked(name, *args, **kwargs):
        if name == "PIL":
            raise ImportError("Unavailable")
        return original_import(name, *args, **kwargs)
    monkeypatch.setattr(builtins, "__import__", blocked)
    with pytest.raises(provider.ProviderError, match="Pillow"):
        if profile:
            provider.crop_profile_image(png_bytes, "image/png", {"x": 0, "y": 0, "size": 1})
        else:
            provider.crop_image(png_bytes, "1:1")


@pytest.mark.parametrize("profile", [False, True])
def test_animated_image_is_rejected_before_it_can_be_saved(profile):
    output = BytesIO()
    Image.new("RGB", (16, 16), "red").save(output, "WEBP", save_all=True,
        append_images=[Image.new("RGB", (16, 16), "blue")], duration=100, loop=0)
    with pytest.raises(provider.ProviderError):
        if profile:
            provider.crop_profile_image(output.getvalue(), "image/webp", {"x": 0, "y": 0, "size": 1})
        else:
            provider.crop_image(output.getvalue(), "1:1")


@pytest.mark.parametrize("ratio", ["unknown", "16:9"])
def test_invalid_ratio_or_tiny_source_is_rejected(ratio):
    output = BytesIO()
    Image.new("RGB", (1, 1)).save(output, "PNG")
    with pytest.raises(provider.ProviderError):
        provider.crop_image(output.getvalue(), ratio)


class TextChunks:
    def __init__(self, chunks):
        self.chunks = chunks
    async def aiter_text(self):
        for chunk in self.chunks:
            yield chunk


def test_sse_parser_supports_multiline_records_trailing_data_and_done_marker():
    async def read():
        response = TextChunks([':comment\r\n', 'data: {"type":\r\n', 'data: "status"}\r\n\r\n', 'data: [DONE]\n\n', 'data: {"type":"done"}'])
        return [value async for value in provider.image_events(response)]
    assert asyncio.run(read()) == [{"type": "status"}, {"type": "done"}]


def test_sse_parser_rejects_oversized_record(monkeypatch):
    monkeypatch.setattr(provider, "MAX_PROVIDER_IMAGE_BYTES", 3)
    async def read():
        return [value async for value in provider.image_events(TextChunks(["data: " + "x"*70000]))]
    with pytest.raises(provider.ProviderError, match="oversized"):
        asyncio.run(read())


@pytest.mark.parametrize("status", [401, 429, 502])
def test_openai_stream_rejects_non_json_error_response(monkeypatch, status):
    original_client = httpx.AsyncClient
    calls = []
    def respond(request):
        calls.append(request)
        return httpx.Response(status, content=b"Bad gateway", headers={"x-request-id": "req-safe"})
    monkeypatch.setattr(provider.httpx, "AsyncClient", lambda **kwargs: original_client(transport=httpx.MockTransport(respond), **kwargs))
    monkeypatch.setattr(provider.settings, "openai_api_key", "fake-key")
    async def read():
        return [value async for value in provider.stream_openai_image({"aspect_ratio": "1:1"}, {"input_mode": "direct", "generation_prompt": "Draw"})]
    with pytest.raises(provider.ProviderError) as error:
        asyncio.run(read())
    assert f"HTTP {status}" in str(error.value) and "req-safe" in str(error.value)
    assert len(calls) == 1


def test_openai_stream_ignores_metadata_and_finishes_only_on_completion(monkeypatch, png_bytes):
    original_client = httpx.AsyncClient
    image = base64.b64encode(png_bytes).decode()
    events = [{"type": "metadata"}, {"type": "image_generation.partial_image", "b64_json": image}, {"type": "image_generation.completed", "b64_json": image}]
    wire = "".join("data: " + json.dumps(event) + "\n\n" for event in events)
    def respond(request):
        assert json.loads(request.content)["stream"] is True
        return httpx.Response(200, content=wire.encode())
    monkeypatch.setattr(provider.httpx, "AsyncClient", lambda **kwargs: original_client(transport=httpx.MockTransport(respond), **kwargs))
    monkeypatch.setattr(provider.settings, "openai_api_key", "fake-key")
    async def read():
        return [value async for value in provider.stream_openai_image({"aspect_ratio": "1:1"}, {"input_mode": "direct", "generation_prompt": "Draw"})]
    result = asyncio.run(read())
    assert [value["type"] for value in result] == ["preview", "complete"]
    assert all(value["mime_type"] == "image/jpeg" for value in result)


@pytest.mark.parametrize("value", [None, "  Hero  "])
def test_optional_generation_name_is_preserved_or_trimmed(value):
    request = GenerateRequest(world_id="w", prompt="Draw", name=value)
    assert request.name == (None if value is None else "Hero")


@pytest.mark.parametrize("schema,values", [(GenerateRequest, {"world_id": "w", "prompt": "Draw", "name": "   "}), (RelationshipIntent, {"related_entity_id": "e", "label": "   "})])
def test_blank_name_or_relationship_label_is_rejected(schema, values):
    with pytest.raises(ValueError):
        schema(**values)


@pytest.mark.parametrize("failure", ["redirect", "event-error", "network"])
def test_openai_stream_failures_close_transport_and_never_return_partial_output(monkeypatch, failure):
    original_client = httpx.AsyncClient
    calls, clients = [], []
    def respond(request):
        calls.append(request)
        if failure == "network":
            raise httpx.ReadError("connection lost", request=request)
        if failure == "redirect":
            return httpx.Response(307, headers={"location": "https://unit.invalid/redirect"})
        return httpx.Response(200, content=b'data: {"type":"error","error":{"message":"Rejected scene"}}\n\n')
    def client(**kwargs):
        result = original_client(transport=httpx.MockTransport(respond), **kwargs)
        clients.append(result)
        return result
    monkeypatch.setattr(provider.httpx, "AsyncClient", client)
    monkeypatch.setattr(provider.settings, "openai_api_key", "fake-key")
    received = []
    async def consume():
        async for value in provider.stream_openai_image({"aspect_ratio": "1:1"}, {"input_mode": "direct", "generation_prompt": "Draw"}):
            received.append(value)
    with pytest.raises(provider.ProviderError) as error:
        asyncio.run(consume())
    assert ("HTTP 307" if failure == "redirect" else "Rejected scene" if failure == "event-error" else "interrupted") in str(error.value)
    assert not received and len(calls) == 1
    assert clients and all(client.is_closed for client in clients)


def test_large_profile_crop_is_resized_without_modifying_original():
    source = BytesIO()
    Image.new("RGB", (1600, 1400), "blue").save(source, "PNG")
    original = source.getvalue()
    result, mime = provider.crop_profile_image(original, "image/png", {"x": 0, "y": 0, "size": 1})
    assert mime == "image/jpeg" and source.getvalue() == original
    with Image.open(BytesIO(result)) as image:
        assert image.size == (1024, 1024)
