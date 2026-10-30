"""Relationship intents must retain world boundaries before proposing changes."""
import pytest
from fastapi import HTTPException

from app.api.routes.proposals import validate_entity_relationship_intent
from app.db.session import SessionLocal
from app.models import Entity, EntityRelationship, EntityType


@pytest.mark.parametrize("scenario", ["missing", "deleted", "foreign", "new-entity", "incoming", "outgoing"])
def test_relationship_intent_validates_related_entity_and_direction(alice, world_with_type, scenario):
    world, entity_type = world_with_type
    foreign = alice.create_world(name="Other world") if scenario == "foreign" else None
    with SessionLocal() as db:
        own = Entity(world_id=world["id"], entity_type_id=entity_type["id"], name="Hero", created_by_id=alice.id, updated_by_id=alice.id)
        related_type_id = db.query(EntityType).filter_by(world_id=foreign["id"]).first().id if foreign else entity_type["id"]
        related = Entity(world_id=foreign["id"] if foreign else world["id"], entity_type_id=related_type_id,
            name="City", is_deleted=scenario == "deleted", created_by_id=alice.id, updated_by_id=alice.id)
        db.add_all([own, related])
        db.flush()
        intent = {"related_entity_id": "absent" if scenario == "missing" else related.id, "label": "protects", "direction": scenario}
        if scenario in {"missing", "deleted", "foreign"}:
            with pytest.raises(HTTPException) as error:
                validate_entity_relationship_intent(world["id"], own.id, intent, db)
            assert error.value.status_code == 400
        else:
            validate_entity_relationship_intent(world["id"], None if scenario == "new-entity" else own.id, intent, db)
        assert db.query(EntityRelationship).count() == 0
