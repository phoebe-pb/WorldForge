from app.db.session import SessionLocal
from app.models import WorldMember, WorldRole, WorldVersion


def create_entity(user, world, entity_type, **overrides):
    payload = {
        "world_id": world["id"],
        "entity_type_id": entity_type["id"],
        "name": overrides.get("name", "Entity"),
        "summary": overrides.get("summary", "Summary"),
        "body": overrides.get("body", ""),
        "attributes": overrides.get("attributes", {}),
    }
    response = user.client.post("/api/entities", headers=user.headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def update_entity(user, entity, entity_type, **overrides):
    payload = {
        "entity_type_id": entity_type["id"],
        "name": overrides.get("name", entity["name"]),
        "summary": overrides.get("summary", entity["summary"]),
        "body": overrides.get("body", entity.get("body", "")),
        "attributes": overrides.get("attributes", entity.get("attributes", {})),
    }
    response = user.client.patch(f"/api/entities/{entity['id']}", headers=user.headers, json=payload)
    assert response.status_code == 200, response.text
    return response.json()


def add_member(world_id, user_id, role):
    with SessionLocal() as db:
        membership = db.query(WorldMember).filter_by(world_id=world_id, user_id=user_id).first()
        if membership:
            membership.role = role
        else:
            db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        db.commit()


def test_detach_version_reference_supports_legacy_no_action_constraint():
    """The service remains safe before the corrective PostgreSQL migration runs."""
    from sqlalchemy import create_engine, event, text
    from sqlalchemy.orm import Session

    from app.models import EntityVersion
    from app.services.world_versions import detach_world_version_change_references

    version_id = "11111111-1111-1111-1111-111111111111"
    change_id = "22222222-2222-2222-2222-222222222222"
    legacy_engine = create_engine("sqlite://")

    @event.listens_for(legacy_engine, "connect")
    def enable_foreign_keys(connection, _record):
        connection.execute("PRAGMA foreign_keys=ON")

    with legacy_engine.begin() as connection:
        connection.execute(text("CREATE TABLE entity_versions (id CHAR(32) PRIMARY KEY)"))
        connection.execute(
            text(
                "CREATE TABLE world_version_changes ("
                "id CHAR(32) PRIMARY KEY, "
                "entity_version_id CHAR(32) REFERENCES entity_versions(id) ON DELETE NO ACTION"
                ")"
            )
        )
        connection.execute(
            text("INSERT INTO entity_versions (id) VALUES (:id)"),
            {"id": version_id.replace("-", "")},
        )
        connection.execute(
            text(
                "INSERT INTO world_version_changes (id, entity_version_id) "
                "VALUES (:id, :version_id)"
            ),
            {"id": change_id.replace("-", ""), "version_id": version_id.replace("-", "")},
        )

    with Session(legacy_engine) as db:
        detach_world_version_change_references(db, entity_version_ids=[version_id])
        assert db.query(EntityVersion).filter(EntityVersion.id == version_id).delete() == 1
        db.commit()

    with legacy_engine.connect() as connection:
        assert connection.scalar(text("SELECT count(*) FROM entity_versions")) == 0
        assert connection.scalar(
            text("SELECT entity_version_id FROM world_version_changes")
        ) is None


def test_world_versions_start_at_initial_and_bump_by_change_level(alice, world_with_type):
    world, entity_type = world_with_type

    initial = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()
    assert initial[0]["version_label"] == "1.0.0"
    assert initial[0]["title"] == "Initial world"

    entity = create_entity(alice, world, entity_type, name="Harry", summary="Wizard")
    after_create = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()
    assert after_create[0]["version_label"] == "1.1.0"
    assert after_create[0]["changes"][0]["change_level"] == "object"

    update_entity(alice, entity, entity_type, summary="Famous wizard")
    after_field_update = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()
    assert after_field_update[0]["version_label"] == "1.1.1"
    assert after_field_update[0]["changes"][0]["field_path"] == "summary"
    assert after_field_update[0]["submitted_by_name"] == "Alice"
    assert after_field_update[0]["approved_by_name"] == "Alice"
    assert after_field_update[0]["committed_at"]

    update_entity(alice, entity, entity_type, name="Harry Potter", summary="Chosen wizard")
    after_object_update = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()
    assert after_object_update[0]["version_label"] == "1.1.2"
    assert after_object_update[0]["change_level"] == "field"
    assert after_object_update[0]["changes"][0]["field_path"] is None


def test_co_owner_can_view_versions_and_editor_cannot_rollback(alice, bob, world_with_type):
    world, entity_type = world_with_type
    add_member(world["id"], bob.id, WorldRole.CO_OWNER)
    create_entity(alice, world, entity_type, name="Location")

    co_owner_versions = bob.client.get(f"/api/worlds/{world['id']}/versions", headers=bob.headers)
    assert co_owner_versions.status_code == 200
    assert co_owner_versions.json()[0]["version_label"] == "1.1.0"

    add_member(world["id"], bob.id, WorldRole.EDITOR)
    version_id = co_owner_versions.json()[0]["id"]
    rollback = bob.client.post(
        f"/api/worlds/{world['id']}/versions/{version_id}/rollback",
        headers=bob.headers,
    )
    assert rollback.status_code == 403


def test_owner_can_rollback_the_whole_world(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, name="Harry", summary="Original")
    target_version = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()[0]
    update_entity(alice, entity, entity_type, summary="Changed")

    rollback = alice.client.post(
        f"/api/worlds/{world['id']}/versions/{target_version['id']}/rollback",
        headers=alice.headers,
    )
    assert rollback.status_code == 200, rollback.text
    restored = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert restored["summary"] == "Original"

    versions = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()
    assert versions[0]["change_level"] == "rollback"
    assert versions[0]["rollback_target_version_id"] == target_version["id"]


def test_owner_cannot_rollback_latest_world_version(alice, world_with_type):
    world, entity_type = world_with_type
    create_entity(alice, world, entity_type, name="Current")
    latest_version = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()[0]

    rollback = alice.client.post(
        f"/api/worlds/{world['id']}/versions/{latest_version['id']}/rollback",
        headers=alice.headers,
    )

    assert rollback.status_code == 400
    assert rollback.json()["detail"] == "The latest world version cannot be rolled back"


def test_existing_object_versions_are_backfilled_into_world_versions(alice, world_with_type):
    world, entity_type = world_with_type
    create_entity(alice, world, entity_type, name="Backfilled", summary="Old row")
    with SessionLocal() as db:
        db.query(WorldVersion).filter(WorldVersion.world_id == world["id"]).delete(synchronize_session=False)
        db.commit()

    versions = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers)

    assert versions.status_code == 200, versions.text
    body = versions.json()
    assert len(body) >= 2
    assert body[-1]["version_label"] == "1.0.0"
    assert any(version["changes"] and version["changes"][0]["target_name"] == "Backfilled" for version in body)


def test_existing_world_versions_are_renumbered_to_current_policy(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, name="Legacy major", summary="Original")
    update_entity(alice, entity, entity_type, summary="Edited")
    with SessionLocal() as db:
        versions = (
            db.query(WorldVersion)
            .filter(WorldVersion.world_id == world["id"])
            .all()
        )
        created = next(version for version in versions if version.title.startswith("Created entity"))
        updated = next(version for version in versions if version.title.startswith("Updated entity"))
        created.version_major = 10
        created.version_minor = 0
        created.version_patch = 0
        updated.version_major = 10
        updated.version_minor = 0
        updated.version_patch = 1
        db.commit()

    body = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()

    assert [version["version_label"] for version in reversed(body)] == ["1.0.0", "1.1.0", "1.1.1"]
    assert [version["change_level"] for version in reversed(body)] == ["structure", "object", "field"]


def test_rollback_marks_pending_proposals_stale_and_blocks_approval(alice, bob, world_with_type):
    world, entity_type = world_with_type
    add_member(world["id"], bob.id, WorldRole.EDITOR)
    entity = create_entity(alice, world, entity_type, name="Harry", summary="Version A")
    version_a = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()[0]
    update_entity(alice, entity, entity_type, summary="Version B")

    proposal = bob.client.post(
        "/api/proposals/entities",
        headers=bob.headers,
        json={
            "world_id": world["id"],
            "entity_id": entity["id"],
            "entity_type_id": entity_type["id"],
            "name": "Harry",
            "summary": "Proposal based on B",
            "body": "",
            "attributes": {},
            "action_type": "update",
        },
    )
    assert proposal.status_code == 201, proposal.text
    proposal_id = proposal.json()["id"]

    rollback = alice.client.post(
        f"/api/worlds/{world['id']}/versions/{version_a['id']}/rollback",
        headers=alice.headers,
    )
    assert rollback.status_code == 200, rollback.text

    stale_proposal = alice.client.get(f"/api/proposals/entities/{proposal_id}", headers=alice.headers)
    assert stale_proposal.status_code == 200
    assert stale_proposal.json()["status"] == "stale"

    approve = alice.client.post(
        f"/api/proposals/entities/{proposal_id}/review",
        headers=alice.headers,
        json={"decision": "approved"},
    )
    assert approve.status_code == 400
    assert approve.json()["detail"] == "This pull request is stale after rollback and cannot be approved or rejected"
    assert alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()["summary"] == "Version A"
