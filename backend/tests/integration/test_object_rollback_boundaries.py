"""Rejected recovery attempts must not alter canonical content or audit history."""

from uuid import uuid4

import pytest

from app.db.session import SessionLocal
from app.models import EntityVersion


def create_entity(alice, world, entity_type, name):
    result = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"],
        "name": name, "summary": "original",
    })
    assert result.status_code == 201, result.text
    return result.json()


@pytest.mark.parametrize("target", ["missing_entity", "missing_version", "other_entity_version"])
def test_invalid_entity_rollback_target_preserves_both_objects_and_history(alice, world_with_type, target):
    world, entity_type = world_with_type
    first = create_entity(alice, world, entity_type, "First")
    second = create_entity(alice, world, entity_type, "Second")
    versions_path = f"/api/entities/{first['id']}/versions"
    before_history = alice.client.get(versions_path, headers=alice.headers).json()
    before_audit = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()
    entity_id = str(uuid4()) if target == "missing_entity" else first["id"]
    version_id = str(uuid4())
    if target == "other_entity_version":
        version_id = alice.client.get(f"/api/entities/{second['id']}/versions", headers=alice.headers).json()[0]["id"]
    response = alice.client.post(f"/api/entities/{entity_id}/versions/{version_id}/rollback", headers=alice.headers)
    assert response.status_code == 404, response.text
    assert alice.client.get(f"/api/entities/{first['id']}", headers=alice.headers).json() == first
    assert alice.client.get(f"/api/entities/{second['id']}", headers=alice.headers).json() == second
    assert alice.client.get(versions_path, headers=alice.headers).json() == before_history
    assert alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json() == before_audit


@pytest.mark.parametrize("invalid_snapshot", ["missing_type", "foreign_type", "blank_name", "custom_body"])
def test_unusable_historical_snapshot_returns_conflict_without_creating_a_version(alice, world_with_type, invalid_snapshot):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, "Recoverable")
    versions_path = f"/api/entities/{entity['id']}/versions"
    original = alice.client.get(versions_path, headers=alice.headers).json()[0]
    changed = alice.client.patch(f"/api/entities/{entity['id']}", headers=alice.headers, json={
        "entity_type_id": entity_type["id"], "name": entity["name"], "summary": "current",
    })
    assert changed.status_code == 200, changed.text
    current = changed.json()
    snapshot = dict(original["snapshot"])
    if invalid_snapshot == "missing_type":
        snapshot["entity_type_id"] = str(uuid4())
    elif invalid_snapshot == "foreign_type":
        other = alice.create_world(name="Other world")
        snapshot["entity_type_id"] = alice.client.get(f"/api/worlds/{other['id']}/entity-types", headers=alice.headers).json()[0]["id"]
    elif invalid_snapshot == "blank_name":
        snapshot["name"] = "   "
    else:
        custom = alice.client.post(f"/api/worlds/{world['id']}/entity-types", headers=alice.headers, json={"name": "Custom"})
        assert custom.status_code == 201, custom.text
        snapshot["entity_type_id"] = custom.json()["id"]
        snapshot["attributes"] = {}
        snapshot["body"] = "Legacy body not permitted for custom types"
    with SessionLocal() as db:
        version = db.get(EntityVersion, original["id"])
        version.snapshot_json = snapshot
        db.commit()
    before_history = alice.client.get(versions_path, headers=alice.headers).json()
    before_audit = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()

    result = alice.client.post(f"/api/entities/{entity['id']}/versions/{original['id']}/rollback", headers=alice.headers)

    assert result.status_code == 409, result.text
    assert alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json() == current
    assert alice.client.get(versions_path, headers=alice.headers).json() == before_history
    assert alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json() == before_audit
