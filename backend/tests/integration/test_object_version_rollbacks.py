"""Object-scoped history and rollback behaviour."""

from app.models import WorldRole


def add_member(world_id, user_id, role):
    from app.db.session import SessionLocal
    from app.models import WorldMember

    db = SessionLocal()
    try:
        db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        db.commit()
    finally:
        db.close()


def create_entity(user, world, entity_type, name, summary="initial"):
    response = user.client.post(
        "/api/entities",
        headers=user.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": name,
            "summary": summary,
            "body": "",
            "attributes": {},
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def update_entity(user, entity, entity_type, summary):
    response = user.client.patch(
        f"/api/entities/{entity['id']}",
        headers=user.headers,
        json={
            "entity_type_id": entity_type["id"],
            "name": entity["name"],
            "summary": summary,
            "body": "",
            "attributes": {},
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_entity_rollback_creates_a_new_version_without_touching_other_entities(
    alice, world_with_type
):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, "Aragorn")
    other = create_entity(alice, world, entity_type, "Arwen", "unchanged")
    entity = update_entity(alice, entity, entity_type, "second")
    entity = update_entity(alice, entity, entity_type, "third")

    versions = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()
    original = next(version for version in versions if version["version_no"] == 1)
    restored = alice.client.post(
        f"/api/entities/{entity['id']}/versions/{original['id']}/rollback",
        headers=alice.headers,
    )

    assert restored.status_code == 200, restored.text
    assert restored.json()["summary"] == "initial"
    assert restored.json()["current_version"] == 4
    assert alice.client.get(f"/api/entities/{other['id']}", headers=alice.headers).json()[
        "summary"
    ] == "unchanged"
    updated_versions = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()
    assert [version["version_no"] for version in updated_versions] == [4, 3, 2, 1]
    assert updated_versions[0]["action_type"] == "rollback"
    assert updated_versions[0]["commit_source"] == "rollback"
    assert updated_versions[0]["rollback_target_version_id"] == original["id"]


def test_editor_cannot_roll_back_an_entity(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, "Aragorn")
    entity = update_entity(alice, entity, entity_type, "second")
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    versions = bob.client.get(
        f"/api/entities/{entity['id']}/versions", headers=bob.headers
    ).json()

    response = bob.client.post(
        f"/api/entities/{entity['id']}/versions/{versions[-1]['id']}/rollback",
        headers=bob.headers,
    )
    assert response.status_code == 403


def test_relationship_history_and_rollback_are_object_scoped(alice, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, "Aragorn")
    target = create_entity(alice, world, entity_type, "Arwen")
    created = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": "knows",
            "description": "original",
        },
    )
    assert created.status_code == 201, created.text
    relationship = created.json()
    updated = alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "trusts", "description": "updated"},
    )
    assert updated.status_code == 200, updated.text

    versions = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    )
    assert versions.status_code == 200, versions.text
    original = versions.json()[-1]
    restored = alice.client.post(
        f"/api/relationships/{relationship['id']}/versions/{original['id']}/rollback",
        headers=alice.headers,
    )
    assert restored.status_code == 200, restored.text
    assert restored.json()["label"] == "knows"
    assert restored.json()["description"] == "original"
    assert restored.json()["current_version"] == 3
    latest = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    ).json()[0]
    assert latest["action_type"] == "rollback"
    assert latest["rollback_target_version_id"] == original["id"]


def test_relationship_rollback_rejects_a_missing_endpoint(alice, world_with_type):
    from app.db.session import SessionLocal
    from app.models import Entity

    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, "Aragorn")
    target = create_entity(alice, world, entity_type, "Arwen")
    replacement = create_entity(alice, world, entity_type, "Elrond")
    relationship = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": "knows",
            "description": "",
        },
    ).json()
    original = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    ).json()[0]
    alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"target_entity_id": replacement["id"]},
    )
    db = SessionLocal()
    try:
        db.get(Entity, target["id"]).is_deleted = True
        db.commit()
    finally:
        db.close()

    response = alice.client.post(
        f"/api/relationships/{relationship['id']}/versions/{original['id']}/rollback",
        headers=alice.headers,
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Source and target entities must exist"
