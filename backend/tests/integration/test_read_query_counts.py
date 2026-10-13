"""Bound database round trips on populated read paths (no external services)."""
from contextlib import contextmanager
import os
from time import perf_counter, sleep

import pytest
from sqlalchemy import event

from app.ai_assistant.routes import world_records
from app.db.session import SessionLocal, engine
from app.models import (
    EditorAccessRequest,
    Entity,
    EntityChangeProposal,
    EntityRelationship,
    EntityResource,
    EntityType,
    Notification,
    ProposalAction,
    RelationshipChangeProposal,
    User,
    WorldInvitation,
    WorldMember,
    WorldRole,
    WorldVersion,
)


@contextmanager
def measured_queries():
    statements = []
    delay = float(os.environ.get("READ_QUERY_DELAY_MS", "0")) / 1000

    def before_execute(conn, cursor, statement, parameters, context, executemany):
        if statement.lstrip().upper().startswith("SELECT"):
            statements.append(statement)
            if delay:
                sleep(delay)

    event.listen(engine, "before_cursor_execute", before_execute)
    started = perf_counter()
    try:
        yield statements
    finally:
        event.remove(engine, "before_cursor_execute", before_execute)
        print(f" {len(statements)} SELECTs, {(perf_counter() - started) * 1000:.1f} ms")


@pytest.mark.parametrize("read_path", ["entities", "workspace", "entity-types", "assistant"])
def test_populated_reads_have_bounded_query_counts(alice, read_path):
    world = alice.create_world()
    world_id = world["id"]
    with SessionLocal() as db:
        types = db.query(EntityType).filter_by(world_id=world_id).all()
        for number in range(20):
            author = User(email=f"author{number}@test.com", username=f"Author {number}", password_hash="unused")
            db.add(author)
            db.flush()
            entity = Entity(world_id=world_id, entity_type_id=types[number % len(types)].id,
                            name=f"Entity {number}", summary="Sample summary",
                            created_by_id=author.id, updated_by_id=author.id)
            db.add(entity)
            db.flush()
            db.add(EntityResource(entity_id=entity.id, uploaded_by_id=author.id,
                                  resource_url=f"/synthetic-images/{number}.png",
                                  mime_type="image/png", content_bytes=b"synthetic-image-bytes",
                                  is_profile_image=True))
        db.commit()

    with measured_queries() as statements:
        if read_path == "assistant":
            with SessionLocal() as db:
                records = world_records(db, world_id)
                assert len(records) == 21
                assert all(value["schema"] for key, value in records.items() if key.startswith("entity:"))
        else:
            path = f"/api/entities?world_id={world_id}" if read_path == "entities" else f"/api/worlds/{world_id}/{read_path}"
            response = alice.client.get(path, headers=alice.headers)
            assert response.status_code == 200, response.text
            data = response.json()
            if read_path != "entity-types":
                entities = data["entities"] if read_path == "workspace" else data
                assert len(entities) == 20
                assert {entity["created_by_name"] for entity in entities} == {f"Author {i}" for i in range(20)}
                assert {entity["display_image"] for entity in entities} == {f"/synthetic-images/{i}.png" for i in range(20)}
            else:
                assert data and all(item["field_schema"] for item in data)
    # Workspace includes one additional batched image-metadata query. Its
    # ceiling stays constant with 20 distinct authors and 20 image resources.
    ceiling = 9 if read_path == "workspace" else 8
    assert len(statements) <= ceiling, f"{read_path} issued {len(statements)} SELECTs"
    if read_path in {"entities", "workspace"}:
        assert not any("entity_resources.content_bytes" in statement for statement in statements)


@pytest.mark.parametrize("history_size", [0, 20])
def test_entity_delete_has_bounded_queries_with_world_history(alice, world_with_type, history_size):
    world, entity_type = world_with_type
    response = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": entity_type["id"], "name": "Delete target",
    })
    assert response.status_code == 201, response.text
    entity_id = response.json()["id"]
    for number in range(history_size):
        response = alice.client.patch(f"/api/entities/{entity_id}", headers=alice.headers, json={
            "entity_type_id": entity_type["id"], "name": "Delete target", "summary": f"Revision {number}",
        })
        assert response.status_code == 200, response.text

    with measured_queries() as statements:
        response = alice.client.delete(f"/api/entities/{entity_id}", headers=alice.headers)
        assert response.status_code == 204, response.text
    assert len(statements) <= 12, f"Entity delete issued {len(statements)} SELECTs with {history_size} revisions"
    assert alice.client.get(f"/api/entities/{entity_id}", headers=alice.headers).status_code == 404
    with SessionLocal() as db:
        versions = db.query(WorldVersion).filter_by(world_id=world["id"]).all()
        assert len(versions) == history_size + 3
        deletion = next(version for version in versions if version.title == "Deleted entity Delete target")
        assert deletion.snapshot_json["entities"][0]["is_deleted"] is True
        assert deletion.changes[0].after_snapshot_json["is_deleted"] is True


def test_mixed_notification_inbox_has_bounded_query_count(alice):
    world = alice.create_world()
    world_id = world["id"]
    with SessionLocal() as db:
        entity_type = db.query(EntityType).filter_by(world_id=world_id).first()
        requesters = []
        entities = []
        for number in range(10):
            requester = User(
                email=f"notification-user{number}@test.com",
                username=f"Notification User {number}",
                password_hash="unused",
            )
            db.add(requester)
            db.flush()
            requesters.append(requester)
            db.add(WorldMember(world_id=world_id, user_id=requester.id, role=WorldRole.EDITOR))
            entity = Entity(
                world_id=world_id,
                entity_type_id=entity_type.id,
                name=f"Notification Entity {number}",
                created_by_id=requester.id,
                updated_by_id=requester.id,
            )
            db.add(entity)
            db.flush()
            entities.append(entity)

        for number, requester in enumerate(requesters):
            invitation = WorldInvitation(
                world_id=world_id,
                invited_user_id=alice.id,
                invited_by_id=requester.id,
                role=WorldRole.EDITOR,
            )
            editor_request = EditorAccessRequest(
                world_id=world_id,
                requested_by_id=requester.id,
                message=f"Request {number}",
            )
            entity_proposal = EntityChangeProposal(
                world_id=world_id,
                entity_id=entities[number].id,
                submitted_by_id=requester.id,
                action_type=ProposalAction.UPDATE,
                proposed_snapshot_json={"name": f"Proposed Entity {number}"},
            )
            relationship = EntityRelationship(
                world_id=world_id,
                source_entity_id=entities[number].id,
                target_entity_id=entities[(number + 1) % len(entities)].id,
                label=f"Relationship {number}",
                created_by_id=requester.id,
                updated_by_id=requester.id,
            )
            db.add_all([invitation, editor_request, entity_proposal, relationship])
            db.flush()
            relationship_proposal = RelationshipChangeProposal(
                world_id=world_id,
                relationship_id=relationship.id,
                submitted_by_id=requester.id,
                action_type=ProposalAction.UPDATE,
                proposed_snapshot_json={"label": f"Proposed Relationship {number}"},
            )
            db.add(relationship_proposal)
            db.flush()
            db.add_all([
                Notification(
                    user_id=alice.id,
                    world_id=world_id,
                    invitation_id=invitation.id,
                    type="world_invitation",
                    title=f"Invitation {number}",
                ),
                Notification(
                    user_id=alice.id,
                    world_id=world_id,
                    editor_request_id=editor_request.id,
                    type="editor_access_request",
                    title=f"Editor request {number}",
                ),
                Notification(
                    user_id=alice.id,
                    world_id=world_id,
                    entity_proposal_id=entity_proposal.id,
                    type="entity_proposal",
                    title=f"Entity proposal {number}",
                ),
                Notification(
                    user_id=alice.id,
                    world_id=world_id,
                    relationship_proposal_id=relationship_proposal.id,
                    type="relationship_proposal",
                    title=f"Relationship proposal {number}",
                ),
                Notification(
                    user_id=alice.id,
                    world_id=world_id,
                    type="world_update",
                    title=f"World update {number}",
                ),
            ])
        db.commit()

    with measured_queries() as statements:
        response = alice.client.get("/api/notifications", headers=alice.headers)
        assert response.status_code == 200, response.text
        notifications = response.json()

    assert len(notifications) == 50
    assert len(statements) <= 12, f"notification inbox issued {len(statements)} SELECTs"
    by_type = {item["type"]: item for item in notifications}
    assert by_type["world_invitation"]["inviter_name"].startswith("Notification User")
    assert by_type["editor_access_request"]["requester_collaboration_count"] == 1
    assert by_type["entity_proposal"]["proposal_target_name"].startswith("Notification Entity")
    assert by_type["relationship_proposal"]["proposal_target_name"].startswith("Relationship")
