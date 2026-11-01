import json

import pytest
from sqlalchemy import insert, select

from app.db.prune_version_history import cleanup, report
from app.db.session import SessionLocal
from app.models import Entity, EntityVersion, RelationshipVersion, WorldVersion, WorldVersionChange
from app.services.version_retention import version_specs


def create_entity(alice, world, kind, name):
    result = alice.client.post("/api/entities", headers=alice.headers, json={
        "world_id": world["id"], "entity_type_id": kind["id"], "name": name,
    })
    assert result.status_code == 201, result.text
    return result.json()


def test_versions_stay_bounded_and_numbers_keep_increasing(alice, world_with_type):
    world, kind = world_with_type
    entity = create_entity(alice, world, kind, "Keeper")
    labels = []
    for number in range(7):
        result = alice.client.patch(f"/api/entities/{entity['id']}", headers=alice.headers, json={
            "entity_type_id": kind["id"], "name": "Keeper", "summary": f"revision {number}",
        })
        assert result.status_code == 200, result.text
        versions = alice.client.get(f"/api/worlds/{world['id']}/versions", headers=alice.headers).json()
        assert len(versions) <= 3
        labels.append(tuple(map(int, versions[0]["version_label"].split('.'))))
    assert labels == sorted(set(labels))
    history = alice.client.get(f"/api/entities/{entity['id']}/versions", headers=alice.headers).json()
    assert [row["version_no"] for row in history] == [8, 7, 6]
    assert alice.client.delete(f"/api/entities/{entity['id']}", headers=alice.headers).status_code == 204
    with SessionLocal() as db:
        assert db.get(Entity, entity['id']).current_version_no == 9
        assert list(db.scalars(select(EntityVersion.version_no).where(EntityVersion.entity_id == entity['id']).order_by(EntityVersion.version_no.desc()))) == [9, 8, 7]
        assert all(not item['excess_versions'] for item in report(db).values())


def test_relationship_delete_and_rollback_obey_limit(alice, world_with_type):
    world, kind = world_with_type
    first = create_entity(alice, world, kind, "First")
    second = create_entity(alice, world, kind, "Second")
    result = alice.client.post('/api/relationships', headers=alice.headers, json={
        'world_id': world['id'], 'source_entity_id': first['id'], 'target_entity_id': second['id'], 'label': 'knows',
    })
    assert result.status_code == 201
    path = '/api/relationships/' + result.json()['id']
    for number in range(4):
        assert alice.client.patch(path, headers=alice.headers, json={'label': 'knows', 'description': str(number)}).status_code == 200
    history = alice.client.get(path + '/versions', headers=alice.headers).json()
    assert [row['version_no'] for row in history] == [5, 4, 3]
    assert alice.client.post(path + '/versions/' + history[-1]['id'] + '/rollback', headers=alice.headers).status_code == 200
    assert alice.client.delete(path, headers=alice.headers).status_code == 204
    with SessionLocal() as db:
        assert list(db.scalars(select(RelationshipVersion.version_no).where(RelationshipVersion.relationship_id == result.json()['id']).order_by(RelationshipVersion.version_no.desc()))) == [7, 6, 5]


def test_cleanup_backs_up_legacy_history_and_detaches_references(alice, world_with_type, tmp_path):
    world, kind = world_with_type
    entity = create_entity(alice, world, kind, 'Legacy')
    with SessionLocal() as db:
        original = db.scalar(select(EntityVersion).where(EntityVersion.entity_id == entity['id']))
        original_id = original.id
        # Core inserts simulate old histories written before the retention rule.
        for number in range(2, 7):
            db.execute(insert(EntityVersion.__table__).values(
                entity_id=entity['id'], version_no=number, snapshot_json={'name': 'Legacy'},
                action_type=original.action_type, commit_source=original.commit_source,
                saved_by=alice.id, rollback_target_version_id=original_id,
            ))
        db.commit()
        assert report(db)['entity_versions']['excess_versions'] == 3
        backup = tmp_path / 'history.json'
        result = cleanup(db, backup)
        assert result['deleted']['entity_versions'] == 3
        assert len(json.loads(backup.read_text())['tables']['entity_versions']) == 6
        db.commit()
        assert db.get(Entity, entity['id']).name == 'Legacy'
        assert db.scalar(select(WorldVersionChange).where(WorldVersionChange.target_id == entity['id'])).entity_version_id is None
        assert all(row.rollback_target_version_id is None for row in db.scalars(select(EntityVersion)))
        assert cleanup(db, tmp_path / 'again.json')['deleted']['entity_versions'] == 0
        db.rollback()
        with pytest.raises(FileExistsError):
            cleanup(db, backup)


def test_failed_transaction_does_not_prune_history(alice, world_with_type):
    world, kind = world_with_type
    entity = create_entity(alice, world, kind, 'Rollback transaction')
    with SessionLocal() as db:
        row = db.scalar(select(EntityVersion).where(EntityVersion.entity_id == entity['id']))
        for number in range(2, 6):
            db.add(EntityVersion(entity_id=entity['id'], version_no=number, snapshot_json={},
                action_type=row.action_type, commit_source=row.commit_source, saved_by_id=alice.id))
        db.flush()
        db.rollback()
        db.commit()
        assert list(db.scalars(select(EntityVersion.version_no).where(EntityVersion.entity_id == entity['id']))) == [1]
