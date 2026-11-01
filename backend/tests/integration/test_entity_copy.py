import pytest

from test_entity_resources import ONE_PIXEL_PNG
from test_entities import add_member
from app.models import WorldRole


@pytest.mark.parametrize("proposal", [False, True])
def test_copy_preserves_content_and_independent_images(alice, bob, world_with_type, proposal):
    world, entity_type = world_with_type
    fields = dict(world_id=world["id"], entity_type_id=entity_type["id"],
                  name="Original", summary="Summary", body="Full body", attributes={})
    original = alice.client.post("/api/entities", headers=alice.headers, json=fields).json()
    uploaded = alice.client.post(f"/api/entities/{original['id']}/resources", headers=alice.headers,
        files={"file": ("portrait.png", ONE_PIXEL_PNG, "image/png")},
        data={"title": "Portrait", "caption": "Keep caption", "is_profile_image": "true"})
    assert uploaded.status_code == 201, uploaded.text
    payload = {**fields, "name": "Copy of Original", "copy_source_entity_id": original["id"]}
    if proposal:
        add_member(world["id"], bob.id, WorldRole.EDITOR)
        submitted = bob.client.post("/api/proposals/entities", headers=bob.headers,
                                    json={**payload, "action_type": "create"})
        assert submitted.status_code == 201, submitted.text
        reviewed = alice.client.post(f"/api/proposals/entities/{submitted.json()['id']}/review",
                                      headers=alice.headers, json={"decision": "approved"})
        assert reviewed.status_code == 200, reviewed.text
        copied = alice.client.get(f"/api/entities/{reviewed.json()['entity_id']}", headers=alice.headers).json()
    else:
        response = alice.client.post("/api/entities", headers=alice.headers, json=payload)
        assert response.status_code == 201, response.text
        copied = response.json()
    assert copied["id"] != original["id"]
    assert copied["name"] == "Copy of Original"
    for key in ("summary", "body", "attributes", "entity_type_id", "world_id"):
        assert copied[key] == original[key]
    resources = alice.client.get(f"/api/entities/{copied['id']}/resources", headers=alice.headers).json()
    assert len(resources) == 1
    resource = resources[0]
    assert resource["id"] != uploaded.json()["id"]
    for key in ("title", "caption", "original_filename", "mime_type", "file_size", "is_profile_image", "display_order"):
        assert resource[key] == uploaded.json()[key]
    assert f"/entities/{copied['id']}/" in copied["display_image"]
    for url in (resource["resource_url"], copied["display_image"]):
        content = alice.client.get(f"/api{url}", headers=alice.headers)
        assert content.status_code == 200
        assert content.content == ONE_PIXEL_PNG


def test_copy_cannot_read_resources_from_another_world(alice, world_with_type):
    world, entity_type = world_with_type
    source = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Original"}).json()
    other = alice.create_world(name="Other")
    other_type = alice.client.get(f"/api/worlds/{other['id']}/entity-types", headers=alice.headers).json()[0]
    response = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": other["id"], "entity_type_id": other_type["id"],
        "name": "Copy of Original", "copy_source_entity_id": source["id"]})
    assert response.status_code == 404
