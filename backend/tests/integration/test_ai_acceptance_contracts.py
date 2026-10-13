"""E8 acceptance partitions: real API/SQLite, deterministic provider responses.

No inference service or paid endpoint is contacted. Output quality is not tested.
"""
import json

import pytest

from app.ai_assistant import image_provider, providers
from app.ai_assistant.retrieval import index
from app.db.session import SessionLocal
from app.models import AiGeneration, AiImageDraft, Entity, WorldMember, WorldRole


@pytest.fixture(autouse=True)
def deterministic_providers(monkeypatch):
    calls = []
    index.worlds.clear()
    monkeypatch.setattr(providers, "embed", lambda texts, query=False: [[1.0] + [0.0] * 767 for _ in texts])

    def generate(context, prompt):
        calls.append((context, prompt))
        return "A complete synthetic summary."

    async def stream(context, prompt):
        yield generate(context, prompt)

    monkeypatch.setattr(providers, "generate", generate)
    monkeypatch.setattr(providers, "stream_generate", stream)
    monkeypatch.setattr(image_provider, "prepare_brief", lambda context, request: {
        "input_mode": "direct", "generation_prompt": request["prompt"],
        "scene": request["prompt"], "conflicts": [],
    })
    yield calls
    index.worlds.clear()


def summary_payload(world_with_type, **overrides):
    world, entity_type = world_with_type
    return {"world_id": world["id"], "entity_type_id": entity_type["id"],
            "name": "Guardian", "prompt": "Describe the guardian", **overrides}


@pytest.mark.parametrize("stream", [False, True], ids=["json", "stream"])
@pytest.mark.parametrize("words", [True, False, "1", 1.0], ids=["true", "false", "string", "float"])
def test_word_count_requires_a_json_positive_integer(alice, world_with_type, deterministic_providers, stream, words):
    """AC-E8-02-05: JSON booleans/strings/floats are not whole-number inputs."""
    suffix = "/stream" if stream else ""
    response = alice.client.post(f"/api/assistant/generate{suffix}", headers=alice.headers,
                                 json=summary_payload(world_with_type, requested_words=words))
    assert response.status_code == 422, response.text
    assert any(error["loc"][-1] == "requested_words" for error in response.json()["detail"])
    assert deterministic_providers == []
    with SessionLocal() as db:
        assert db.query(AiGeneration).count() == 0


@pytest.mark.parametrize("stream", [False, True], ids=["json", "stream"])
@pytest.mark.parametrize("length,accepted", [(1, True), (4000, True), (4001, False), (0, False)])
def test_summary_prompt_limits_do_not_mutate_world(alice, world_with_type, deterministic_providers, stream, length, accepted):
    """AC-E8-01-01/04: prompt partition at the published request limit."""
    suffix = "/stream" if stream else ""
    response = alice.client.post(f"/api/assistant/generate{suffix}", headers=alice.headers,
                                 json=summary_payload(world_with_type, prompt="x" * length))
    assert response.status_code == (200 if accepted else 422), response.text
    if accepted and stream:
        events = [json.loads(line) for line in response.text.splitlines()]
        assert events[-1]["type"] == "done"
        assert {"status", "sources", "delta", "done"} <= {event["type"] for event in events}
    assert len(deterministic_providers) == int(accepted)
    with SessionLocal() as db:
        assert db.query(Entity).count() == 0
        assert db.query(AiGeneration).count() == int(accepted)


def test_regeneration_preserves_previous_private_draft(alice, bob, world_with_type):
    """AC-E8-04-01/07: regenerate, then discard one without losing another."""
    world, _ = world_with_type
    with SessionLocal() as db:
        db.add(WorldMember(world_id=world["id"], user_id=bob.id, role=WorldRole.CO_OWNER))
        db.commit()
    drafts = []
    for prompt in ["A northern guardian", "A guardian after winter"]:
        response = alice.client.post("/api/assistant/generate", headers=alice.headers,
                                     json=summary_payload(world_with_type, prompt=prompt))
        assert response.status_code == 200, response.text
        drafts.append(response.json())
    assert drafts[0]["id"] != drafts[1]["id"]
    listing = f"/api/assistant/drafts?world_id={world['id']}"
    assert {draft["id"] for draft in alice.client.get(listing, headers=alice.headers).json()} == {draft["id"] for draft in drafts}
    assert bob.client.get(listing, headers=bob.headers).json() == []
    discarded = alice.client.post(f"/api/assistant/drafts/{drafts[1]['id']}/discard", headers=alice.headers)
    assert discarded.status_code == 204, discarded.text
    assert [draft["id"] for draft in alice.client.get(listing, headers=alice.headers).json()] == [drafts[0]["id"]]
    with SessionLocal() as db:
        assert db.query(Entity).count() == 0


@pytest.mark.parametrize("target,ratio", [("world_cover", "16:9"), ("entity_image", "1:1")])
def test_image_defaults_match_selected_target(alice, world_with_type, target, ratio):
    """AC-E8-03-01/02: default painterly style and target-dependent ratio."""
    payload = {"world_id": world_with_type[0]["id"], "target_kind": target, "prompt": "A city at dusk"}
    if target == "entity_image":
        created = alice.client.post("/api/entities", headers=alice.headers, json={
            "world_id": payload["world_id"], "entity_type_id": world_with_type[1]["id"], "name": "Guardian"})
        assert created.status_code == 201, created.text
        payload["entity_id"] = created.json()["id"]
    response = alice.client.post("/api/assistant/images/brief", headers=alice.headers, json=payload)
    assert response.status_code == 201, response.text
    draft = response.json()
    assert draft["aspect_ratio"] == ratio
    assert draft["style"] == "painterly"
    assert draft["status"] == "prepared" and draft["image_url"] is None


@pytest.mark.parametrize("field,value", [("prompt", " \n"), ("style", "unsupported"),
                                        ("aspect_ratio", "1:1"), ("reference_ids", ["foreign"] * 6)])
def test_invalid_cover_settings_create_no_draft(alice, world_with_type, field, value):
    """AC-E8-03-01/03: invalid request rejected before preparing a draft."""
    response = alice.client.post("/api/assistant/images/brief", headers=alice.headers, json={
        "world_id": world_with_type[0]["id"], "target_kind": "world_cover",
        "prompt": "City at dusk", field: value,
    })
    assert response.status_code == 422, response.text
    with SessionLocal() as db:
        assert db.query(AiImageDraft).count() == 0


@pytest.mark.parametrize("reason", ["MAX_TOKENS", "SAFETY", None], ids=["truncated", "blocked", "missing-finish"])
def test_incomplete_cloud_response_is_not_retained(alice, world_with_type, monkeypatch, reason):
    """AC-E8-01-01/04-03: only completed summaries become editable drafts."""
    # Exercise the real synchronous adapter, replacing only its HTTP boundary.
    # The autouse fixture patches generate; use the implementation saved below.
    monkeypatch.setattr(providers, "generate", REAL_GENERATE)
    monkeypatch.setattr(providers.settings, "provider", "gemini")
    monkeypatch.setattr(providers.settings, "gemini_api_key", "synthetic-test-key")
    candidate = {"content": {"parts": [{"text": "An unfinished summary"}]}}
    if reason is not None:
        candidate["finishReason"] = reason
    monkeypatch.setattr(providers, "post_json", lambda *args, **kwargs: {"candidates": [candidate]})
    response = alice.client.post("/api/assistant/generate", headers=alice.headers,
                                 json=summary_payload(world_with_type))
    assert response.status_code == 503, response.text
    assert "did not finish" in response.json()["detail"]
    with SessionLocal() as db:
        assert db.query(AiGeneration).count() == 0
        assert db.query(Entity).count() == 0


REAL_GENERATE = providers.generate
