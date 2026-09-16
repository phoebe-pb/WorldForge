"""Unit tests for world-version classification and numbering rules."""

from types import SimpleNamespace

import pytest

from app.models import ProposalAction, WorldVersionChangeLevel
from app.services.world_versions import (
    build_entity_change,
    build_relationship_change,
    bump_version_numbers,
    classify_change,
    highest_level,
    levels_for_version,
)


@pytest.mark.parametrize(
    ("action", "expected"),
    [
        (ProposalAction.CREATE, WorldVersionChangeLevel.OBJECT),
        (ProposalAction.DELETE, WorldVersionChangeLevel.OBJECT),
        (ProposalAction.UPDATE, WorldVersionChangeLevel.FIELD),
    ],
)
def test_change_classification_distinguishes_object_lifecycle_from_field_updates(action, expected):
    assert classify_change(action, before_snapshot={}, after_snapshot={}) == expected


@pytest.mark.parametrize(
    ("levels", "expected"),
    [
        ({WorldVersionChangeLevel.FIELD}, (2, 4, 8)),
        ({WorldVersionChangeLevel.OBJECT}, (2, 5, 0)),
        ({WorldVersionChangeLevel.STRUCTURE}, (3, 0, 0)),
        ({WorldVersionChangeLevel.ROLLBACK}, (3, 0, 0)),
        (
            {WorldVersionChangeLevel.OBJECT, WorldVersionChangeLevel.FIELD},
            (2, 5, 1),
        ),
    ],
)
def test_version_numbers_follow_the_change_levels(levels, expected):
    assert bump_version_numbers(2, 4, 7, levels) == expected


def test_version_level_uses_rollback_then_structure_then_object_then_field_priority():
    all_levels = {
        WorldVersionChangeLevel.FIELD,
        WorldVersionChangeLevel.OBJECT,
        WorldVersionChangeLevel.STRUCTURE,
        WorldVersionChangeLevel.ROLLBACK,
    }

    assert highest_level(all_levels) == WorldVersionChangeLevel.ROLLBACK
    assert highest_level(all_levels - {WorldVersionChangeLevel.ROLLBACK}) == WorldVersionChangeLevel.STRUCTURE
    assert highest_level({WorldVersionChangeLevel.OBJECT, WorldVersionChangeLevel.FIELD}) == WorldVersionChangeLevel.OBJECT


def test_version_without_changes_is_a_structure_change_and_rollback_target_overrides_changes():
    initial = SimpleNamespace(rollback_target_version_id=None, changes=[])
    rollback = SimpleNamespace(
        rollback_target_version_id="version-1",
        changes=[SimpleNamespace(action_type=ProposalAction.UPDATE)],
    )

    assert levels_for_version(initial) == {WorldVersionChangeLevel.STRUCTURE}
    assert levels_for_version(rollback) == {WorldVersionChangeLevel.ROLLBACK}


def test_a_rollback_action_change_forces_the_rollback_level_on_its_own():
    """rollback_target_version_id is always set on the version carrying a
    ROLLBACK-action change in every current call site, so levels_for_version
    normally short-circuits on that field before ever inspecting the change
    itself (see the test above). This covers that per-change check directly,
    guarding it in case a rollback change is ever recorded without the
    version-level link being set."""
    version = SimpleNamespace(
        rollback_target_version_id=None,
        changes=[
            SimpleNamespace(
                action_type=ProposalAction.ROLLBACK,
                target_type="world",
                change_level=WorldVersionChangeLevel.ROLLBACK,
            )
        ],
    )

    assert levels_for_version(version) == {WorldVersionChangeLevel.ROLLBACK}


def test_a_world_level_structure_change_is_classified_as_structure():
    """No code path builds a target_type='world' change with change_level
    STRUCTURE today (the only world-targeted change is the ROLLBACK one
    above); this guards the branch for a plausible future world-level
    structural event, such as a tracked rename or visibility change."""
    version = SimpleNamespace(
        rollback_target_version_id=None,
        changes=[
            SimpleNamespace(
                action_type=ProposalAction.UPDATE,
                target_type="world",
                change_level=WorldVersionChangeLevel.STRUCTURE,
            )
        ],
    )

    assert levels_for_version(version) == {WorldVersionChangeLevel.STRUCTURE}


def test_highest_level_of_an_empty_set_defaults_to_field():
    assert highest_level(set()) == WorldVersionChangeLevel.FIELD


def test_version_collects_object_and_field_levels_from_multiple_changes():
    version = SimpleNamespace(
        rollback_target_version_id=None,
        changes=[
            SimpleNamespace(
                action_type=ProposalAction.CREATE,
                target_type="entity",
                change_level=WorldVersionChangeLevel.OBJECT,
            ),
            SimpleNamespace(
                action_type=ProposalAction.UPDATE,
                target_type="relationship",
                change_level=WorldVersionChangeLevel.FIELD,
            ),
        ],
    )

    assert levels_for_version(version) == {
        WorldVersionChangeLevel.OBJECT,
        WorldVersionChangeLevel.FIELD,
    }


@pytest.mark.parametrize(
    ("builder", "id_keyword", "version_keyword", "target_type"),
    [
        (build_entity_change, "entity_id", "entity_version_id", "entity"),
        (
            build_relationship_change,
            "relationship_id",
            "relationship_version_id",
            "relationship",
        ),
    ],
)
def test_single_field_update_records_the_changed_field_path(
    builder, id_keyword, version_keyword, target_type
):
    change = builder(
        action_type=ProposalAction.UPDATE,
        target_name="Target",
        before_snapshot={"name": "Old", "summary": "Same"},
        after_snapshot={"name": "New", "summary": "Same"},
        **{id_keyword: "target-1", version_keyword: "version-1"},
    )

    assert change["target_type"] == target_type
    assert change["target_id"] == "target-1"
    assert change["change_level"] == WorldVersionChangeLevel.FIELD
    assert change["field_path"] == "name"
    assert change[version_keyword] == "version-1"


def test_multi_field_update_does_not_claim_a_single_field_path():
    change = build_entity_change(
        action_type=ProposalAction.UPDATE,
        entity_id="entity-1",
        target_name="Entity",
        before_snapshot={"name": "Old", "summary": "Old"},
        after_snapshot={"name": "New", "summary": "New"},
    )

    assert change["change_level"] == WorldVersionChangeLevel.FIELD
    assert change["field_path"] is None


@pytest.mark.parametrize("action", [ProposalAction.CREATE, ProposalAction.DELETE])
def test_object_lifecycle_change_never_records_a_field_path(action):
    change = build_relationship_change(
        action_type=action,
        relationship_id="relationship-1",
        target_name="knows",
        before_snapshot=None if action == ProposalAction.CREATE else {"label": "knows"},
        after_snapshot={"label": "knows"} if action == ProposalAction.CREATE else None,
    )

    assert change["change_level"] == WorldVersionChangeLevel.OBJECT
    assert change["field_path"] is None
