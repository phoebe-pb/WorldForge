"""Image workflow tests use isolated SQLite and never call paid providers."""
from datetime import datetime, timezone, timedelta
from io import BytesIO

import pytest
from PIL import Image

from app.ai_assistant import image_provider
from app.db.session import SessionLocal
from app.models import AiGeneration, AiImageDraft, Entity, EntityResource, World, WorldMember, WorldRole

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


@pytest.fixture(autouse=True)
def provider(monkeypatch):
    calls = {"brief": [], "image": []}
    monkeypatch.setattr("app.ai_assistant.providers.embed", lambda texts, query=False: [[1.0] + [0.0] * 767 for _ in texts])
    def brief(context, request):
        calls["brief"].append((context, request))
        return {"scene": "A silver-haired guardian at dusk", "established_facts": [],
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
            entity["summary"], entity["body"], entity["attributes"], entity["current_version"])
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


def test_image_proposal_rejects_stale_sources_and_can_be_rejected(alice, bob, world_with_type, entity):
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
    assert stale.json()["status"] == "conflict" and stale.json()["conflicting_fields"] == ["image"]
    rejected = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "rejected"})
    assert rejected.status_code == 200 and rejected.json()["status"] == "rejected"
    assert bob.client.get(f"/api/worlds/{world['id']}/proposals", headers=bob.headers).json()[0]["status"] == "rejected"
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 0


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
        assert db.query(EntityResource).count() == 0
        assert db.get(AiImageDraft, draft["id"]).context_snapshot_json["records"] == conflict["base_snapshot"]["records"]
    approved = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"})
    assert approved.status_code == 200 and approved.json()["status"] == "approved", approved.text
    assert bob.client.get("/api/assistant/images/drafts", params={"world_id": world["id"]}, headers=bob.headers).json() == []
    assert alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"}).json() == approved.json()
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == (1 if not cover and choice == "proposal" else 0)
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
    # A completed image may be submitted after its source changed; it enters
    # the same review/resolution path instead of being lost to a 409.
    with SessionLocal() as db:
        db.get(Entity, entity["id"]).summary = "Changed before submission"
        db.commit()
    assert bob.client.post(f"{path}/submit", headers=bob.headers, json={}).status_code == 200
    conflict = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"}).json()
    def resolution(row):
        return {"resolved_snapshot": {"image": row["proposed_snapshot"]["image"], "resolution_base_image": row["current_snapshot"]["image"]}}
    with SessionLocal() as db:
        db.get(Entity, entity["id"]).summary = "Changed during resolution"
        db.commit()
    assert alice.client.post(f"{path}/resolve", headers=alice.headers, json=resolution(conflict)).status_code == 409
    latest = alice.client.get(f"/api/worlds/{world['id']}/proposals", headers=alice.headers).json()[0]
    assert alice.client.post(f"{path}/resolve", headers=alice.headers, json=resolution(latest)).json()["status"] == "resolved"
    with SessionLocal() as db:
        db.get(Entity, entity["id"]).summary = "Changed after resolution"
        db.commit()
    retry = alice.client.post(f"{path}/review", headers=alice.headers, json={"decision": "approved"})
    assert retry.status_code == 200 and retry.json()["status"] == "conflict"
    assert retry.json()["resolved_snapshot"] is None
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 0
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
    assert current["profiles"] and current["profile_url"]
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


def test_conflicts_block_image_generation(alice, world_with_type, monkeypatch, provider):
    world, _ = world_with_type
    monkeypatch.setattr(image_provider, "prepare_brief", lambda context, request: {
        "scene": "Scene", "established_facts": [], "creative_choices": [], "conflicts": ["Magic is forbidden in this world."]})
    draft = prepare(alice, world).json()
    assert generate(alice, draft).status_code == 409
    assert provider["image"] == []


@pytest.mark.parametrize("when", ["before_generation", "before_adoption"])
def test_changed_source_blocks_generation_or_adoption(alice, world_with_type, entity, when):
    world, _ = world_with_type
    draft = prepare(alice, world, entity["id"]).json()
    if when == "before_adoption":
        assert generate(alice, draft).status_code == 200
    with SessionLocal() as db:
        db.get(Entity, entity["id"]).body = "The guardian now wears a red cloak."
        db.commit()
    response = generate(alice, draft) if when == "before_generation" else adopt(alice, draft, "entity_image")
    assert response.status_code == 409
    assert f"entity:{entity['id']}" in response.json()["detail"]["changed_sources"]


def test_settings_change_during_generation_retains_preview_but_blocks_adoption(alice, world_with_type, entity, monkeypatch):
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
    assert adopt(alice, draft, "entity_image").status_code == 409


def test_new_cover_is_not_silently_overwritten(alice, world_with_type):
    world, _ = world_with_type
    draft = prepare(alice, world).json()
    assert generate(alice, draft).status_code == 200
    assert alice.client.put(f"/api/worlds/{world['id']}/cover", headers=alice.headers,
        files={"file": ("new.png", PNG, "image/png")}).status_code == 200
    result = adopt(alice, draft, "world_cover")
    assert result.status_code == 409
    assert "cover changed" in result.json()["detail"]


def test_new_profile_is_not_overwritten_by_stale_entity_image(alice, world_with_type, entity):
    world, _ = world_with_type
    draft = prepare(alice, world, entity["id"]).json()
    assert generate(alice, draft).status_code == 200
    assert alice.client.post(f"/api/entities/{entity['id']}/resources", headers=alice.headers,
        data={"is_profile_image": "true"}, files={"file": ("new.png", PNG, "image/png")}).status_code == 201
    assert adopt(alice, draft, "entity_profile").status_code == 409
    assert adopt(alice, draft, "entity_image").status_code == 409
    with SessionLocal() as db:
        assert db.query(EntityResource).count() == 1
        assert db.query(EntityResource).one().is_profile_image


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
