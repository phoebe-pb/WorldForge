"""History/recovery authorization is checked again after membership changes."""

import pytest

from app.db.session import SessionLocal
from app.models import RelationshipVersion, WorldMember, WorldRole


def request_json(user, method, path, **kwargs):
    response = user.client.request(method, path, headers=user.headers, **kwargs)
    assert response.is_success, response.text
    return response.json() if response.status_code != 204 else None


def seed_objects(owner, world=None):
    world = world or owner.create_world(visibility="private_group")
    entity_type = request_json(owner, "GET", f"/api/worlds/{world['id']}/entity-types")[0]
    entities = [request_json(owner, "POST", "/api/entities", json={
        "world_id": world["id"], "entity_type_id": entity_type["id"],
        "name": name, "summary": f"Private {name}",
    }) for name in ("Source", "Neighbour")]
    relationship = request_json(owner, "POST", "/api/relationships", json={
        "world_id": world["id"], "source_entity_id": entities[0]["id"],
        "target_entity_id": entities[1]["id"], "label": "knows",
    })
    return world, entities, relationship


def persisted_state(owner, world, entities, relationship):
    paths = [
        f"/api/worlds/{world['id']}/versions",
        f"/api/worlds/{world['id']}/graph",
        f"/api/entities?world_id={world['id']}&deleted_only=true",
        f"/api/relationships?world_id={world['id']}&deleted_only=true",
        *[f"/api/entities/{entity['id']}/versions" for entity in entities],
        f"/api/relationships/{relationship['id']}/versions",
    ]
    return {path: request_json(owner, "GET", path) for path in paths}


@pytest.mark.parametrize("kind", ["entities", "relationships"])
@pytest.mark.parametrize("actor", [
    "guest", "outsider", "other_world_owner", "viewer", "editor",
    "removed_co_owner", "demoted_co_owner",
])
def test_deleted_object_recovery_checks_current_world_role_without_mutating_history(
    alice, bob, kind, actor,
):
    world, entities, relationship = seed_objects(alice)
    target = entities[0] if kind == "entities" else relationship
    path = f"/api/{kind}/{target['id']}"
    version = request_json(alice, "GET", f"{path}/versions")[0]
    request_json(alice, "DELETE", path)
    if actor == "other_world_owner":
        bob.create_world(name="Unrelated ownership")
    elif actor in {"viewer", "editor", "removed_co_owner", "demoted_co_owner"}:
        with SessionLocal() as db:
            member = WorldMember(world_id=world["id"], user_id=bob.id,
                                 role=WorldRole.CO_OWNER if actor.endswith("co_owner") else WorldRole(actor))
            db.add(member)
            db.commit()
        # The same token could read history before revocation; it must not
        # retain authority after a later membership change.
        assert bob.client.get(f"{path}/versions", headers=bob.headers).status_code == 200
        if actor.endswith("co_owner"):
            updated = request_json(alice, "PUT", f"/api/worlds/{world['id']}/access", json={
                "visibility": "private_group", "co_owner_emails": [], "viewer_emails": [],
                "editor_emails": [bob.email] if actor == "demoted_co_owner" else [],
            })
            assert updated["id"] == world["id"]
    before = persisted_state(alice, world, entities, relationship)
    headers = {} if actor == "guest" else bob.headers
    history = bob.client.get(f"{path}/versions", headers=headers)
    listing = bob.client.get(f"/api/{kind}?world_id={world['id']}&deleted_only=true", headers=headers)
    can_read = actor in {"viewer", "editor", "demoted_co_owner"}
    expected = 200 if can_read else 401 if actor == "guest" else 403
    assert history.status_code == expected, history.text
    assert listing.status_code == expected, listing.text
    if can_read:
        assert history.json() == before[f"{path}/versions"]
        assert listing.json() == before[f"/api/{kind}?world_id={world['id']}&deleted_only=true"]
    else:
        assert "Private Source" not in history.text
    denied = bob.client.post(f"{path}/versions/{version['id']}/rollback", headers=headers)
    assert denied.status_code == (401 if actor == "guest" else 403), denied.text
    assert persisted_state(alice, world, entities, relationship) == before


@pytest.mark.parametrize("kind", ["entities", "relationships"])
def test_foreign_world_version_cannot_be_used_even_by_owner_of_both_worlds(alice, kind):
    first = seed_objects(alice)
    second = seed_objects(alice)
    before = [persisted_state(alice, *objects) for objects in (first, second)]
    target = first[1][0] if kind == "entities" else first[2]
    foreign = second[1][0] if kind == "entities" else second[2]
    version = request_json(alice, "GET", f"/api/{kind}/{foreign['id']}/versions")[0]
    rejected = alice.client.post(
        f"/api/{kind}/{target['id']}/versions/{version['id']}/rollback", headers=alice.headers,
    )
    assert rejected.status_code == 404, rejected.text
    assert [persisted_state(alice, *objects) for objects in (first, second)] == before


@pytest.mark.parametrize("invalid", ["blank_label", "self_link", "foreign_endpoint", "duplicate"])
def test_invalid_relationship_recovery_keeps_current_content_and_all_audit_entries(alice, invalid):
    world, entities, relationship = seed_objects(alice)
    path = f"/api/relationships/{relationship['id']}"
    original = request_json(alice, "GET", f"{path}/versions")[0]
    request_json(alice, "PATCH", path, json={"label": "trusts", "description": "Current"})
    snapshot = dict(original["snapshot"])
    expected = 400
    if invalid == "blank_label":
        snapshot["label"] = "   "
        expected = 409
    elif invalid == "self_link":
        snapshot["target_entity_id"] = snapshot["source_entity_id"]
    elif invalid == "foreign_endpoint":
        other = seed_objects(alice)
        snapshot["target_entity_id"] = other[1][0]["id"]
    else:
        request_json(alice, "POST", "/api/relationships", json={
            "world_id": world["id"], "source_entity_id": entities[0]["id"],
            "target_entity_id": entities[1]["id"], "label": "KNOWS",
        })
        expected = 409
    with SessionLocal() as db:
        db.get(RelationshipVersion, original["id"]).snapshot_json = snapshot
        db.commit()
    current = request_json(alice, "GET", path)
    before = persisted_state(alice, world, entities, relationship)
    response = alice.client.post(f"{path}/versions/{original['id']}/rollback", headers=alice.headers)
    assert response.status_code == expected, response.text
    assert request_json(alice, "GET", path) == current
    assert persisted_state(alice, world, entities, relationship) == before
