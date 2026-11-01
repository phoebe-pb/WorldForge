"""Public validation contracts, including rejection before after-validators run."""
import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.models import ProposalAction
from app.schemas import EntityProposalCreate, EntityRelationshipIntent, RelationshipProposalCreate


@pytest.mark.parametrize("url,expected", [
    ("postgresql://user:secret@localhost/test", "postgresql+psycopg://user:secret@localhost/test"),
    ("postgresql+psycopg://localhost/test", "postgresql+psycopg://localhost/test"),
    ("sqlite:///./unit.db", "sqlite:///./unit.db"),
])
def test_database_driver_normalization_preserves_explicit_drivers(url, expected):
    config = Settings(_env_file=None, database_url=url, secret_key="test-only")
    assert config.database_url == expected


@pytest.mark.parametrize("label,expected", [("  protects   city ", "protects city"), ("\t \n", None)])
def test_relationship_intent_rejects_blank_and_normalizes_visible_label(label, expected):
    if expected is None:
        with pytest.raises(ValidationError, match="Relationship label is required"):
            EntityRelationshipIntent(related_entity_id="related", label=label)
    else:
        assert EntityRelationshipIntent(related_entity_id="related", label=label).label == expected


@pytest.mark.parametrize("kind", ["entity", "relationship"])
@pytest.mark.parametrize("action", [*ProposalAction, "publish"])
def test_proposals_allow_only_the_four_supported_actions(kind, action):
    schema, values = (EntityProposalCreate, {"world_id": "w", "entity_type_id": "t", "name": "Hero"}) if kind == "entity" else (
        RelationshipProposalCreate, {"world_id": "w", "source_entity_id": "a", "target_entity_id": "b", "label": "knows"})
    if action == "publish":
        with pytest.raises(ValidationError) as error:
            schema(**values, action_type=action)
        assert error.value.errors()[0]["loc"] == ("action_type",)
        assert error.value.errors()[0]["type"] == "enum"
    else:
        assert schema(**values, action_type=action).action_type == action
