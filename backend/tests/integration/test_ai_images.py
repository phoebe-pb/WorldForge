"""Image workflow tests use isolated SQLite and never call paid providers."""
import asyncio
import base64
import json
from datetime import datetime, timezone, timedelta
from io import BytesIO
from types import SimpleNamespace
from uuid import uuid4

import pytest
import httpx
from PIL import Image

from app.ai_assistant import image_provider, image_routes
from app.ai_assistant.image_schemas import ImageGenerateRequest
from app.db.session import SessionLocal
from app.models import AiGeneration, AiImageDraft, Entity, EntityResource, World, WorldMember, WorldRole

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


@pytest.mark.parametrize("outcome", ["complete", "provider-failure", "superseded"])
def test_retry_stream_preserves_newer_requests_and_recovers_failed_generation(alice, world_with_type, monkeypatch, outcome):
    world = world_with_type[0]
    draft = prepare(alice, world).json()
    async def connected():
        return False
    async def stream(request, brief):
        if outcome == "provider-failure":
            raise image_provider.ProviderError("Controlled upstream interruption")
        if outcome == "superseded":
            with SessionLocal() as db:
                row = db.get(AiImageDraft, draft["id"])
                row.status = "prepared"
                row.context_snapshot_json = {**row.context_snapshot_json, "stream_generation_id": "newer-generation"}
                db.commit()
        yield {"type": "complete", "content": PNG, "mime_type": "image/png"}
    monkeypatch.setattr(image_provider, "stream_image", stream)
    with SessionLocal() as db:
        response = image_routes.retry_stream(draft["id"], SimpleNamespace(is_disconnected=connected), alice, db)
    async def consume():
        return [json.loads(line) async for line in response.body_iterator]
    events = asyncio.run(consume())
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        assert row is not None
        if outcome == "complete":
            assert events[-1]["type"] == "done" and row.status == "draft"
            assert row.output_bytes == PNG
        else:
            assert events[-1]["type"] == "error" and row.status == "prepared"
            assert row.output_bytes is None
            if outcome == "provider-failure":
                assert "Retry" in row.error_message
            else:
                assert "stopped" in events[-1]["message"]
                assert row.context_snapshot_json["stream_generation_id"] == "newer-generation"


def test_deleted_image_target_is_rejected_before_provider_call(alice, world_with_type, entity, provider):
    draft = prepare(alice, world_with_type[0], entity["id"]).json()
    with SessionLocal() as db:
        db.get(Entity, entity["id"]).is_deleted = True
        db.commit()
    response = generate(alice, draft)
    assert response.status_code == 409 and "deleted" in response.json()["detail"]
    assert not provider["image"]
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        assert row.status == "prepared" and row.output_bytes is None


@pytest.fixture(autouse=True)
def provider(monkeypatch):
    calls = {"brief": [], "image": []}
    monkeypatch.setattr("app.ai_assistant.providers.embed", lambda texts, query=False: [[1.0] + [0.0] * 767 for _ in texts])
    def brief(context, request):
        calls["brief"].append((context, request))
        return {"input_mode": "direct", "generation_prompt": "A silver-haired guardian at dusk",
                "scene": "A silver-haired guardian at dusk", "established_facts": [],
                "creative_choices": ["Warm lighting"], "conflicts": []}
    def image(context, request, brief):
        calls["image"].append((context, request, brief))
        return PNG, "image/png"
    monkeypatch.setattr(image_provider, "prepare_brief", brief)
    monkeypatch.setattr(image_provider, "generate_image", image)
    return calls


@pytest.fixture
def entity(alice, world_with_type):
    world, entity_type = world_with_type
    response = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Guardian",
        "summary": "Protects the old city.", "body": "The guardian has silver hair and a blind left eye.", "attributes": {},
    })
    assert response.status_code == 201, response.text
    return response.json()


def prepare(user, world, entity_id=None, **extra):
    return user.client.post("/api/assistant/images/brief", headers=user.headers, json={
        "world_id": world["id"], "target_kind": "entity_image" if entity_id else "world_cover",
        "entity_id": entity_id, "prompt": "Illustrate the city at dusk", "aspect_ratio": "1:1" if entity_id else "16:9", **extra,
    })


def generate(user, draft):
    return user.client.post(f"/api/assistant/images/drafts/{draft['id']}/generate", headers=user.headers, json={})


def adopt(user, draft, destination):
    return user.client.post(f"/api/assistant/images/drafts/{draft['id']}/adopt", headers=user.headers, json={"destination": destination})


def member(world, user, role):
    with SessionLocal() as db:
        db.add(WorldMember(world_id=world["id"], user_id=user.id, role=role))
        db.commit()


@pytest.mark.parametrize("cover", [False, True], ids=["entity", "world-cover"])
@pytest.mark.parametrize("new_role", ["editor", "viewer", "removed"])
def test_image_adoption_rechecks_changed_membership_without_mutation(
    alice, bob, world_with_type, entity, cover, new_role
):
    """A generated draft and an old JWT must not retain former write access."""
    world, _ = world_with_type
    member(world, bob, WorldRole.CO_OWNER)
    prepared = prepare(bob, world, None if cover else entity["id"])
    assert prepared.status_code == 201, prepared.text
    generated = generate(bob, prepared.json())
    assert generated.status_code == 200, generated.text
    draft = generated.json()
    entity_path = f"/api/entities/{entity['id']}"
    audit_path = f"/api/worlds/{world['id']}/versions"
    before_entity = alice.client.get(entity_path, headers=alice.headers).json()
    before_versions = alice.client.get(f"{entity_path}/versions", headers=alice.headers).json()
    before_audit = alice.client.get(audit_path, headers=alice.headers).json()
    with SessionLocal() as db:
        before_cover = db.get(World, world["id"]).cover_image_bytes
        before_resources = db.query(EntityResource).count()

    changed = alice.client.put(f"/api/worlds/{world['id']}/access", headers=alice.headers, json={
        "visibility": "private_group", "co_owner_emails": [],
        "editor_emails": [bob.email] if new_role == "editor" else [],
        "viewer_emails": [bob.email] if new_role == "viewer" else [],
    })
    assert changed.status_code == 200, changed.text
    denied = adopt(bob, draft, "world_cover" if cover else "entity_image")
    assert denied.status_code == 403, denied.text
    assert alice.client.get(entity_path, headers=alice.headers).json() == before_entity
    assert alice.client.get(f"{entity_path}/versions", headers=alice.headers).json() == before_versions
    assert alice.client.get(audit_path, headers=alice.headers).json() == before_audit
    with SessionLocal() as db:
        assert db.get(World, world["id"]).cover_image_bytes == before_cover
        assert db.query(EntityResource).count() == before_resources
        row = db.get(AiImageDraft, draft["id"])
        assert row.status == "draft" and row.output_bytes == PNG


def test_entity_body_is_pinned_and_brief_does_not_generate_or_change_lore(alice, world_with_type, entity, provider):
    world, _ = world_with_type
    response = prepare(alice, world, entity["id"])
    assert response.status_code == 201, response.text
    assert response.json()["status"] == "prepared"
    supplied, _ = provider["brief"][0]
    assert supplied[f"entity:{entity['id']}"]["body"] == entity["body"]
    assert provider["image"] == []
    with SessionLocal() as db:
        assert db.query(AiGeneration).count() == 0
        assert db.query(EntityResource).count() == 0
        assert db.get(Entity, entity["id"]).summary == entity["summary"]


@pytest.mark.parametrize("complete", [True, False])
def test_stream_only_retains_a_completed_image(alice, world_with_type, entity, monkeypatch, complete):
    generation_id = str(uuid4())
    async def stream(request, brief):
        with SessionLocal() as db:
            assert db.get(AiImageDraft, generation_id) is None
        yield {"type": "preview", "content": PNG, "mime_type": "image/png"}
        if complete:
            yield {"type": "complete", "content": PNG, "mime_type": "image/png"}
    monkeypatch.setattr(image_provider, "stream_image", stream)
    response = alice.client.post("/api/assistant/images/generate/stream", headers=alice.headers, json={
        "world_id": world_with_type[0]["id"], "entity_id": entity["id"], "target_kind": "entity_image",
        "prompt": "A portrait", "aspect_ratio": "1:1", "generation_id": generation_id,
    })
    assert response.status_code == 200
    events = [json.loads(line) for line in response.text.splitlines()]
    assert any(event["type"] == "preview" for event in events)
    assert events[-1]["type"] == ("done" if complete else "error")
    with SessionLocal() as db:
        row = db.get(AiImageDraft, generation_id)
        assert (row is not None) == complete
        if complete:
            assert row.status == "draft" and row.output_bytes == PNG
        assert db.query(EntityResource).count() == 0


@pytest.mark.parametrize("status,long_world", [(429, False), (400, True)])
def test_stream_fallback_saves_only_cloudflare_result_and_actual_model(alice, world_with_type, monkeypatch, status, long_world):
    monkeypatch.setattr(image_provider.settings, "openai_api_key", "test-openai-key")
    monkeypatch.setattr(image_provider.settings, "cloudflare_account_id", "a" * 32)
    monkeypatch.setattr(image_provider.settings, "cloudflare_api_token", "test-cloudflare-token")
    monkeypatch.setattr(image_provider, "prepare_brief", lambda context, request: {
        "input_mode": "direct", "generation_prompt": image_provider.drawing_prompt(context, request)})
    if long_world:
        with SessionLocal() as db:
            db.get(World, world_with_type[0]["id"]).summary = "A city of silver towers and stone bridges. " * 300
            db.commit()
    output = BytesIO()
    Image.new("RGB", (64, 64), "blue").save(output, format="PNG")
    calls = []
    def handle(request):
        calls.append(request.url.host)
        if request.url.host == "api.openai.com":
            return httpx.Response(status, json={"error": {
                "code": "moderation_blocked" if status == 400 else "rate_limit_exceeded",
                "message": "Request rejected" if status == 400 else "Quota reached"}})
        assert len(json.loads(request.content)["prompt"]) <= 2048
        return httpx.Response(200, json={"success": True, "result": {"image": base64.b64encode(output.getvalue()).decode()}})
    original_client = httpx.AsyncClient
    monkeypatch.setattr(image_provider.httpx, "AsyncClient", lambda **kw: original_client(transport=httpx.MockTransport(handle), **kw))
    response = alice.client.post("/api/assistant/images/generate/stream", headers=alice.headers, json={
        "world_id": world_with_type[0]["id"], "target_kind": "world_cover", "prompt": "City at dusk",
    })
    events = [json.loads(line) for line in response.text.splitlines()]
    assert events[-1]["type"] == "done", events
    assert not any(event["type"] == "error" for event in events)
    assert any(event["type"] == "status" and "Cloudflare" in event["message"] for event in events)
    requests = [event["payload"] for event in events if event["type"] == "request"]
    assert requests[-1]["model"] == image_provider.settings.fallback_model
    assert "City at dusk" in requests[-1]["prompt"]
    if long_world:
        assert len(requests[0]["prompt"]) > 2048
    assert "test-cloudflare-token" not in response.text and "test-openai-key" not in response.text
    draft = events[-1]["draft"]
    assert draft["image_model"] == image_provider.settings.fallback_model
    assert calls == ["api.openai.com", "api.cloudflare.com"]
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        assert row.context_snapshot_json["image_provider"] == "cloudflare"
        assert row.context_snapshot_json["aspect_ratio_mode"] == "center_crop"
        assert row.context_snapshot_json["fallback_prompt"] == requests[-1]["prompt"]
        assert row.status == "draft" and row.mime_type == "image/jpeg"
        assert db.query(EntityResource).count() == 0


@pytest.mark.parametrize("retry", [False, True])
def test_closing_an_image_stream_discards_its_draft(alice, world_with_type, monkeypatch, retry):
    closed = []
    async def stream(request, brief):
        try:
            yield {"type": "preview", "content": PNG, "mime_type": "image/png"}
            pytest.fail("A stopped stream must not ask for a completed image")
        finally:
            closed.append(True)
    monkeypatch.setattr(image_provider, "stream_image", stream)
    async def connected():
        return False
    request = SimpleNamespace(is_disconnected=connected)
    world = world_with_type[0]
    draft_id = prepare(alice, world).json()["id"] if retry else str(uuid4())
    with SessionLocal() as db:
        if retry:
            response = image_routes.retry_stream(draft_id, request, alice, db)
        else:
            payload = ImageGenerateRequest(world_id=world["id"], target_kind="world_cover", prompt="City panorama", generation_id=draft_id)
            response = image_routes.generate_stream(payload, request, alice, db)
    async def consume():
        async for line in response.body_iterator:
            if json.loads(line)["type"] == "preview":
                await response.body_iterator.aclose()
                break
    asyncio.run(consume())
    assert closed == [True]
    with SessionLocal() as db:
        assert db.get(AiImageDraft, draft_id) is None


def test_stop_removes_a_completed_stream_result_but_preserves_explicitly_saved_images(alice, world_with_type):
    draft = prepare(alice, world_with_type[0]).json()
    generate(alice, draft)
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        row.context_snapshot_json = {**row.context_snapshot_json, "stream_generation_id": draft["id"]}
        db.commit()
    path = f"/api/assistant/images/drafts/{draft['id']}/stop"
    assert alice.client.post(path, headers=alice.headers, json={}).status_code == 204
    assert alice.client.post(path, headers=alice.headers, json={}).status_code == 204
    kept = prepare(alice, world_with_type[0]).json()
    generate(alice, kept)
    alice.client.post(f"/api/assistant/images/drafts/{kept['id']}/save", headers=alice.headers, json={})
    assert alice.client.post(f"/api/assistant/images/drafts/{kept['id']}/stop", headers=alice.headers, json={}).status_code == 409


@pytest.mark.parametrize("crop,valid", [({"x": 0.25, "y": 0.25, "size": 0.5}, True),
                                       ({"x": 0.9, "y": 0, "size": 0.5}, False)])
def test_profile_crop_retains_original_draft_and_checks_bounds(alice, world_with_type, entity, monkeypatch, crop, valid):
    source = BytesIO()
    image = Image.new("RGB", (80, 80), "red")
    image.paste("blue", (20, 20, 60, 60))
    image.save(source, format="PNG")
    original = source.getvalue()
    monkeypatch.setattr(image_provider, "generate_image", lambda *args: (original, "image/png"))
    draft = prepare(alice, world_with_type[0], entity["id"]).json()
    assert generate(alice, draft).status_code == 200
    path = f"/api/assistant/images/drafts/{draft['id']}/adopt"
    payload = {"destination": "entity_profile", "crop": crop}
    saved = alice.client.post(path, headers=alice.headers, json=payload)
    assert saved.status_code == (200 if valid else 422), saved.text
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        assert row.output_bytes == original
        resources = db.query(EntityResource).all()
        if not valid:
            assert not resources and row.status == "draft"
        else:
            assert len(resources) == 1 and resources[0].is_profile_image
            assert resources[0].mime_type == "image/jpeg"
            assert row.adoption_json["crop"] == crop
            with Image.open(BytesIO(resources[0].content_bytes)) as cropped:
                assert cropped.size == (40, 40)
                assert cropped.getpixel((20, 20))[2] > 240
    if valid:
        assert alice.client.post(path, headers=alice.headers, json=payload).json() == saved.json()
    assert alice.client.get(f"/api/assistant/images/drafts/{draft['id']}/content", headers=alice.headers).content == original


@pytest.mark.parametrize("destination", ["entity_image", "world_cover"])
def test_manual_crop_is_only_accepted_for_profile_destination(alice, world_with_type, entity, destination):
    draft = prepare(alice, world_with_type[0], entity["id"]).json()
    assert generate(alice, draft).status_code == 200
    saved = alice.client.post(f"/api/assistant/images/drafts/{draft['id']}/adopt", headers=alice.headers,
        json={"destination": destination, "crop": {"x": 0, "y": 0, "size": 1}})
    assert saved.status_code == 422
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 0


def test_gallery_apply_is_idempotent_and_preserves_entity_content(alice, world_with_type, entity, provider):
    world, _ = world_with_type
    old = alice.client.post(f"/api/entities/{entity['id']}/resources", headers=alice.headers,
        data={"is_profile_image": "true"}, files={"file": ("old.png", PNG, "image/png")}).json()
    draft = prepare(alice, world, entity["id"]).json()
    generated = generate(alice, draft)
    assert generated.status_code == 200, generated.text
    assert generated.json()["image_url"]
    assert generate(alice, draft).status_code == 200
    assert len(provider["image"]) == 1
    image = alice.client.get(f"/api/assistant/images/drafts/{draft['id']}/content", headers=alice.headers)
    assert image.content == PNG
    assert "no-store" in image.headers["cache-control"]
    saved = adopt(alice, draft, "entity_image")
    assert saved.status_code == 200, saved.text
    assert saved.json()["draft"]["status"] == "saved"
    assert alice.client.get("/api/assistant/images/drafts", params={"world_id": world["id"]}, headers=alice.headers).json() == []
    assert adopt(alice, draft, "entity_image").json() == saved.json()
    assert adopt(alice, draft, "entity_profile").status_code == 409
    with SessionLocal() as db:
        resources = db.query(EntityResource).all()
        assert len(resources) == 2
        created = db.get(EntityResource, saved.json()["draft"]["adoption"]["resource_id"])
        assert created.content_bytes == PNG and created.is_profile_image
        assert not db.get(EntityResource, old["id"]).is_profile_image
        assert sum(resource.is_profile_image for resource in resources) == 1
        target = db.get(Entity, entity["id"])
        assert (target.summary, target.body, target.attributes, target.current_version_no) == (
            entity["summary"], entity["body"], entity["attributes"], entity["current_version"] + 2)
    assert alice.client.get("/api/assistant/drafts", params={"world_id": world["id"]}, headers=alice.headers).json() == []


def test_cover_requires_review_then_updates_existing_cover_endpoint(alice, world_with_type):
    world, _ = world_with_type
    draft = prepare(alice, world).json()
    assert adopt(alice, draft, "world_cover").status_code == 409
    assert generate(alice, draft).status_code == 200
    result = adopt(alice, draft, "world_cover")
    assert result.status_code == 200, result.text
    assert result.json()["world"]["cover_image_updated_at"]
    assert alice.client.get(f"/api/worlds/{world['id']}/cover", headers=alice.headers).content == PNG
    assert adopt(alice, draft, "world_cover").status_code == 200


def test_entity_history_restores_retained_image_bytes_and_expires_old_versions(alice, world_with_type, entity, monkeypatch):
    world, _ = world_with_type
    path = f"/api/entities/{entity['id']}"
    baseline = alice.client.get(f"{path}/versions", headers=alice.headers).json()[0]
    first = prepare(alice, world, entity["id"]).json()
    assert generate(alice, first).status_code == 200
    applied = adopt(alice, first, "entity_image")
    assert applied.status_code == 200, applied.text
    image_version = alice.client.get(f"{path}/versions", headers=alice.headers).json()[0]
    image_url = image_version["snapshot"]["display_image"]
    assert image_version["version_no"] == baseline["version_no"] + 1
    assert alice.client.get(f"/api{image_url}", headers=alice.headers).content == PNG
    edited = alice.client.patch(path, headers=alice.headers, json={
        "entity_type_id": entity["entity_type_id"], "name": entity["name"],
        "summary": "Updated summary", "body": entity["body"], "attributes": {},
    })
    assert edited.status_code == 200 and edited.json()["display_image"] == image_url
    monkeypatch.setattr(image_provider, "generate_image", lambda *args: (PNG + b"second", "image/png"))
    second = prepare(alice, world, entity["id"]).json()
    assert generate(alice, second).status_code == 200
    assert adopt(alice, second, "entity_image").status_code == 200
    with SessionLocal() as db:
        db.delete(db.get(EntityResource, applied.json()["draft"]["adoption"]["resource_id"]))
        db.commit()
    restored = alice.client.post(f"{path}/versions/{image_version['id']}/rollback", headers=alice.headers)
    assert restored.status_code == 200, restored.text
    assert restored.json()["display_image"] == image_url
    assert restored.json()["summary"] == entity["summary"]
    assert alice.client.get(f"/api{image_url}", headers=alice.headers).content == PNG
    empty = alice.client.post(f"{path}/versions/{baseline['id']}/rollback", headers=alice.headers)
    assert empty.status_code == 404  # The empty baseline is outside the last three versions.
    versions = alice.client.get(f"{path}/versions", headers=alice.headers).json()
    assert [version["version_no"] for version in versions] == [5, 4, 3]
    assert versions[0]["rollback_target_version_id"] is None
    with SessionLocal() as db:
        resources = db.query(EntityResource).filter(EntityResource.entity_id == entity["id"]).all()
        assert len(resources) == 2 and sum(row.is_profile_image for row in resources) == 1
        assert db.get(Entity, entity["id"]).attributes == entity["attributes"]
    assert alice.client.get("/api/assistant/images/drafts", headers=alice.headers,
                            params={"world_id": world["id"]}).json() == []


def test_editor_proposes_image_rollback_through_original_entity_workflow(alice, bob, world_with_type, entity):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    path = f"/api/entities/{entity['id']}"
    baseline = alice.client.get(f"{path}/versions", headers=alice.headers).json()[0]
    draft = prepare(alice, world, entity["id"]).json()
    assert generate(alice, draft).status_code == 200
    assert adopt(alice, draft, "entity_image").status_code == 200
    direct = bob.client.post(f"{path}/versions/{baseline['id']}/rollback", headers=bob.headers)
    assert direct.status_code == 403
    result = bob.client.post("/api/proposals/entities", headers=bob.headers, json={
        "world_id": world["id"], "entity_id": entity["id"], "action_type": "rollback",
        "rollback_target_version_id": baseline["id"], "entity_type_id": entity["entity_type_id"],
        "name": entity["name"], "summary": entity["summary"], "body": entity["body"], "attributes": {},
    })
    assert result.status_code == 201, result.text
    proposal = result.json()
    assert proposal["target_type"] == "entity" and proposal["changed_fields"] == ["display_image"]
    assert alice.client.get(path, headers=alice.headers).json()["display_image"]
    review_path = f"/api/proposals/entities/{proposal['id']}/review"
    assert bob.client.post(review_path, headers=bob.headers, json={"decision": "approved"}).status_code == 403
    approved = alice.client.post(review_path, headers=alice.headers, json={"decision": "approved"})
    assert approved.status_code == 200 and approved.json()["status"] == "approved", approved.text
    assert alice.client.get(path, headers=alice.headers).json()["display_image"] is None
    assert len(alice.client.get(f"{path}/resources", headers=alice.headers).json()) == 1


@pytest.mark.parametrize("role", [WorldRole.EDITOR, WorldRole.CO_OWNER])
def test_cover_application_role_permissions(alice, bob, world_with_type, role):
    world, _ = world_with_type
    member(world, bob, role)
    draft = prepare(bob, world).json()
    assert generate(bob, draft).status_code == 200
    assert adopt(bob, draft, "world_cover").status_code == (200 if role == WorldRole.CO_OWNER else 403)


def test_image_save_is_private_reloadable_and_does_not_apply(alice, bob, world_with_type, entity):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = prepare(bob, world, entity["id"]).json()
    assert generate(bob, draft).status_code == 200
    path = f"/api/assistant/images/drafts/{draft['id']}"
    assert alice.client.post(f"{path}/save", headers=alice.headers, json={}).status_code == 404
    saved = bob.client.post(f"{path}/save", headers=bob.headers, json={})
    assert saved.status_code == 200, saved.text
    assert saved.json()["saved_at"] and saved.json()["status"] == "draft"
    reloaded = bob.client.get("/api/assistant/images/drafts", params={"world_id": world["id"]}, headers=bob.headers).json()
    assert reloaded[0]["saved_at"] == saved.json()["saved_at"]
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 0
    assert bob.client.post(f"{path}/discard", headers=bob.headers, json={}).status_code == 204


@pytest.mark.parametrize("cover", [False, True])
def test_image_proposal_review_applies_once_and_respects_permissions(alice, bob, world_with_type, entity, cover):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = prepare(bob, world, None if cover else entity["id"]).json()
    path = f"/api/assistant/images/drafts/{draft['id']}"
    assert bob.client.post(f"{path}/submit", headers=bob.headers, json={}).status_code == 409
    assert generate(bob, draft).status_code == 200
    submitted = bob.client.post(f"{path}/submit", headers=bob.headers, json={})
    assert submitted.status_code == 200, submitted.text
    assert submitted.json()["status"] == "submitted"
    assert [row["id"] for row in bob.client.get("/api/assistant/images/drafts", params={"world_id": world["id"]}, headers=bob.headers).json()] == [draft["id"]]
    assert bob.client.post(f"{path}/submit", headers=bob.headers, json={}).json() == submitted.json()
    assert bob.client.post(f"{path}/discard", headers=bob.headers, json={}).status_code == 409
    assert bob.client.post(f"{path}/save", headers=bob.headers, json={}).status_code == 409
    proposals = alice.client.get(f"/api/worlds/{world['id']}/proposals", headers=alice.headers).json()
    assert len(proposals) == 1 and proposals[0]["target_type"] == "image"
    assert proposals[0]["status"] == "pending"
    assert alice.client.get(f"{path}/content", headers=alice.headers).content == PNG
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 0
    assert bob.client.post(f"{path}/review", headers=bob.headers, json={"decision": "approved"}).status_code == 403
    reviewed = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"})
    assert reviewed.status_code == 200, reviewed.text
    assert reviewed.json()["status"] == "approved"
    assert bob.client.get("/api/assistant/images/drafts", params={"world_id": world["id"]}, headers=bob.headers).json() == []
    history = alice.client.get(f"/api/worlds/{world['id']}/proposals", headers=alice.headers).json()
    assert len(history) == 1 and history[0]["status"] == "approved"
    assert alice.client.get(f"{path}/content", headers=alice.headers).content == PNG
    assert alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"}).json() == reviewed.json()
    assert alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "rejected"}).status_code == 409
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == (0 if cover else 1)
        if not cover:
            assert db.query(EntityResource).one().is_profile_image
        assert db.get(Entity, entity["id"]).summary == entity["summary"]
    if cover:
        assert reviewed.json()["proposed_snapshot"]["cover_image_updated_at"]
        assert alice.client.get(f"/api/worlds/{world['id']}/cover", headers=alice.headers).content == PNG


def test_image_proposal_approves_after_source_settings_change(alice, bob, world_with_type, entity):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = prepare(bob, world, entity["id"]).json()
    assert generate(bob, draft).status_code == 200
    path = f"/api/assistant/images/drafts/{draft['id']}"
    assert bob.client.post(f"{path}/submit", headers=bob.headers, json={}).status_code == 200
    with SessionLocal() as db:
        db.get(Entity, entity["id"]).summary = "A changed setting"
        db.commit()
    stale = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"})
    assert stale.status_code == 200, stale.text
    assert stale.json()["status"] == "approved" and stale.json()["conflicting_fields"] == []
    assert bob.client.get(f"/api/worlds/{world['id']}/proposals", headers=bob.headers).json()[0]["status"] == "approved"
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 1
        assert db.get(Entity, entity["id"]).summary == "A changed setting"


@pytest.mark.parametrize("cover", [False, True])
@pytest.mark.parametrize("choice", ["current", "proposal"])
def test_image_conflict_resolution_reuses_merge_and_applies_selected_image(alice, bob, world_with_type, entity, cover, choice):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = prepare(bob, world, None if cover else entity["id"]).json()
    assert generate(bob, draft).status_code == 200
    path = f"/api/assistant/images/drafts/{draft['id']}"
    assert bob.client.post(f"{path}/submit", headers=bob.headers, json={}).status_code == 200
    with SessionLocal() as db:
        if cover:
            target = db.get(World, world["id"])
            target.cover_image_bytes, target.cover_image_mime_type = PNG + b"current", "image/png"
            target.cover_image_updated_at = datetime.now(timezone.utc)
        else:
            db.get(Entity, entity["id"]).summary = "Current saved settings"
        db.commit()
    if not cover:
        changed = prepare(alice, world, entity["id"]).json()
        assert generate(alice, changed).status_code == 200
        assert adopt(alice, changed, "entity_image").status_code == 200
    listed = alice.client.get(f"/api/worlds/{world['id']}/proposals", headers=alice.headers).json()[0]
    assert listed["conflicting_fields"] == ["image"]
    conflict = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"}).json()
    assert conflict["status"] == "conflict" and conflict["current_snapshot"]
    payload = {"resolved_snapshot": {
        "image": conflict["current_snapshot" if choice == "current" else "proposed_snapshot"]["image"],
        "resolution_base_image": conflict["current_snapshot"]["image"],
    }}
    assert bob.client.post(f"{path}/resolve", headers=bob.headers, json=payload).status_code == 403
    for invalid_image in ["arbitrary-image", {"image": "injected-image"}]:
        invalid = {"resolved_snapshot": {**payload["resolved_snapshot"], "image": invalid_image}}
        assert alice.client.post(f"{path}/resolve", headers=alice.headers, json=invalid).status_code == 422
    resolved = alice.client.post(f"{path}/resolve", headers=alice.headers, json=payload)
    assert resolved.status_code == 200, resolved.text
    assert resolved.json()["status"] == "resolved" and resolved.json()["conflicting_fields"] == []
    assert resolved.json()["changed_fields"] == ([] if choice == "current" else ["image"])
    # Saving a resolution does not apply pixels or change the canonical text.
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == (0 if cover else 1)
        if not cover:
            assert db.get(AiImageDraft, draft["id"]).context_snapshot_json["records"][f"entity:{entity['id']}"]["summary"] == entity["summary"]
    approved = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"})
    assert approved.status_code == 200 and approved.json()["status"] == "approved", approved.text
    assert bob.client.get("/api/assistant/images/drafts", params={"world_id": world["id"]}, headers=bob.headers).json() == []
    assert alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"}).json() == approved.json()
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == (0 if cover else 2 if choice == "proposal" else 1)
        if cover:
            assert db.get(World, world["id"]).cover_image_bytes == (PNG if choice == "proposal" else PNG + b"current")
        else:
            assert db.get(Entity, entity["id"]).summary == "Current saved settings"
        if choice == "current":
            assert db.get(AiImageDraft, draft["id"]).adoption_json["kept_current"]


def test_image_resolution_rechecks_changes_during_save_and_before_approval(alice, bob, world_with_type, entity):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = prepare(bob, world, entity["id"]).json()
    assert generate(bob, draft).status_code == 200
    path = f"/api/assistant/images/drafts/{draft['id']}"
    def replace_image():
        replacement = prepare(alice, world, entity["id"]).json()
        assert generate(alice, replacement).status_code == 200
        assert adopt(alice, replacement, "entity_image").status_code == 200
    replace_image()
    assert bob.client.post(f"{path}/submit", headers=bob.headers, json={}).status_code == 200
    conflict = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"}).json()
    def resolution(row):
        return {"resolved_snapshot": {"image": row["proposed_snapshot"]["image"], "resolution_base_image": row["current_snapshot"]["image"]}}
    replace_image()
    assert alice.client.post(f"{path}/resolve", headers=alice.headers, json=resolution(conflict)).status_code == 409
    latest = alice.client.get(f"/api/worlds/{world['id']}/proposals", headers=alice.headers).json()[0]
    assert alice.client.post(f"{path}/resolve", headers=alice.headers, json=resolution(latest)).json()["status"] == "resolved"
    replace_image()
    retry = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"})
    assert retry.status_code == 200 and retry.json()["status"] == "conflict"
    assert retry.json()["resolved_snapshot"] is not None
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 3
    assert alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "rejected"}).json()["status"] == "rejected"


def test_competing_entity_images_require_resolution_before_replacing_profile(alice, bob, world_with_type, entity):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    drafts = [prepare(bob, world, entity["id"]).json() for _ in range(2)]
    for draft in drafts:
        assert generate(bob, draft).status_code == 200
        assert bob.client.post(f"/api/assistant/images/drafts/{draft['id']}/submit", headers=bob.headers, json={}).status_code == 200
    first = alice.client.post(f"/api/assistant/images/drafts/{drafts[0]['id']}/review", headers=alice.headers, json={"decision": "approved"})
    assert first.status_code == 200 and first.json()["status"] == "approved"
    path = f"/api/assistant/images/drafts/{drafts[1]['id']}"
    conflict = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"})
    assert conflict.status_code == 200 and conflict.json()["status"] == "conflict"
    current = conflict.json()["current_snapshot"]
    assert current["image"].startswith(f"/entities/{entity['id']}/resources/")
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 1
    resolution = alice.client.post(f"{path}/resolve", headers=alice.headers, json={"resolved_snapshot": {
        "image": conflict.json()["proposed_snapshot"]["image"], "resolution_base_image": current["image"],
    }})
    assert resolution.status_code == 200 and resolution.json()["status"] == "resolved", resolution.text
    approved = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"})
    assert approved.status_code == 200 and approved.json()["status"] == "approved", approved.text
    assert alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"}).json() == approved.json()
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 2
        assert db.query(EntityResource).filter(EntityResource.is_profile_image.is_(True)).one().id == db.get(AiImageDraft, drafts[1]["id"]).adoption_json["resource_id"]


def test_editor_can_generate_and_download_but_cannot_apply(alice, bob, world_with_type, entity):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    response = prepare(bob, world, entity["id"])
    assert response.status_code == 201, response.text
    draft = response.json()
    assert generate(bob, draft).status_code == 200
    assert bob.client.get(f"/api/assistant/images/drafts/{draft['id']}/content", headers=bob.headers).content == PNG
    assert adopt(bob, draft, "entity_image").status_code == 403
    assert adopt(bob, draft, "entity_profile").status_code == 403
    assert alice.client.get(f"/api/assistant/images/drafts/{draft['id']}/content", headers=alice.headers).status_code == 404


def test_co_owner_can_set_profile_without_touching_summary(alice, bob, world_with_type, entity):
    world, _ = world_with_type
    member(world, bob, WorldRole.CO_OWNER)
    original = alice.client.post(f"/api/entities/{entity['id']}/resources", headers=alice.headers,
        data={"is_profile_image": "true"}, files={"file": ("old.png", PNG, "image/png")})
    assert original.status_code == 201
    draft = prepare(bob, world, entity["id"]).json()
    assert generate(bob, draft).status_code == 200
    assert adopt(bob, draft, "entity_profile").status_code == 200
    with SessionLocal() as db:
        rows = db.query(EntityResource).all()
        assert len(rows) == 2
        assert sum(row.is_profile_image for row in rows) == 1
        assert not db.get(EntityResource, original.json()["id"]).is_profile_image


def test_missing_foreign_deleted_targets_and_references_are_rejected(alice, bob, world_with_type, entity):
    world, _ = world_with_type
    other = bob.create_world()
    assert prepare(alice, world, target_kind="entity_image").status_code == 422
    assert prepare(alice, other, entity["id"]).status_code == 403
    assert prepare(bob, other, entity["id"]).status_code == 400
    assert prepare(bob, other, reference_ids=[entity["id"]]).status_code == 400
    with SessionLocal() as db:
        db.get(Entity, entity["id"]).is_deleted = True
        db.commit()
    assert prepare(alice, world, entity["id"]).status_code == 400


def test_viewer_cannot_use_image_workflow(alice, bob, world_with_type):
    world, _ = world_with_type
    member(world, bob, WorldRole.VIEWER)
    assert prepare(bob, world).status_code == 403
    assert bob.client.get("/api/assistant/images/drafts", params={"world_id": world["id"]}, headers=bob.headers).status_code == 403


def test_legacy_prepared_draft_requires_a_new_draft(alice, world_with_type, monkeypatch, provider):
    world, _ = world_with_type
    monkeypatch.setattr(image_provider, "prepare_brief", lambda context, request: {
        "scene": "Scene", "established_facts": [], "creative_choices": [], "conflicts": ["Magic is forbidden in this world."]})
    draft = prepare(alice, world).json()
    response = generate(alice, draft)
    assert response.status_code == 409
    assert "Create a new image draft" in response.json()["detail"]
    assert provider["image"] == []
    with SessionLocal() as db:
        stored = db.get(AiImageDraft, draft["id"])
        assert stored.status == "prepared"
        assert stored.visual_brief_json == draft["brief"]


@pytest.mark.parametrize("when", ["before_generation", "before_adoption"])
def test_changed_source_allows_generation_or_adoption(alice, world_with_type, entity, when):
    world, _ = world_with_type
    draft = prepare(alice, world, entity["id"]).json()
    if when == "before_adoption":
        assert generate(alice, draft).status_code == 200
    with SessionLocal() as db:
        db.get(Entity, entity["id"]).body = "The guardian now wears a red cloak."
        db.commit()
    response = generate(alice, draft) if when == "before_generation" else adopt(alice, draft, "entity_image")
    assert response.status_code == 200, response.text
    with SessionLocal() as db:
        assert db.get(Entity, entity["id"]).body == "The guardian now wears a red cloak."


def test_settings_change_during_generation_retains_preview_and_allows_adoption(alice, world_with_type, entity, monkeypatch):
    world, _ = world_with_type
    draft = prepare(alice, world, entity["id"]).json()
    def changed(context, request, brief):
        with SessionLocal() as db:
            db.get(Entity, entity["id"]).body = "Changed after request started."
            db.commit()
        return PNG, "image/png"
    monkeypatch.setattr(image_provider, "generate_image", changed)
    assert generate(alice, draft).status_code == 200
    assert alice.client.get(f"/api/assistant/images/drafts/{draft['id']}/content", headers=alice.headers).content == PNG
    assert adopt(alice, draft, "entity_image").status_code == 200


def test_owner_applies_cover_directly_after_current_cover_changes(alice, world_with_type):
    world, _ = world_with_type
    draft = prepare(alice, world).json()
    assert generate(alice, draft).status_code == 200
    assert alice.client.post(f"/api/assistant/images/drafts/{draft['id']}/submit",
                             headers=alice.headers, json={}).status_code == 403
    assert alice.client.put(f"/api/worlds/{world['id']}/cover", headers=alice.headers,
        files={"file": ("new.png", PNG, "image/png")}).status_code == 200
    result = adopt(alice, draft, "world_cover")
    assert result.status_code == 200, result.text
    assert alice.client.get(f"/api/worlds/{world['id']}/cover", headers=alice.headers).content == PNG


@pytest.mark.parametrize("destination", ["entity_profile", "entity_image"])
def test_owner_applies_image_directly_after_current_profile_changes(alice, world_with_type, entity, destination):
    world, _ = world_with_type
    draft = prepare(alice, world, entity["id"]).json()
    assert generate(alice, draft).status_code == 200
    assert alice.client.post(f"/api/entities/{entity['id']}/resources", headers=alice.headers,
        data={"is_profile_image": "true"}, files={"file": ("new.png", PNG, "image/png")}).status_code == 201
    result = adopt(alice, draft, destination)
    assert result.status_code == 200, result.text
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 2
        selected = db.query(EntityResource).filter(EntityResource.is_profile_image.is_(True)).one()
        assert selected.id == result.json()["draft"]["adoption"]["resource_id"]


def test_wrong_destination_does_not_apply_image(alice, world_with_type, entity):
    world, _ = world_with_type
    draft = prepare(alice, world, entity["id"]).json()
    assert generate(alice, draft).status_code == 200
    assert adopt(alice, draft, "world_cover").status_code == 400


def test_failed_generation_can_retry_without_losing_brief(alice, world_with_type, monkeypatch):
    world, _ = world_with_type
    draft = prepare(alice, world).json()
    def fail(*args):
        raise image_provider.ProviderError("Image quota reached.")
    monkeypatch.setattr(image_provider, "generate_image", fail)
    assert generate(alice, draft).status_code == 503
    listing = alice.client.get("/api/assistant/images/drafts", params={"world_id": world["id"]}, headers=alice.headers).json()
    assert listing[0]["status"] == "prepared"
    assert listing[0]["error_message"] == "Image quota reached."
    monkeypatch.setattr(image_provider, "generate_image", lambda *args: (PNG, "image/png"))
    assert generate(alice, draft).status_code == 200


def test_active_generation_blocks_duplicates_and_expired_generation_recovers(alice, world_with_type, provider):
    world, _ = world_with_type
    draft = prepare(alice, world).json()
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        row.status, row.generation_started_at = "generating", datetime.now(timezone.utc)
        db.commit()
    assert generate(alice, draft).status_code == 409
    assert provider["image"] == []
    with SessionLocal() as db:
        db.get(AiImageDraft, draft["id"]).generation_started_at = datetime.now(timezone.utc) - timedelta(minutes=10)
        db.commit()
    assert generate(alice, draft).status_code == 200


def test_discard_and_world_deletion_clean_up_image_drafts(alice, world_with_type, entity):
    world, _ = world_with_type
    draft = prepare(alice, world, entity["id"]).json()
    assert alice.client.post(f"/api/assistant/images/drafts/{draft['id']}/discard", headers=alice.headers, json={}).status_code == 204
    draft = prepare(alice, world, entity["id"]).json()
    assert generate(alice, draft).status_code == 200
    assert adopt(alice, draft, "entity_image").status_code == 200
    assert alice.client.post(f"/api/assistant/images/drafts/{draft['id']}/discard", headers=alice.headers, json={}).status_code == 409
    assert alice.client.delete(f"/api/worlds/{world['id']}", headers=alice.headers).status_code == 204
    with SessionLocal() as db:
        assert db.query(AiImageDraft).count() == 0


# Additional state, failure and request-boundary contracts for the final report.
@pytest.mark.parametrize("status", ["generating", "saved"])
@pytest.mark.parametrize("operation", ["save", "discard"])
def test_retained_or_active_image_cannot_be_saved_or_discarded(alice, world_with_type, status, operation):
    world, _ = world_with_type
    draft = prepare(alice, world).json()
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        row.status, row.generation_started_at = status, datetime.now(timezone.utc)
        db.commit()
    response = alice.client.post(f"/api/assistant/images/drafts/{draft['id']}/{operation}", headers=alice.headers, json={})
    assert response.status_code == 409, response.text
    with SessionLocal() as db:
        assert db.get(AiImageDraft, draft["id"]).status == status


def test_foreign_stop_does_not_delete_the_authors_image_draft(alice, bob, world_with_type):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = prepare(bob, world).json()
    response = alice.client.post(f"/api/assistant/images/drafts/{draft['id']}/stop", headers=alice.headers, json={})
    assert response.status_code == 404
    with SessionLocal() as db:
        assert db.get(AiImageDraft, draft["id"]).requested_by_id == bob.id


@pytest.mark.parametrize("status", ["generating", "saved", "legacy"])
def test_stream_retry_rejects_applied_active_or_legacy_draft(alice, world_with_type, status, provider):
    world, _ = world_with_type
    draft = prepare(alice, world).json()
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        if status == "legacy":
            row.visual_brief_json = {"scene": "Old workflow"}
        else:
            row.status, row.generation_started_at = status, datetime.now(timezone.utc)
        db.commit()
    response = alice.client.post(f"/api/assistant/images/drafts/{draft['id']}/generate/stream", headers=alice.headers, json={})
    assert response.status_code == 409
    assert provider["image"] == []


def test_unknown_generation_error_resets_draft_and_retains_inputs(alice, world_with_type, monkeypatch):
    world, _ = world_with_type
    draft = prepare(alice, world).json()
    def broken(*args):
        raise RuntimeError("internal provider problem")
    monkeypatch.setattr(image_provider, "generate_image", broken)
    with pytest.raises(RuntimeError, match="internal provider problem"):
        generate(alice, draft)
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        assert row.status == "prepared" and row.output_bytes is None
        assert row.prompt == draft["prompt"]
        assert "internal provider problem" not in row.error_message


def test_superseded_generation_does_not_overwrite_newer_draft_state(alice, world_with_type, monkeypatch):
    world, _ = world_with_type
    draft = prepare(alice, world).json()
    def superseded(*args):
        with SessionLocal() as db:
            row = db.get(AiImageDraft, draft["id"])
            row.status = "prepared"
            db.commit()
        return PNG, "image/png"
    monkeypatch.setattr(image_provider, "generate_image", superseded)
    assert generate(alice, draft).status_code == 409
    with SessionLocal() as db:
        row = db.get(AiImageDraft, draft["id"])
        assert row.status == "prepared" and row.output_bytes is None


def test_failed_crop_cannot_create_resources_or_change_current_image(alice, world_with_type, entity, monkeypatch):
    world, _ = world_with_type
    draft = prepare(alice, world, entity["id"]).json()
    assert generate(alice, draft).status_code == 200
    def broken(*args):
        raise image_provider.ProviderError("Could not decode crop")
    monkeypatch.setattr(image_provider, "crop_profile_image", broken)
    response = alice.client.post(f"/api/assistant/images/drafts/{draft['id']}/adopt", headers=alice.headers,
        json={"destination": "entity_profile", "crop": {"x": 0, "y": 0, "size": 1}})
    assert response.status_code == 422
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 0
        assert db.get(Entity, entity["id"]).display_image is None
        assert db.get(AiImageDraft, draft["id"]).adoption_json is None


@pytest.mark.parametrize("large", ["index", "cover", "entity"])
def test_oversized_context_is_rejected_without_generation(alice, world_with_type, entity, provider, monkeypatch, large):
    world, _ = world_with_type
    monkeypatch.setattr(image_provider.settings, "context_bytes", 6000)
    with SessionLocal() as db:
        if large == "entity":
            db.get(Entity, entity["id"]).body = "x"*12000
        else:
            db.get(World, world["id"]).summary = "x"*(500001 if large == "index" else 12000)
        db.commit()
    response = prepare(alice, world, entity["id"] if large == "entity" else None)
    assert response.status_code == (413 if large == "index" else 422), response.text
    assert provider["brief"] == [] and provider["image"] == []
    with SessionLocal() as db:
        assert db.query(AiImageDraft).count() == 0


def test_prepare_provider_failure_does_not_retain_partial_draft(alice, world_with_type, monkeypatch):
    world, _ = world_with_type
    def broken(*args):
        raise image_provider.ProviderError("Provider configuration unavailable")
    monkeypatch.setattr(image_provider, "prepare_brief", broken)
    assert prepare(alice, world).status_code == 503
    with SessionLocal() as db:
        assert db.query(AiImageDraft).count() == 0


def test_stream_rejects_foreign_references_before_returning_events(alice, world_with_type):
    world, _ = world_with_type
    response = alice.client.post("/api/assistant/images/generate/stream", headers=alice.headers, json={
        "world_id": world["id"], "target_kind": "world_cover", "entity_id": None, "reference_ids": [str(uuid4())],
        "prompt": "A city", "style": "painterly", "aspect_ratio": "16:9", "generation_id": str(uuid4())})
    assert response.status_code == 400


def test_unexpected_stream_error_returns_safe_message_without_saving(alice, world_with_type, monkeypatch):
    world, _ = world_with_type
    async def broken(*args):
        yield {"type": "status", "message": "Starting"}
        raise RuntimeError("Internal diagnostic detail")
    monkeypatch.setattr(image_provider, "stream_image", broken)
    generation_id = str(uuid4())
    response = alice.client.post("/api/assistant/images/generate/stream", headers=alice.headers, json={
        "world_id": world["id"], "target_kind": "world_cover", "entity_id": None, "reference_ids": [],
        "prompt": "A city", "style": "painterly", "aspect_ratio": "16:9", "generation_id": generation_id})
    assert response.status_code == 200
    events = [json.loads(line) for line in response.text.splitlines()]
    assert events[-1] == {"type": "error", "message": "Image generation could not be completed. No draft was saved."}
    assert "Internal diagnostic detail" not in response.text
    with SessionLocal() as db:
        assert db.get(AiImageDraft, generation_id) is None


def test_image_proposal_rejection_is_idempotent_and_opposite_review_is_denied(alice, bob, world_with_type):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = prepare(bob, world).json()
    assert generate(bob, draft).status_code == 200
    path = f"/api/assistant/images/drafts/{draft['id']}"
    assert bob.client.post(path + "/submit", headers=bob.headers, json={}).status_code == 200
    assert bob.client.post(path + "/submit", headers=bob.headers, json={}).status_code == 200
    assert alice.client.post(path + "/review", headers=alice.headers, json={"decision": "pending"}).status_code == 422
    for _ in range(2):
        response = alice.client.post(path + "/review", headers=alice.headers, json={"decision": "rejected"})
        assert response.status_code == 200 and response.json()["status"] == "rejected"
    assert alice.client.post(path + "/review", headers=alice.headers, json={"decision": "approved"}).status_code == 409
    with SessionLocal() as db:
        assert db.get(World, world["id"]).cover_image_bytes is None


def test_unsubmitted_or_non_conflicting_proposal_cannot_be_resolved(alice, bob, world_with_type):
    world, _ = world_with_type
    member(world, bob, WorldRole.EDITOR)
    draft = prepare(bob, world).json()
    path = f"/api/assistant/images/drafts/{draft['id']}"
    assert alice.client.post(path + "/review", headers=alice.headers, json={"decision": "approved"}).status_code == 404
    assert alice.client.post(path + "/resolve", headers=alice.headers, json={"resolved_snapshot": {}}).status_code == 404
    assert bob.client.post(path + "/submit", headers=bob.headers, json={}).status_code == 409
    assert generate(bob, draft).status_code == 200
    assert bob.client.post(path + "/submit", headers=bob.headers, json={}).status_code == 200
    assert alice.client.post(path + "/resolve", headers=alice.headers, json={"resolved_snapshot": {}}).status_code == 400
