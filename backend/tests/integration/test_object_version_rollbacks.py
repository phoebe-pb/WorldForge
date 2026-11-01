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
    assert [version["version_no"] for version in updated_versions] == [4, 3, 2]
    assert updated_versions[0]["action_type"] == "rollback"
    assert updated_versions[0]["commit_source"] == "rollback"
    assert updated_versions[0]["rollback_target_version_id"] is None  # target aged out
    assert alice.client.post(
        f"/api/entities/{entity['id']}/versions/{original['id']}/rollback", headers=alice.headers
    ).status_code == 404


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


def test_deleted_entity_and_its_relationship_can_be_restored_from_history(
    alice, world_with_type
):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, "Aragorn")
    target = create_entity(alice, world, entity_type, "Arwen")
    relationship_response = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": "protects",
            "description": "original",
        },
    )
    assert relationship_response.status_code == 201, relationship_response.text
    relationship = relationship_response.json()

    deleted = alice.client.delete(
        f"/api/entities/{source['id']}", headers=alice.headers
    )
    assert deleted.status_code == 204, deleted.text

    active_entities = alice.client.get(
        f"/api/entities?world_id={world['id']}", headers=alice.headers
    ).json()
    deleted_entities = alice.client.get(
        f"/api/entities?world_id={world['id']}&deleted_only=true",
        headers=alice.headers,
    ).json()
    deleted_relationships = alice.client.get(
        f"/api/relationships?world_id={world['id']}&deleted_only=true",
        headers=alice.headers,
    ).json()
    assert source["id"] not in {entity["id"] for entity in active_entities}
    assert deleted_entities[0]["id"] == source["id"]
    assert deleted_entities[0]["is_deleted"] is True
    assert deleted_relationships[0]["id"] == relationship["id"]
    assert deleted_relationships[0]["is_deleted"] is True

    entity_versions = alice.client.get(
        f"/api/entities/{source['id']}/versions", headers=alice.headers
    )
    relationship_versions = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    )
    assert entity_versions.status_code == 200, entity_versions.text
    assert relationship_versions.status_code == 200, relationship_versions.text
    assert entity_versions.json()[0]["action_type"] == "delete"
    assert relationship_versions.json()[0]["action_type"] == "delete"

    entity_target = next(
        version for version in entity_versions.json() if not version["snapshot"].get("is_deleted", False)
    )
    entity_restored = alice.client.post(
        f"/api/entities/{source['id']}/versions/{entity_target['id']}/rollback",
        headers=alice.headers,
    )
    assert entity_restored.status_code == 200, entity_restored.text
    assert entity_restored.json()["is_deleted"] is False

    relationship_target = next(
        version
        for version in relationship_versions.json()
        if not version["snapshot"].get("is_deleted", False)
    )
    relationship_restored = alice.client.post(
        f"/api/relationships/{relationship['id']}/versions/{relationship_target['id']}/rollback",
        headers=alice.headers,
    )
    assert relationship_restored.status_code == 200, relationship_restored.text
    assert relationship_restored.json()["is_deleted"] is False

    active_relationships = alice.client.get(
        f"/api/relationships?world_id={world['id']}", headers=alice.headers
    ).json()
    assert relationship["id"] in {item["id"] for item in active_relationships}


def test_directly_deleted_relationship_can_be_restored(alice, world_with_type):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, "Aragorn")
    target = create_entity(alice, world, entity_type, "Arwen")
    relationship = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": "knows",
            "description": "original",
        },
    ).json()
    deleted = alice.client.delete(
        f"/api/relationships/{relationship['id']}", headers=alice.headers
    )
    assert deleted.status_code == 204, deleted.text

    versions = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    ).json()
    target_version = next(
        version for version in versions if not version["snapshot"].get("is_deleted", False)
    )
    restored = alice.client.post(
        f"/api/relationships/{relationship['id']}/versions/{target_version['id']}/rollback",
        headers=alice.headers,
    )
    assert restored.status_code == 200, restored.text
    assert restored.json()["is_deleted"] is False
    assert restored.json()["current_version"] == 3


def test_legacy_deleted_entity_can_restore_from_its_current_recorded_version(
    alice, world_with_type
):
    from app.db.session import SessionLocal
    from app.models import Entity

    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, "Legacy tower")
    with SessionLocal() as db:
        stored = db.get(Entity, entity["id"])
        stored.is_deleted = True
        db.commit()

    version = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()[0]
    assert version["version_no"] == entity["current_version"]
    assert not version["snapshot"].get("is_deleted", False)

    restored = alice.client.post(
        f"/api/entities/{entity['id']}/versions/{version['id']}/rollback",
        headers=alice.headers,
    )
    assert restored.status_code == 200, restored.text
    assert restored.json()["is_deleted"] is False
    assert restored.json()["current_version"] == entity["current_version"] + 1


def test_legacy_deleted_relationship_can_restore_from_its_current_recorded_version(
    alice, world_with_type
):
    from app.db.session import SessionLocal
    from app.models import EntityRelationship

    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, "Legacy source")
    target = create_entity(alice, world, entity_type, "Legacy target")
    relationship = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": "legacy link",
            "description": "",
        },
    ).json()
    with SessionLocal() as db:
        stored = db.get(EntityRelationship, relationship["id"])
        stored.is_deleted = True
        db.commit()

    version = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    ).json()[0]
    assert version["version_no"] == relationship["current_version"]
    assert not version["snapshot"].get("is_deleted", False)

    restored = alice.client.post(
        f"/api/relationships/{relationship['id']}/versions/{version['id']}/rollback",
        headers=alice.headers,
    )
    assert restored.status_code == 200, restored.text
    assert restored.json()["is_deleted"] is False
    assert restored.json()["current_version"] == relationship["current_version"] + 1


def test_active_objects_still_reject_rollback_to_their_current_version(
    alice, world_with_type
):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, "Current entity")
    entity_version = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()[0]
    entity_response = alice.client.post(
        f"/api/entities/{entity['id']}/versions/{entity_version['id']}/rollback",
        headers=alice.headers,
    )
    assert entity_response.status_code == 400
    assert entity_response.json()["detail"] == "The current entity version cannot be rolled back"

    target = create_entity(alice, world, entity_type, "Current target")
    relationship = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": entity["id"],
            "target_entity_id": target["id"],
            "label": "current link",
            "description": "",
        },
    ).json()
    relationship_version = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    ).json()[0]
    relationship_response = alice.client.post(
        f"/api/relationships/{relationship['id']}/versions/{relationship_version['id']}/rollback",
        headers=alice.headers,
    )
    assert relationship_response.status_code == 400
    assert relationship_response.json()["detail"] == "The current relationship version cannot be rolled back"


def test_editor_entity_rollback_is_reviewed_as_a_proposal(alice, bob, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, "Aragorn", "first")
    original = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()[0]
    current = update_entity(alice, entity, entity_type, "second")
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    response = bob.client.post(
        "/api/proposals/entities",
        headers=bob.headers,
        json={
            "world_id": world["id"],
            "entity_id": entity["id"],
            "entity_type_id": original["snapshot"]["entity_type_id"],
            "name": original["snapshot"]["name"],
            "summary": original["snapshot"]["summary"],
            "body": original["snapshot"].get("body", ""),
            "attributes": original["snapshot"].get("attributes", {}),
            "action_type": "rollback",
        },
    )
    assert response.status_code == 201, response.text
    proposal = response.json()
    assert proposal["status"] == "pending"
    assert proposal["action_type"] == "rollback"
    assert proposal["base_version_no"] == current["current_version"]
    assert proposal["changed_fields"] == ["summary"]

    unchanged = alice.client.get(
        f"/api/entities/{entity['id']}", headers=alice.headers
    ).json()
    assert unchanged["summary"] == "second"

    approved = alice.client.post(
        f"/api/proposals/entities/{proposal['id']}/review",
        headers=alice.headers,
        json={"decision": "approved"},
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "approved"
    restored = alice.client.get(
        f"/api/entities/{entity['id']}", headers=alice.headers
    ).json()
    assert restored["summary"] == "first"
    latest = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()[0]
    assert latest["action_type"] == "rollback"
    assert latest["commit_source"] == "approved_proposal"


def test_editor_relationship_rollback_is_reviewed_as_a_proposal(
    alice, bob, world_with_type
):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, "Aragorn")
    target = create_entity(alice, world, entity_type, "Arwen")
    relationship = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": "knows",
            "description": "first",
        },
    ).json()
    original = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    ).json()[0]
    alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={"label": "trusts", "description": "second"},
    )
    add_member(world["id"], bob.id, WorldRole.EDITOR)

    response = bob.client.post(
        "/api/proposals/relationships",
        headers=bob.headers,
        json={
            "world_id": world["id"],
            "relationship_id": relationship["id"],
            **original["snapshot"],
            "action_type": "rollback",
        },
    )
    assert response.status_code == 201, response.text
    proposal = response.json()
    assert proposal["status"] == "pending"
    assert proposal["action_type"] == "rollback"

    approved = alice.client.post(
        f"/api/proposals/relationships/{proposal['id']}/review",
        headers=alice.headers,
        json={"decision": "approved"},
    )
    assert approved.status_code == 200, approved.text
    restored = alice.client.get(
        f"/api/relationships/{relationship['id']}", headers=alice.headers
    ).json()
    assert restored["label"] == "knows"
    assert restored["description"] == "first"
    latest = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    ).json()[0]
    assert latest["action_type"] == "rollback"
    assert latest["commit_source"] == "approved_proposal"


def test_entity_rollback_rejects_attributes_removed_from_the_current_schema(
    alice, world_with_type
):
    from app.db.session import SessionLocal
    from app.models import EntityType, EntityTypeField

    world, entity_type = world_with_type
    historical_field = next(
        field for field in entity_type["field_schema"] if field not in {"name", "summary"}
    )

    entity_response = alice.client.post(
        "/api/entities",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "entity_type_id": entity_type["id"],
            "name": "Palantir",
            "summary": "first",
            "body": "",
            "attributes": {historical_field: "Historical value"},
        },
    )
    assert entity_response.status_code == 201, entity_response.text
    entity = entity_response.json()
    original = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()[0]
    alice.client.patch(
        f"/api/entities/{entity['id']}",
        headers=alice.headers,
        json={**entity, "summary": "second", "attributes": {historical_field: "Historical value"}},
    )

    with SessionLocal() as db:
        stored_type = db.get(EntityType, entity_type["id"])
        db.query(EntityTypeField).filter(
            EntityTypeField.template_id == stored_type.template_id,
            EntityTypeField.field_key == historical_field,
        ).delete(synchronize_session=False)
        db.commit()

    response = alice.client.post(
        f"/api/entities/{entity['id']}/versions/{original['id']}/rollback",
        headers=alice.headers,
    )
    assert response.status_code == 409
    assert "no longer matches" in response.json()["detail"]
    assert historical_field in response.json()["detail"]


def test_no_op_entity_save_does_not_create_a_duplicate_version(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, "Aragorn", "unchanged")
    before = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()

    response = update_entity(alice, entity, entity_type, "unchanged")
    after = alice.client.get(
        f"/api/entities/{entity['id']}/versions", headers=alice.headers
    ).json()

    assert response["current_version"] == entity["current_version"]
    assert [version["id"] for version in after] == [version["id"] for version in before]


def test_no_op_relationship_save_does_not_create_a_duplicate_version(
    alice, world_with_type
):
    world, entity_type = world_with_type
    source = create_entity(alice, world, entity_type, "Aragorn")
    target = create_entity(alice, world, entity_type, "Arwen")
    relationship = alice.client.post(
        "/api/relationships",
        headers=alice.headers,
        json={
            "world_id": world["id"],
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": "knows",
            "description": "unchanged",
        },
    ).json()
    before = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    ).json()

    response = alice.client.patch(
        f"/api/relationships/{relationship['id']}",
        headers=alice.headers,
        json={
            "source_entity_id": source["id"],
            "target_entity_id": target["id"],
            "label": "knows",
            "description": "unchanged",
        },
    )
    after = alice.client.get(
        f"/api/relationships/{relationship['id']}/versions", headers=alice.headers
    ).json()

    assert response.status_code == 200, response.text
    assert response.json()["current_version"] == relationship["current_version"]
    assert [version["id"] for version in after] == [version["id"] for version in before]
