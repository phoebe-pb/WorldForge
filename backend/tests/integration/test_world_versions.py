import pytest

from app.db.session import SessionLocal
from app.models import WorldMember, WorldRole, WorldVersion
from app.services.world_versions import ensure_world_versions_backfilled, normalize_world_version_numbers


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


def create_relationship(user, world, source, target, **overrides):
    payload = {
        "world_id": world["id"],
        "source_entity_id": source["id"],
        "target_entity_id": target["id"],
        "label": overrides.get("label", "knows"),
        "description": overrides.get("description", ""),
    }
    response = user.client.post("/api/relationships", headers=user.headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def rollback_to(user, world, version_id):
    return user.client.post(
        f"/api/worlds/{world['id']}/versions/{version_id}/rollback", headers=user.headers
    )


def latest_version(user, world):
    return user.client.get(f"/api/worlds/{world['id']}/versions", headers=user.headers).json()[0]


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


def test_owner_is_directed_to_object_history_instead_of_whole_world_rollback(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, name="Harry", summary="Original")
    target_version = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()[0]
    update_entity(alice, entity, entity_type, summary="Changed")

    rollback = alice.client.post(
        f"/api/worlds/{world['id']}/versions/{target_version['id']}/rollback",
        headers=alice.headers,
    )
    assert rollback.status_code == 410, rollback.text
    assert "entity or relationship" in rollback.json()["detail"]
    unchanged = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert unchanged["summary"] == "Changed"


def test_latest_world_version_also_refuses_whole_world_rollback(alice, world_with_type):
    world, entity_type = world_with_type
    create_entity(alice, world, entity_type, name="Current")
    latest_version = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()[0]

    rollback = alice.client.post(
        f"/api/worlds/{world['id']}/versions/{latest_version['id']}/rollback",
        headers=alice.headers,
    )

    assert rollback.status_code == 410
    assert "Version History" in rollback.json()["detail"]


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


@pytest.mark.skip(reason="Whole-world rollback was retired in favour of object-scoped recovery")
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


# --- rollback restores/removes objects rather than only reverting fields ----


@pytest.mark.skip(reason="Covered by object-scoped entity and relationship restore tests")
def test_rollback_restores_a_hard_deleted_entity_and_its_relationship(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    target_version = latest_version(alice, world)

    assert alice.client.delete(f"/api/entities/{a['id']}", headers=alice.headers).status_code == 204
    assert alice.client.get(f"/api/entities/{a['id']}", headers=alice.headers).status_code == 404

    rollback = rollback_to(alice, world, target_version["id"])
    assert rollback.status_code == 200, rollback.text

    restored_entity = alice.client.get(f"/api/entities/{a['id']}", headers=alice.headers)
    assert restored_entity.status_code == 200
    assert restored_entity.json()["name"] == "A"
    restored_relationship = alice.client.get(f"/api/relationships/{relationship['id']}", headers=alice.headers)
    assert restored_relationship.status_code == 200
    assert restored_relationship.json()["label"] == "knows"


@pytest.mark.skip(reason="Covered by object-scoped entity restore tests")
def test_rollback_restores_body_text_on_a_recreated_entity(alice, world_with_type):
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, name="A", body="Lore text")
    target_version = latest_version(alice, world)

    assert alice.client.delete(f"/api/entities/{entity['id']}", headers=alice.headers).status_code == 204

    rollback = rollback_to(alice, world, target_version["id"])
    assert rollback.status_code == 200, rollback.text

    restored = alice.client.get(f"/api/entities/{entity['id']}", headers=alice.headers).json()
    assert restored["body"] == "Lore text"


@pytest.mark.skip(reason="Whole-world rollback was retired in favour of object-scoped recovery")
def test_rollback_soft_deletes_objects_created_after_the_target_version(alice, world_with_type):
    world, entity_type = world_with_type
    target_version = latest_version(alice, world)

    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)

    rollback = rollback_to(alice, world, target_version["id"])
    assert rollback.status_code == 200, rollback.text

    assert alice.client.get(f"/api/entities/{a['id']}", headers=alice.headers).status_code == 404
    assert alice.client.get(f"/api/relationships/{relationship['id']}", headers=alice.headers).status_code == 404


@pytest.mark.skip(reason="Covered by object-scoped relationship rollback tests")
def test_rollback_reverts_relationship_fields_in_place(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b, label="knows")
    target_version = latest_version(alice, world)

    alice.client.patch(
        f"/api/relationships/{relationship['id']}", headers=alice.headers, json={"label": "rivals"}
    )

    rollback = rollback_to(alice, world, target_version["id"])
    assert rollback.status_code == 200, rollback.text

    reverted = alice.client.get(f"/api/relationships/{relationship['id']}", headers=alice.headers).json()
    assert reverted["label"] == "knows"


@pytest.mark.skip(reason="New whole-world rollback versions are no longer created")
def test_renumbering_relabels_a_rollback_version_when_repaired(alice, world_with_type):
    """Corrupt the rollback version's numbers the same way
    test_existing_world_versions_are_renumbered_to_current_policy corrupts a
    normal one, forcing normalize_world_version_numbers past its early exit
    and into the repair loop that re-labels each change - including the
    ROLLBACK-action change this version carries."""
    world, entity_type = world_with_type
    entity = create_entity(alice, world, entity_type, name="Harry", summary="Original")
    target_version = latest_version(alice, world)
    update_entity(alice, entity, entity_type, summary="Changed")

    rollback = rollback_to(alice, world, target_version["id"])
    assert rollback.status_code == 200, rollback.text

    with SessionLocal() as db:
        versions = db.query(WorldVersion).filter(WorldVersion.world_id == world["id"]).all()
        rollback_version = next(v for v in versions if v.title.startswith("Rollback to"))
        rollback_version.version_major = 999
        rollback_version.version_minor = 0
        rollback_version.version_patch = 0
        db.commit()

    body = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()

    entry = next(v for v in body if v["title"].startswith("Rollback to"))
    assert entry["change_level"] == "rollback"
    assert entry["changes"][0]["change_level"] == "rollback"
    assert entry["changes"][0]["field_path"] is None


# --- historical backfill covers relationships too, not only entities -------


def test_existing_relationship_versions_are_backfilled_into_world_versions(alice, world_with_type):
    world, entity_type = world_with_type
    a = create_entity(alice, world, entity_type, name="A")
    b = create_entity(alice, world, entity_type, name="B")
    relationship = create_relationship(alice, world, a, b)
    with SessionLocal() as db:
        db.query(WorldVersion).filter(WorldVersion.world_id == world["id"]).delete(synchronize_session=False)
        db.commit()

    versions = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers)

    assert versions.status_code == 200, versions.text
    body = versions.json()
    assert any(
        version["changes"] and version["changes"][0]["target_name"] == relationship["label"]
        for version in body
    )


# --- GET a single world version ---------------------------------------------


def test_get_world_version_returns_the_requested_version(alice, world_with_type):
    world, entity_type = world_with_type
    create_entity(alice, world, entity_type, name="Harry")
    version = latest_version(alice, world)

    response = alice.client.get(
        f"/api/worlds/{world['id']}/versions/{version['id']}", headers=alice.headers
    )

    assert response.status_code == 200, response.text
    assert response.json()["id"] == version["id"]


def test_get_world_version_404s_for_a_version_from_another_world(alice, world_with_type, make_user):
    world, entity_type = world_with_type
    create_entity(alice, world, entity_type, name="Harry")
    version = latest_version(alice, world)
    other_world = alice.create_world(name="Other World")

    response = alice.client.get(
        f"/api/worlds/{other_world['id']}/versions/{version['id']}", headers=alice.headers
    )

    assert response.status_code == 404


def test_rollback_to_an_unknown_version_id_is_404(alice, world_with_type):
    world, _ = world_with_type

    response = rollback_to(alice, world, "does-not-exist")

    assert response.status_code == 404


# --- defensive no-ops on data that shouldn't normally occur -----------------


def test_normalizing_versions_for_a_world_with_no_versions_is_a_no_op():
    with SessionLocal() as db:
        normalize_world_version_numbers(db, "does-not-exist")  # must not raise


def test_backfilling_versions_for_a_nonexistent_world_is_a_no_op():
    with SessionLocal() as db:
        ensure_world_versions_backfilled(db, "does-not-exist")  # must not raise
        assert db.query(WorldVersion).filter(WorldVersion.world_id == "does-not-exist").count() == 0
