import base64
import json
from io import BytesIO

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


def cloudflare_response(content):
    return {"success": True, "result": {"image": base64.b64encode(content).decode()}}


def response(parts, finish="STOP"):
    return {"candidates": [{"finishReason": finish, "content": {"parts": parts}}]}


def fail_transport(status):
    response = requests.Response()
    response.status_code = status
    cause = requests.HTTPError("private-token-must-not-be-logged", response=response)
    raise provider.ProviderError(f"AI service returned HTTP {status}.") from cause


def test_image_transport_retries_transient_gemini_failure_with_same_request(monkeypatch, caplog):
    calls, delays = [], []
    def post(url, payload, headers, **kwargs):
        calls.append((url, payload, headers))
        if len(calls) < 3:
            fail_transport(503)
        return {"candidates": []}
    monkeypatch.setattr(provider, "post_json", post)
    monkeypatch.setattr(provider.time, "sleep", delays.append)
    result = provider.image_post_json("Gemini image context", "test-url", {"prompt": "test"},
        {"x-goog-api-key": "private-token-must-not-be-logged"}, retry_unavailable=True)
    assert result == {"candidates": []}
    assert calls == [calls[0]] * 3 and delays == [1, 2]
    assert "Gemini image context" in caplog.text
    assert "private-token-must-not-be-logged" not in caplog.text


@pytest.mark.parametrize("stage,status,retry,expected_calls,message", [
    ("Gemini image context", 503, True, 3, "Retried 2 times"),
    ("Cloudflare image generation", 503, False, 1, "not retried automatically"),
    ("Cloudflare image generation", 429, False, 1, "quota reached"),
    ("Gemini image context", 403, True, 1, "AI_GEMINI_API_KEY"),
])
def test_image_transport_errors_identify_stage_and_bound_retries(monkeypatch, stage, status, retry, expected_calls, message):
    calls = []
    def post(*args, **kwargs):
        calls.append(1)
        fail_transport(status)
    monkeypatch.setattr(provider, "post_json", post)
    monkeypatch.setattr(provider.time, "sleep", lambda seconds: None)
    with pytest.raises(provider.ProviderError) as error:
        provider.image_post_json(stage, "test-url", {}, {}, retry_unavailable=retry)
    assert stage in str(error.value) and message in str(error.value)
    assert len(calls) == expected_calls


def test_image_uses_cloudflare_scene_and_style_without_calling_gemini(monkeypatch, png):
    calls = []
    def call(payload):
        calls.append(payload)
        return cloudflare_response(png)
    monkeypatch.setattr(provider, "cloudflare_run", call)
    monkeypatch.setattr(provider, "call_model", lambda *args: pytest.fail("Images must not call Gemini"))
    content, mime = provider.generate_image({"world": {"body": "RAW_RECORD " * 1000}},
        {"target_name": "Silver City", "aspect_ratio": "16:9", "style": "watercolor"},
        {"scene": "A city of silver towers without magic at dusk.", "conflicts": []})
    assert mime == "image/jpeg"
    with Image.open(BytesIO(content)) as image:
        assert image.size == (64, 36)
    assert calls[0]["steps"] == 4
    assert "Silver City" in calls[0]["prompt"]
    assert "without magic" in calls[0]["prompt"]
    assert "watercolor painting" in calls[0]["prompt"]
    assert "16:9" in calls[0]["prompt"]
    assert "RAW_RECORD" not in calls[0]["prompt"]
    assert len(calls[0]["prompt"]) <= 2048


@pytest.mark.parametrize("data", [{"success": False}, {"success": True, "result": {}},
    {"success": True, "result": {"image": "not base64"}}, {"success": True, "result": {"image": None}},
    cloudflare_response(b"not an image"), cloudflare_response(b"\x89PNG\r\n\x1a\n" + b"\x00" * 32), []])
def test_failed_missing_and_invalid_cloudflare_images_are_rejected(monkeypatch, data):
    monkeypatch.setattr(provider, "cloudflare_run", lambda payload: data)
    with pytest.raises(provider.ProviderError):
        provider.generate_image({}, {"aspect_ratio": "1:1"}, {"scene": "A portrait"})


@pytest.mark.parametrize("ratio,size", [("1:1", (64, 64)), ("3:4", (48, 64)), ("4:3", (64, 48)), ("16:9", (64, 36))])
def test_generated_preview_has_selected_ratio_and_keeps_center(monkeypatch, png, ratio, size):
    monkeypatch.setattr(provider, "cloudflare_run", lambda payload: cloudflare_response(png))
    content, mime = provider.generate_image({}, {"aspect_ratio": ratio}, {"scene": "A portrait"})
    assert mime == "image/jpeg"
    with Image.open(BytesIO(content)) as image:
        assert image.size == size
        red, green, blue = image.getpixel((image.width // 2, image.height // 2))
        assert blue > 240 and red < 15 and green < 15


@pytest.mark.parametrize("brief", [{"scene": "A portrait", "conflicts": ["Wrong species"]}, {"scene": "   "}, {"scene": "x" * 2048}])
def test_invalid_briefs_do_not_spend_image_quota(monkeypatch, brief):
    monkeypatch.setattr(provider, "cloudflare_run", lambda *args: pytest.fail("Invalid brief must not call API"))
    with pytest.raises(provider.ProviderError):
        provider.generate_image({}, {"aspect_ratio": "1:1"}, brief)


def test_cloudflare_uses_account_endpoint_and_separate_token(monkeypatch):
    monkeypatch.setattr(provider.settings, "cloudflare_account_id", "a" * 32)
    monkeypatch.setattr(provider.settings, "cloudflare_api_token", "test-cloudflare-token")
    monkeypatch.setattr(provider.settings, "model", "@cf/black-forest-labs/flux-1-schnell")
    monkeypatch.setattr(provider.text_settings, "gemini_api_key", "test-gemini-key")
    calls = []
    def post(url, payload, headers, **kwargs):
        calls.append((url, payload, headers))
        return {"success": True}
    monkeypatch.setattr(provider, "post_json", post)
    provider.cloudflare_run({"prompt": "A portrait", "steps": 4})
    assert calls[0][0] == f"https://api.cloudflare.com/client/v4/accounts/{'a' * 32}/ai/run/@cf/black-forest-labs/flux-1-schnell"
    assert calls[0][2] == {"Authorization": "Bearer test-cloudflare-token"}


@pytest.mark.parametrize("account,token,model,message", [
    ("", "", "@cf/black-forest-labs/flux-1-schnell", "CLOUDFLARE_ACCOUNT_ID"),
    ("a" * 32, "", "@cf/black-forest-labs/flux-1-schnell", "CLOUDFLARE_API_TOKEN"),
    ("not-an-account-id", "test-token", "@cf/black-forest-labs/flux-1-schnell", "32-character"),
    ("a" * 32, "test-token", "gemini-3.1-flash-image", "AI_IMAGE_MODEL")])
def test_cloudflare_configuration_errors_do_not_fall_back(monkeypatch, account, token, model, message):
    monkeypatch.setattr(provider.settings, "cloudflare_account_id", account)
    monkeypatch.setattr(provider.settings, "cloudflare_api_token", token)
    monkeypatch.setattr(provider.settings, "model", model)
    monkeypatch.setattr(provider.text_settings, "gemini_api_key", "test-gemini-key")
    monkeypatch.setattr(provider, "post_json", lambda *args, **kwargs: pytest.fail("Invalid settings must not call API"))
    with pytest.raises(provider.ProviderError, match=message):
        provider.cloudflare_run({"prompt": "A portrait"})


def test_brief_uses_gemini_key_and_full_non_english_visual_facts(monkeypatch):
    monkeypatch.setattr(provider.settings, "brief_model", "gemini-3.1-flash-lite")
    monkeypatch.setattr(provider.text_settings, "gemini_api_key", "test-gemini-key")
    brief = {"scene": "A silver-haired portrait", "established_facts": [{"source_key": "entity:1", "quote": "银色头发"}],
             "creative_choices": [], "conflicts": []}
    calls = []
    def post(url, payload, headers, **kwargs):
        calls.append((url, payload, headers))
        return response([{"text": json.dumps(brief)}])
    monkeypatch.setattr(provider, "post_json", post)
    assert provider.prepare_brief({"entity:1": {"body": "银色头发"}}, {}) == brief
    assert calls[0][0].endswith("/gemini-3.1-flash-lite:generateContent")
    assert calls[0][2] == {"x-goog-api-key": "test-gemini-key"}
    assert "银色头发" in calls[0][1]["contents"][0]["parts"][0]["text"]
    assert calls[0][1]["generationConfig"]["responseJsonSchema"]["properties"]["scene"]["maxLength"] == 1400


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


def test_missing_physical_description_is_a_creative_choice_and_allows_image_generation(monkeypatch, png):
    brief = {"scene": "A young Gryffindor student in a portrait at dusk.", "established_facts": [],
        "creative_choices": ["Generic facial features"], "conflicts": [{"kind": "missing_detail",
            "reason": "No specific hair, eye color or physical description is saved."}]}
    monkeypatch.setattr(provider, "call_model", lambda *args: response([{"text": json.dumps(brief)}]))
    request = {"prompt": "Create a portrait of Harry Potter following saved settings.", "aspect_ratio": "3:4"}
    prepared = provider.prepare_brief({"entity:harry": {"summary": "Harry Potter is a Gryffindor student."}}, request)
    assert prepared["conflicts"] == []
    assert "No specific hair, eye color or physical description is saved." in prepared["creative_choices"]
    monkeypatch.setattr(provider, "cloudflare_run", lambda payload: cloudflare_response(png))
    assert provider.generate_image({}, request, prepared)[1] == "image/jpeg"


@pytest.mark.parametrize("source,quote,request_quote,valid", [
    ("entity:1", "has silver hair", "make their hair red", True),
    ("foreign", "has silver hair", "make their hair red", False),
    ("entity:1", "has blue hair", "make their hair red", False),
    ("entity:1", "has silver hair", "give them wings", False),
    ("entity:1", "", "make their hair red", False),
])
def test_blocking_conflict_requires_quotes_from_both_saved_fact_and_request(monkeypatch, source, quote, request_quote, valid):
    brief = {"scene": "A portrait", "established_facts": [], "creative_choices": [], "conflicts": [
        {"kind": "contradiction", "source_key": source, "quote": quote, "request_quote": request_quote,
         "reason": "Requested red hair contradicts saved silver hair."}]}
    monkeypatch.setattr(provider, "call_model", lambda *args: response([{"text": json.dumps(brief)}]))
    context, request = {"entity:1": {"body": "The guardian has silver hair."}}, {"prompt": "Please make their hair red."}
    if valid:
        prepared = provider.prepare_brief(context, request)
        assert prepared["conflicts"] == ["Requested red hair contradicts saved silver hair."]
        assert prepared["conflict_evidence"][0]["quote"] == "has silver hair"
        with pytest.raises(provider.ProviderError, match="Resolve"):
            provider.drawing_prompt({"aspect_ratio": "1:1"}, prepared)
    else:
        with pytest.raises(provider.ProviderError):
            provider.prepare_brief(context, request)


@pytest.mark.parametrize("key,quote,valid", [("world", "Silver hair", True), ("foreign", "Silver hair", False), ("world", "Red hair", False)])
def test_brief_facts_must_be_exact_quotes_from_supplied_sources(monkeypatch, key, quote, valid):
    brief = {"scene": "A portrait", "established_facts": [{"source_key": key, "quote": quote}], "creative_choices": [], "conflicts": []}
    monkeypatch.setattr(provider, "call_model", lambda *args: response([{"text": json.dumps(brief)}]))
    if valid:
        assert provider.prepare_brief({"world": {"name": "Silver hair"}}, {}) == brief
    else:
        with pytest.raises(provider.ProviderError):
            provider.prepare_brief({"world": {"name": "Silver hair"}}, {})
