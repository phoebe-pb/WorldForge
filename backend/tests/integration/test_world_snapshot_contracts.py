"""Legacy snapshot restoration must preserve object identity and world boundaries."""
from uuid import uuid4

from app.db.session import SessionLocal
from app.models import Entity, EntityRelationship, EntityType
from app.services.world_versions import apply_world_snapshot


def test_snapshot_restores_existing_and_missing_objects_without_touching_other_worlds(alice, world_with_type):
    world, entity_type = world_with_type
    foreign_world = alice.create_world(name="Unrelated")
    new_id, old_relation_id, new_relation_id = (str(uuid4()) for _ in range(3))
    with SessionLocal() as db:
        foreign_type = db.query(EntityType).filter_by(world_id=foreign_world["id"]).first()
        def add_entity(world_id, type_id, name):
            row = Entity(world_id=world_id, entity_type_id=type_id, name=name, summary="Old summary",
                         attributes_json={"_body": "Old body"}, created_by_id=alice.id, updated_by_id=alice.id)
            db.add(row)
            db.flush()
            return row
        keep = add_entity(world["id"], entity_type["id"], "Keep")
        removed = add_entity(world["id"], entity_type["id"], "Remove")
        unrelated = add_entity(foreign_world["id"], foreign_type.id, "Unrelated entity")
        for relation_id in [old_relation_id, str(uuid4())]:
            db.add(EntityRelationship(id=relation_id, world_id=world["id"], source_entity_id=keep.id,
                target_entity_id=removed.id, label="old", description="Old", created_by_id=alice.id, updated_by_id=alice.id))
        db.flush()
        stale = db.query(EntityRelationship).filter(EntityRelationship.id != old_relation_id).one()
        snapshot = {"entities": [
            {"id": keep.id, "entity_type_id": entity_type["id"], "name": "Restored", "summary": "New summary", "body": "", "attributes": {"age": "0"}},
            {"id": new_id, "entity_type_id": entity_type["id"], "name": "Recreated", "body": "New body", "attributes": {"alive": False}},
        ], "relationships": [
            {"id": old_relation_id, "source_entity_id": keep.id, "target_entity_id": new_id, "label": "restored", "description": "New route"},
            {"id": new_relation_id, "source_entity_id": new_id, "target_entity_id": keep.id, "label": "knows"},
        ]}
        apply_world_snapshot(db, world["id"], snapshot, alice.id)
        db.flush()
        assert keep.name == "Restored" and keep.summary == "New summary"
        assert keep.body == "" and keep.attributes == {"age": "0"}
        assert removed.is_deleted and removed.updated_by_id == alice.id
        assert not unrelated.is_deleted and unrelated.body == "Old body"
        recreated = db.get(Entity, new_id)
        assert recreated.body == "New body" and recreated.attributes["alive"] is False
        assert not recreated.is_deleted and recreated.created_by_id == alice.id
        restored = db.get(EntityRelationship, old_relation_id)
        assert restored.target_entity_id == new_id and restored.description == "New route"
        assert stale.is_deleted
        assert db.get(EntityRelationship, new_relation_id).description == ""


def test_empty_snapshot_soft_deletes_only_its_world(alice, world_with_type):
    world, entity_type = world_with_type
    with SessionLocal() as db:
        row = Entity(world_id=world["id"], entity_type_id=entity_type["id"], name="Retained row",
                     attributes_json={}, created_by_id=alice.id, updated_by_id=alice.id)
        db.add(row)
        db.flush()
        row_id = row.id
        apply_world_snapshot(db, world["id"], {}, alice.id)
        db.flush()
        assert db.get(Entity, row_id).is_deleted
        assert db.query(Entity).count() == 1
