"""build_world_context: the plain-text summary handed to the legacy AI
endpoint's model. Already at 100% via test_ai.py; isolated here against a
throwaway in-memory database so a failure points straight at this function
instead of a full HTTP round trip.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db.session import Base
from app.models import Entity, EntityType, EntityTypeKind, User, World
from app.services.world_context import build_world_context


def seeded_session():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(bind=engine)
    db = Session(engine)
    user = User(email="a@test.com", username="Author", password_hash="x")
    db.add(user)
    db.flush()
    world = World(name="Cold Realm", summary="A frozen land.", created_by_id=user.id)
    db.add(world)
    db.flush()
    entity_type = EntityType(
        world_id=world.id, name="Character", type_kind=EntityTypeKind.CUSTOM, created_by_id=user.id
    )
    db.add(entity_type)
    db.flush()
    return db, world, entity_type


def test_context_names_the_world_and_lists_recent_entities():
    db, world, entity_type = seeded_session()
    entity = Entity(
        world_id=world.id,
        entity_type_id=entity_type.id,
        name="Guard",
        summary="Watches the gate.",
        created_by_id=world.created_by_id,
        updated_by_id=world.created_by_id,
    )
    db.add(entity)
    db.commit()

    context = build_world_context(db, world.id)

    assert "World: Cold Realm" in context
    assert "Description: A frozen land." in context
    assert "Selected entity" not in context
    assert "- Guard: Watches the gate." in context


def test_context_highlights_the_selected_entity_with_its_body():
    db, world, entity_type = seeded_session()
    entity = Entity(
        world_id=world.id,
        entity_type_id=entity_type.id,
        name="Guard",
        summary="Watches the gate.",
        created_by_id=world.created_by_id,
        updated_by_id=world.created_by_id,
    )
    entity.body = "A veteran of the winter war."
    db.add(entity)
    db.commit()

    context = build_world_context(db, world.id, entity.id)

    assert "Selected entity: Guard" in context
    assert "Summary: Watches the gate." in context
    assert "Body: A veteran of the winter war." in context


def test_context_survives_an_unknown_world_id():
    db, _world, _entity_type = seeded_session()

    context = build_world_context(db, "does-not-exist")

    assert "World: does-not-exist" in context
    assert "Description: " in context
