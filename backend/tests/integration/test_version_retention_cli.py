"""Exercise the maintenance entry point against disposable test data only."""
from datetime import date, datetime, timezone
from pathlib import Path
import json
import runpy
import sys
from uuid import UUID

import pytest
from pydantic import ValidationError
from sqlalchemy import insert, select

from app.db import prune_version_history as command
from app.db.session import SessionLocal
from app.models import Entity, EntityVersion, ProposalAction, World
from app.schemas import WorldUpdate


@pytest.fixture
def legacy_history(alice, world_with_type):
    world, kind = world_with_type
    response = alice.client.post('/api/entities', headers=alice.headers, json={
        'world_id': world['id'], 'entity_type_id': kind['id'], 'name': 'CLI retention target',
    })
    assert response.status_code == 201
    entity = response.json()
    with SessionLocal() as db:
        original = db.scalar(select(EntityVersion).where(EntityVersion.entity_id == entity['id']))
        # Simulate history saved before the retention rule; ORM writes now prune automatically.
        for number in range(2, 7):
            db.execute(insert(EntityVersion.__table__).values(
                entity_id=entity['id'], version_no=number, snapshot_json={'name': entity['name']},
                action_type=original.action_type, commit_source=original.commit_source,
                saved_by=alice.id, rollback_target_version_id=original.id,
            ))
        db.commit()
    return world, entity


def version_numbers(entity):
    with SessionLocal() as db:
        return list(db.scalars(select(EntityVersion.version_no).where(
            EntityVersion.entity_id == entity['id']).order_by(EntityVersion.version_no.desc())))


def test_module_entry_previews_without_changing_history(monkeypatch, capsys, legacy_history):
    _, entity = legacy_history
    monkeypatch.setattr(sys, 'argv', ['prune_version_history'])
    runpy.run_path(str(Path(command.__file__)), run_name='__main__')
    result = json.loads(capsys.readouterr().out)
    assert result['entity_versions'] == {'objects_over_limit': 1, 'excess_versions': 3}
    assert version_numbers(entity) == [6, 5, 4, 3, 2, 1]


def test_apply_entry_backs_up_then_commits_only_history(monkeypatch, capsys, legacy_history, tmp_path):
    world, entity = legacy_history
    backup = tmp_path / 'recovery' / 'versions.json'
    monkeypatch.setattr(sys, 'argv', ['prune_version_history', '--apply', '--backup', str(backup)])
    command.main()
    result = json.loads(capsys.readouterr().out)
    saved = json.loads(backup.read_text(encoding='utf-8'))
    assert result['deleted']['entity_versions'] == 3
    assert not any(x['excess_versions'] for x in result['after'].values())
    assert saved['format'] == 1 and len(saved['tables']['entity_versions']) == 6
    assert version_numbers(entity) == [6, 5, 4]
    with SessionLocal() as db:
        assert db.get(Entity, entity['id']).name == entity['name']
        assert db.get(World, world['id']).name == world['name']


@pytest.mark.parametrize('arguments', [['--apply'], ['--unknown-option']])
def test_invalid_cli_arguments_never_open_database(monkeypatch, capsys, arguments):
    monkeypatch.setattr(sys, 'argv', ['prune_version_history', *arguments])
    def forbidden_database():
        pytest.fail('Invalid CLI arguments must not open a database')
    monkeypatch.setattr(command, 'SessionLocal', forbidden_database)
    with pytest.raises(SystemExit) as error:
        command.main()
    assert error.value.code == 2
    assert 'error:' in capsys.readouterr().err


def test_apply_refuses_to_overwrite_backup(monkeypatch, legacy_history, tmp_path):
    _, entity = legacy_history
    backup = tmp_path / 'existing.json'
    backup.write_text('preserved recovery copy', encoding='utf-8')
    monkeypatch.setattr(sys, 'argv', ['prune_version_history', '--apply', '--backup', str(backup)])
    with pytest.raises(FileExistsError):
        command.main()
    assert backup.read_text(encoding='utf-8') == 'preserved recovery copy'
    assert version_numbers(entity) == [6, 5, 4, 3, 2, 1]


def test_verification_failure_rolls_back_pruning(monkeypatch, legacy_history, tmp_path):
    _, entity = legacy_history
    actual_report = command.report
    calls = 0
    def report_with_failed_verification(db):
        nonlocal calls
        result = actual_report(db)
        calls += 1
        if calls == 2:
            result['entity_versions']['excess_versions'] = 1
        return result
    monkeypatch.setattr(command, 'report', report_with_failed_verification)
    backup = tmp_path / 'rollback.json'
    monkeypatch.setattr(sys, 'argv', ['prune_version_history', '--apply', '--backup', str(backup)])
    with pytest.raises(RuntimeError, match='Retention verification failed'):
        command.main()
    assert version_numbers(entity) == [6, 5, 4, 3, 2, 1]
    assert len(json.loads(backup.read_text(encoding='utf-8'))['tables']['entity_versions']) == 6


@pytest.mark.parametrize(('value', 'expected'), [
    (ProposalAction.UPDATE, 'update'),
    (date(2026, 11, 1), '2026-11-01'),
    (datetime(2026, 11, 1, tzinfo=timezone.utc), '2026-11-01T00:00:00+00:00'),
    (UUID(int=1), '00000000-0000-0000-0000-000000000001'),
])
def test_backup_serializer_handles_enum_dates_and_identifiers(value, expected):
    assert command.json_value(value) == expected


def test_world_update_rejects_explicit_null_description():
    with pytest.raises(ValidationError, match='World description cannot be null'):
        WorldUpdate(description=None)
