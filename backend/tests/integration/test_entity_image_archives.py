"""Image history restores immutable bytes while retaining current resource records."""
from uuid import uuid4
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.ai_assistant import entity_images, image_proposals
from app.db.session import SessionLocal
from app.models import AiImageDraft, Entity, EntityResource


@pytest.mark.parametrize("missing", ["entity", "archive"])
def test_version_image_missing_records_return_404_without_exposing_bytes(image_state, missing):
    db, entity, resource, user = image_state
    entity_id = entity.id
    db.commit()
    path = f"/api/entities/{'absent' if missing == 'entity' else entity_id}/images/absent/content"
    response = user.client.get(path, headers=user.headers)
    assert response.status_code == 404
    assert response.json()["detail"] == ("Entity not found" if missing == "entity" else "Version image not found")
    assert resource.content_bytes == b"original bytes"


@pytest.fixture
def image_state(alice, world_with_type):
    world, entity_type = world_with_type
    with SessionLocal() as db:
        entity = Entity(world_id=world["id"], entity_type_id=entity_type["id"], name="Guardian", summary="Unchanged lore",
            attributes_json={"age": "0"}, created_by_id=alice.id, updated_by_id=alice.id)
        db.add(entity)
        db.flush()
        resource = EntityResource(entity_id=entity.id, uploaded_by_id=alice.id, resource_url="/legacy/portrait",
            title="Portrait", original_filename="portrait.png", mime_type="image/png", content_bytes=b"original bytes",
            file_size=14, display_order=0, is_profile_image=True)
        db.add(resource)
        db.flush()
        db.expire(entity, ["resources"])
        yield db, entity, resource, alice


def test_existing_resource_is_archived_once_and_lore_is_unchanged(image_state):
    db, entity, resource, user = image_state
    image = entity_images.ensure_archived(db, entity, user.id)
    assert image.startswith(f"/entities/{entity.id}/images/")
    assert entity_images.ensure_archived(db, entity, user.id) == image
    assert db.query(AiImageDraft).count() == 1
    assert db.query(AiImageDraft).one().output_bytes == resource.content_bytes
    assert entity.summary == "Unchanged lore" and entity.attributes["age"] == "0"


@pytest.mark.parametrize("image", [None, ""])
def test_empty_image_selection_clears_profile_without_deleting_resources(image_state, image):
    db, entity, resource, user = image_state
    entity_images.restore_display_image(db, entity, image, user.id)
    assert entity.display_image is None and not resource.is_profile_image
    assert db.query(EntityResource).count() == 1
    assert resource.content_bytes == b"original bytes"


@pytest.mark.parametrize("image", [42, {}, []])
def test_non_string_image_snapshot_is_rejected_without_mutation(image_state, image):
    db, entity, resource, user = image_state
    with pytest.raises(HTTPException) as error:
        entity_images.restore_display_image(db, entity, image, user.id)
    assert error.value.status_code == 422
    assert resource.is_profile_image
    assert db.query(EntityResource).count() == 1


@pytest.mark.parametrize("reason", ["missing", "foreign", "no-metadata", "legacy-missing"])
def test_unavailable_or_foreign_archive_cannot_change_profile(image_state, reason):
    db, entity, resource, user = image_state
    image = entity_images.archive_resource(db, entity, resource, user.id)
    row = db.query(AiImageDraft).one()
    if reason == "missing":
        image = f"/entities/{entity.id}/images/{uuid4()}/content"
    elif reason == "foreign":
        other = Entity(world_id=entity.world_id, entity_type_id=entity.entity_type_id, name="Other", attributes_json={}, created_by_id=user.id, updated_by_id=user.id)
        db.add(other)
        db.flush()
        row.entity_id = other.id
    elif reason == "no-metadata":
        row.context_snapshot_json = {}
    else:
        image = "/missing/resource"
    with pytest.raises(HTTPException) as error:
        entity_images.restore_display_image(db, entity, image, user.id)
    assert error.value.status_code == 409
    assert resource.is_profile_image
    assert entity.display_image == resource.resource_url


def test_legacy_url_is_restored_through_private_immutable_archive(image_state):
    db, entity, resource, user = image_state
    entity_images.restore_display_image(db, entity, resource.resource_url, user.id)
    assert entity.display_image.startswith(f"/entities/{entity.id}/images/")
    assert db.query(EntityResource).count() == 1
    assert resource.is_profile_image


@pytest.mark.parametrize("removed", [True, False])
def test_archived_bytes_survive_resource_deletion_or_replacement(image_state, removed):
    db, entity, original, user = image_state
    image = entity_images.archive_resource(db, entity, original, user.id)
    original_id = original.id
    if removed:
        db.delete(original)
    else:
        original.content_bytes = b"new current bytes"
    db.flush()
    db.expire(entity, ["resources"])
    entity_images.restore_display_image(db, entity, image, user.id)
    db.flush()
    restored = db.query(EntityResource).filter_by(is_profile_image=True).one()
    assert restored.id != original_id
    assert restored.content_bytes == b"original bytes"
    assert restored.resource_url == f"/entities/{entity.id}/resources/{restored.id}/content"
    assert entity.display_image == image
    if not removed:
        assert db.get(EntityResource, original_id).content_bytes == b"new current bytes"
        assert not db.get(EntityResource, original_id).is_profile_image


def test_remote_resource_archive_preserves_url_without_inventing_local_bytes(image_state):
    db, entity, resource, user = image_state
    resource.content_bytes = None
    image = entity_images.archive_resource(db, entity, resource, user.id)
    db.delete(resource)
    db.flush()
    db.expire(entity, ["resources"])
    entity_images.restore_display_image(db, entity, image, user.id)
    db.flush()
    restored = db.query(EntityResource).one()
    assert restored.content_bytes is None and restored.resource_url == "/legacy/portrait"


def test_unknown_world_and_deleted_image_targets_fail_without_drafts(image_state):
    db, entity, resource, user = image_state
    with pytest.raises(HTTPException) as error:
        image_proposals.target_image(db, str(uuid4()), lock=True)
    assert error.value.status_code == 404
    entity.is_deleted = True
    db.flush()
    with pytest.raises(HTTPException) as error:
        image_proposals.image_base(db, SimpleNamespace(world_id=entity.world_id, entity_id=entity.id))
    assert error.value.status_code == 409
    assert db.query(AiImageDraft).count() == 0


def test_explicit_empty_display_selection_overrides_remaining_resources(image_state):
    db, entity, resource, user = image_state
    entity_images.set_display_image(entity, None)
    db.flush()
    state = image_proposals.target_image(db, entity.world_id, entity.id, lock=True)
    assert state["target_available"]
    assert state["resource"] is None and state["image"] == "" and state["content"] is None
    assert db.query(EntityResource).count() == 1
