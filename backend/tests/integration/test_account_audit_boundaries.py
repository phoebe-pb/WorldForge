"""Database race handling and attributable audit/profile activity."""
from datetime import datetime, timedelta, timezone

from sqlalchemy.exc import IntegrityError

from app.db.session import SessionLocal, get_db
from app.main import app
from app.models import (CommitSource, EntityChangeProposal, EntityRelationship, ProposalAction,
                        RelationshipChangeProposal, RelationshipVersion, User, WorldVersionChange,
                        WorldVersionChangeLevel)
from app.services.world_versions import (create_world_version, detach_world_version_change_references,
                                         normalize_world_version_numbers)


def test_registration_database_race_returns_conflict_and_rolls_back(client, monkeypatch):
    with SessionLocal() as db:
        def failed_flush(*args, **kwargs):
            raise IntegrityError("INSERT users", {}, Exception("Duplicate email"))
        monkeypatch.setattr(db, "flush", failed_flush)
        def override():
            yield db
        app.dependency_overrides[get_db] = override
        try:
            response = client.post("/api/auth/register", json={"email": "race@test.com", "display_name": "Race", "password": "Password123"})
            assert response.status_code == 409
            assert not db.new
            assert db.query(User).filter_by(email="race@test.com").count() == 0
        finally:
            app.dependency_overrides.pop(get_db, None)


def make_relationship(alice, world, entity_type):
    entities = []
    for name in ["Source", "Target"]:
        response = alice.client.post("/api/entities", headers=alice.headers,
            json={"world_id": world["id"], "entity_type_id": entity_type["id"], "name": name, "summary": "Summary"})
        assert response.status_code == 201, response.text
        entities.append(response.json())
    response = alice.client.post("/api/relationships", headers=alice.headers,
        json={"world_id": world["id"], "source_entity_id": entities[0]["id"], "target_entity_id": entities[1]["id"], "label": "guards", "description": "Gate"})
    assert response.status_code == 201, response.text
    return response.json()


def test_profile_includes_relationship_commits_and_both_proposal_kinds(alice, bob, world_with_type):
    world, entity_type = world_with_type
    make_relationship(alice, world, entity_type)
    with SessionLocal() as db:
        db.add(EntityChangeProposal(world_id=world["id"], submitted_by_id=bob.id, action_type=ProposalAction.CREATE,
            proposed_snapshot_json={"name": "Proposed hero"}, base_snapshot_json={}))
        db.add(RelationshipChangeProposal(world_id=world["id"], submitted_by_id=bob.id, action_type=ProposalAction.CREATE,
            proposed_snapshot_json={}, base_snapshot_json={}))
        db.commit()
    owner_profile = alice.client.get("/api/auth/me/profile", headers=alice.headers).json()
    editor_profile = bob.client.get("/api/auth/me/profile", headers=bob.headers).json()
    assert ("relationship", "guards") in [(row["kind"], row["title"]) for row in owner_profile["recent_activity"]]
    titles = {(row["kind"], row["title"]) for row in editor_profile["recent_activity"]}
    assert ("proposal", "Proposed hero") in titles and ("proposal", "Untitled") in titles
    assert editor_profile["stats"]["proposals"] == 2


def test_pruning_relationship_versions_retains_audit_snapshots(alice, world_with_type):
    world, entity_type = world_with_type
    relation = make_relationship(alice, world, entity_type)
    with SessionLocal() as db:
        version = db.query(RelationshipVersion).filter_by(relationship_id=relation["id"]).one()
        audit = db.query(WorldVersionChange).filter_by(relationship_version_id=version.id).one()
        original = dict(audit.after_snapshot_json)
        detach_world_version_change_references(db, relationship_version_ids=[version.id])
        db.expire(audit)
        assert audit.relationship_version_id is None
        db.delete(version)
        db.flush()
        assert audit.after_snapshot_json == original
        assert db.get(EntityRelationship, relation["id"]) is not None


def test_legacy_audit_normalization_corrects_rollback_and_structure_metadata(alice, world_with_type):
    world, _ = world_with_type
    with SessionLocal() as db:
        rows = []
        for i, action in enumerate([ProposalAction.ROLLBACK, ProposalAction.UPDATE]):
            level = WorldVersionChangeLevel.ROLLBACK if i == 0 else WorldVersionChangeLevel.STRUCTURE
            row = create_world_version(db, world_id=world["id"], title=f"Legacy {i}", commit_source=CommitSource.DIRECT,
                submitted_by_id=alice.id, approved_by_id=alice.id, committed_by_id=alice.id,
                committed_at=datetime.now(timezone.utc) + timedelta(seconds=i+1),
                changes=[{"target_type": "world", "target_id": world["id"], "target_name": world["name"],
                          "action_type": action, "change_level": level, "field_path": "obsolete", "before_snapshot_json": {}, "after_snapshot_json": {}}])
            rows.append(row)
        # Legacy numbering must require migration before metadata is normalized.
        rows[-1].version_patch = 99
        db.flush()
        normalize_world_version_numbers(db, world["id"])
        db.expire_all()
        for row, expected in zip(rows, [WorldVersionChangeLevel.ROLLBACK, WorldVersionChangeLevel.STRUCTURE]):
            assert row.changes[0].change_level == expected
            assert row.changes[0].field_path is None
