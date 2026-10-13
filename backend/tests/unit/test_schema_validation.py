"""Unit tests for public request-validation rules."""

import pytest
from pydantic import ValidationError

from app.models import ProposalAction, ProposalStatus
from app.schemas import (
    EntityCreate,
    EntityProposalCreate,
    EntityTypeCreate,
    ProposalReview,
    RelationshipCreate,
    RelationshipProposalCreate,
    RelationshipUpdate,
    WorldCreate,
)


def test_world_name_is_trimmed_before_it_enters_the_domain():
    payload = WorldCreate(name="  Middle Earth  ", description="A synthetic world")

    assert payload.name == "Middle Earth"


@pytest.mark.parametrize("name", ["", "   ", "\t\n"])
def test_world_name_rejects_blank_input(name):
    with pytest.raises(ValidationError):
        WorldCreate(name=name, description="A synthetic world")


def test_entity_name_is_trimmed_and_keeps_other_fields_unchanged():
    payload = EntityCreate(
        world_id="world-1",
        entity_type_id="type-1",
        name="  Lyra  ",
        summary="Bearer of the alethiometer",
    )

    assert payload.name == "Lyra"
    assert payload.summary == "Bearer of the alethiometer"


@pytest.mark.parametrize("name", ["", "   ", "\n"])
def test_entity_name_rejects_blank_input(name):
    with pytest.raises(ValidationError):
        EntityCreate(world_id="world-1", entity_type_id="type-1", name=name)


def test_relationship_label_collapses_internal_whitespace():
    payload = RelationshipCreate(
        world_id="world-1",
        source_entity_id="entity-1",
        target_entity_id="entity-2",
        label="  sworn   ally\tof  ",
    )

    assert payload.label == "sworn ally of"


@pytest.mark.parametrize("label", ["", "   ", "\t\n"])
def test_relationship_create_and_update_reject_blank_labels(label):
    with pytest.raises(ValidationError):
        RelationshipCreate(
            world_id="world-1",
            source_entity_id="entity-1",
            target_entity_id="entity-2",
            label=label,
        )
    with pytest.raises(ValidationError):
        RelationshipUpdate(label=label)


def test_relationship_label_accepts_exact_maximum_and_rejects_one_more_character():
    accepted = RelationshipCreate(
        world_id="world-1",
        source_entity_id="entity-1",
        target_entity_id="entity-2",
        label="x" * 150,
    )
    assert len(accepted.label) == 150

    with pytest.raises(ValidationError):
        RelationshipCreate(
            world_id="world-1",
            source_entity_id="entity-1",
            target_entity_id="entity-2",
            label="x" * 151,
        )


@pytest.mark.parametrize("decision", [ProposalStatus.APPROVED, ProposalStatus.REJECTED])
def test_proposal_review_accepts_only_final_review_decisions(decision):
    assert ProposalReview(decision=decision).decision == decision


@pytest.mark.parametrize(
    "decision",
    [ProposalStatus.PENDING, ProposalStatus.CONFLICT, ProposalStatus.RESOLVED],
)
def test_proposal_review_rejects_non_final_states(decision):
    with pytest.raises(ValidationError):
        ProposalReview(decision=decision)


def test_entity_and_relationship_proposals_accept_rollback_as_a_change_action():
    entity_proposal = EntityProposalCreate(
        world_id="world-1",
        entity_type_id="type-1",
        name="Entity",
        action_type=ProposalAction.ROLLBACK,
    )
    relationship_proposal = RelationshipProposalCreate(
        world_id="world-1",
        source_entity_id="entity-1",
        target_entity_id="entity-2",
        label="knows",
        action_type=ProposalAction.ROLLBACK,
    )

    assert entity_proposal.action_type == ProposalAction.ROLLBACK
    assert relationship_proposal.action_type == ProposalAction.ROLLBACK


@pytest.mark.parametrize(
    "invalid",
    [
        {"color": "red"},
        {"color": "#12345G"},
        {"display_size": 15},
        {"display_size": 49},
    ],
)
def test_entity_type_rejects_invalid_colour_and_display_size_boundaries(invalid):
    with pytest.raises(ValidationError):
        EntityTypeCreate(name="Creature", **invalid)


def test_entity_type_accepts_valid_colour_and_both_display_size_boundaries():
    assert EntityTypeCreate(name="Small", color="#a1B2c3", display_size=16).display_size == 16
    assert EntityTypeCreate(name="Large", color="#A1B2C3", display_size=48).display_size == 48
