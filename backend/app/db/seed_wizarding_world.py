import argparse

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.session import SessionLocal, init_db
from app.models import (
    CommitSource,
    DEFAULT_WORLD_ENTITY_TYPE_KEYS,
    Entity,
    EntityRelationship,
    EntityType,
    EntityTypeKind,
    EntityTypeTemplate,
    EntityVersion,
    ProposalAction,
    RelationshipVersion,
    User,
    World,
    WorldMember,
    WorldRole,
    WorldVisibility,
)


DEFAULT_WORLD_NAME = "Wizarding World"
DEFAULT_WORLD_SUMMARY = (
    "Explore the characters, places, factions, artefacts, spells, and events "
    "that shape the Wizarding World."
)

ENTITY_FIXTURES = [
    ("Harry Potter", "Character", "A Gryffindor student central to the conflict with Voldemort."),
    ("Ron Weasley", "Character", "Harry's close friend and a member of Dumbledore's Army."),
    ("Hermione Granger", "Character", "A gifted witch and founding member of Dumbledore's Army."),
    ("Voldemort", "Character", "A dark wizard seeking control of the wizarding world."),
    ("Gryffindor", "Faction", "One of the four houses at Hogwarts."),
    ("Dumbledore's Army", "Faction", "A student group formed to practise defensive magic."),
    ("Hogwarts", "Location", "A school of witchcraft and wizardry in Scotland."),
    ("Invisibility Cloak", "Item", "A magical cloak inherited by Harry Potter."),
    ("Expelliarmus", "Spell", "A disarming spell frequently used by Harry Potter."),
    ("Battle of Hogwarts", "Event", "The final major battle of the Second Wizarding War."),
]

RELATIONSHIP_FIXTURES = [
    ("Harry Potter", "Ron Weasley", "friend of", "Close friends since their first journey to Hogwarts."),
    ("Ron Weasley", "Harry Potter", "friend of", "Ron and Harry share a mutual friendship."),
    ("Harry Potter", "Hermione Granger", "friend of", "Close friends and frequent collaborators."),
    ("Harry Potter", "Voldemort", "enemy of", "Their conflict drives the central story."),
    ("Harry Potter", "Gryffindor", "member of", "Sorted into Gryffindor house."),
    ("Harry Potter", "Dumbledore's Army", "member of", "Teaches defensive magic to the group."),
    ("Ron Weasley", "Dumbledore's Army", "member of", "A founding member of the group."),
    ("Hermione Granger", "Dumbledore's Army", "member of", "Organises the group with Harry and Ron."),
    ("Harry Potter", "Invisibility Cloak", "owns", "Inherited from his father."),
    ("Harry Potter", "Expelliarmus", "uses", "Harry's signature disarming spell."),
    ("Harry Potter", "Battle of Hogwarts", "participated in", "Takes part in the final battle."),
    ("Voldemort", "Battle of Hogwarts", "participated in", "Leads the attacking forces."),
    ("Battle of Hogwarts", "Hogwarts", "occurred at", "The battle takes place at Hogwarts."),
    ("Gryffindor", "Hogwarts", "part of", "Gryffindor is one of the school's four houses."),
]


def entity_snapshot(entity: Entity) -> dict:
    return {
        "name": entity.name,
        "summary": entity.summary,
        "body": entity.body,
        "attributes": entity.attributes,
        "entity_type_id": entity.entity_type_id,
    }


def relationship_snapshot(relationship: EntityRelationship) -> dict:
    return {
        "source_entity_id": relationship.source_entity_id,
        "target_entity_id": relationship.target_entity_id,
        "label": relationship.label,
        "description": relationship.description,
        "is_deleted": relationship.is_deleted,
    }


def ensure_initial_entity_version(db: Session, entity: Entity, owner_id: str) -> None:
    if entity.current_version_no != 1:
        return
    existing_version = (
        db.query(EntityVersion)
        .filter(EntityVersion.entity_id == entity.id, EntityVersion.version_no == 1)
        .first()
    )
    if existing_version:
        return
    db.add(
        EntityVersion(
            entity_id=entity.id,
            version_no=1,
            snapshot_json=entity_snapshot(entity),
            action_type=ProposalAction.CREATE,
            commit_source=CommitSource.DIRECT,
            saved_by_id=owner_id,
        )
    )


def ensure_initial_relationship_version(
    db: Session,
    relationship: EntityRelationship,
    owner_id: str,
) -> None:
    if relationship.current_version_no != 1:
        return
    existing_version = (
        db.query(RelationshipVersion)
        .filter(
            RelationshipVersion.relationship_id == relationship.id,
            RelationshipVersion.version_no == 1,
        )
        .first()
    )
    if existing_version:
        return
    db.add(
        RelationshipVersion(
            relationship_id=relationship.id,
            version_no=1,
            snapshot_json=relationship_snapshot(relationship),
            action_type=ProposalAction.CREATE,
            commit_source=CommitSource.DIRECT,
            saved_by_id=owner_id,
        )
    )


def seed_wizarding_world(db: Session, owner_email: str, world_name: str = DEFAULT_WORLD_NAME) -> World:
    normalized_email = owner_email.strip().lower()
    owner = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if not owner:
        raise ValueError(
            f"No registered user found for {owner_email}. Register that account before running the fixture."
        )

    world = (
        db.query(World)
        .filter(World.created_by_id == owner.id, World.name == world_name)
        .first()
    )
    if not world:
        world = World(
            name=world_name,
            summary=DEFAULT_WORLD_SUMMARY,
            visibility=WorldVisibility.PUBLIC_VIEW.value,
            created_by_id=owner.id,
        )
        db.add(world)
        db.flush()
    else:
        world.summary = DEFAULT_WORLD_SUMMARY
        world.visibility = WorldVisibility.PUBLIC_VIEW.value

    membership = (
        db.query(WorldMember)
        .filter(WorldMember.world_id == world.id, WorldMember.user_id == owner.id)
        .first()
    )
    if membership:
        membership.role = WorldRole.OWNER
    else:
        db.add(WorldMember(world_id=world.id, user_id=owner.id, role=WorldRole.OWNER))

    templates = (
        db.query(EntityTypeTemplate)
        .filter(EntityTypeTemplate.key.in_(DEFAULT_WORLD_ENTITY_TYPE_KEYS))
        .all()
    )
    types_by_name: dict[str, EntityType] = {}
    for template in templates:
        entity_type = (
            db.query(EntityType)
            .filter(EntityType.world_id == world.id, EntityType.name == template.display_name)
            .first()
        )
        if not entity_type:
            entity_type = EntityType(
                world_id=world.id,
                template_id=template.id,
                name=template.display_name,
                type_kind=EntityTypeKind.PREDEFINED,
                created_by_id=owner.id,
            )
            db.add(entity_type)
            db.flush()
        types_by_name[entity_type.name] = entity_type

    predefined_names = {template.display_name for template in templates}
    custom_names = {type_name for _, type_name, _ in ENTITY_FIXTURES} - predefined_names
    for custom_name in custom_names:
        custom_type = (
            db.query(EntityType)
            .filter(EntityType.world_id == world.id, EntityType.name == custom_name)
            .first()
        )
        if not custom_type:
            custom_type = EntityType(
                world_id=world.id,
                name=custom_name,
                type_kind=EntityTypeKind.CUSTOM,
                created_by_id=owner.id,
            )
            db.add(custom_type)
            db.flush()
        types_by_name[custom_type.name] = custom_type

    entities_by_name: dict[str, Entity] = {}
    for name, type_name, summary in ENTITY_FIXTURES:
        entity = (
            db.query(Entity)
            .filter(Entity.world_id == world.id, Entity.name == name)
            .first()
        )
        if not entity:
            entity = Entity(
                world_id=world.id,
                entity_type_id=types_by_name[type_name].id,
                name=name,
                summary=summary,
                attributes_json={},
                created_by_id=owner.id,
                updated_by_id=owner.id,
            )
            db.add(entity)
            db.flush()
        else:
            entity.entity_type_id = types_by_name[type_name].id
            entity.summary = summary
            entity.is_deleted = False
            entity.updated_by_id = owner.id
        db.flush()
        ensure_initial_entity_version(db, entity, owner.id)
        entities_by_name[name] = entity

    for source_name, target_name, label, description in RELATIONSHIP_FIXTURES:
        source = entities_by_name[source_name]
        target = entities_by_name[target_name]
        relationship = (
            db.query(EntityRelationship)
            .filter(
                EntityRelationship.world_id == world.id,
                EntityRelationship.source_entity_id == source.id,
                EntityRelationship.target_entity_id == target.id,
                func.lower(EntityRelationship.label) == label.lower(),
            )
            .first()
        )
        if not relationship:
            relationship = EntityRelationship(
                world_id=world.id,
                source_entity_id=source.id,
                target_entity_id=target.id,
                label=label,
                description=description,
                created_by_id=owner.id,
                updated_by_id=owner.id,
            )
            db.add(relationship)
        else:
            relationship.label = label
            relationship.description = description
            relationship.is_deleted = False
            relationship.updated_by_id = owner.id
        db.flush()
        ensure_initial_relationship_version(db, relationship, owner.id)

    db.commit()
    db.refresh(world)
    return world


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed an idempotent Wizarding World KG fixture.")
    parser.add_argument(
        "--owner-email",
        required=True,
        help="Email of an existing registered user who will own the demo world.",
    )
    parser.add_argument("--world-name", default=DEFAULT_WORLD_NAME)
    args = parser.parse_args()

    init_db()
    with SessionLocal() as db:
        world = seed_wizarding_world(db, args.owner_email, args.world_name)
        entity_count = db.query(Entity).filter(Entity.world_id == world.id).count()
        relationship_count = (
            db.query(EntityRelationship)
            .filter(EntityRelationship.world_id == world.id, EntityRelationship.is_deleted.is_(False))
            .count()
        )
        print(
            f'Seeded "{world.name}" ({world.id}) with '
            f"{entity_count} entities and {relationship_count} relationships."
        )


if __name__ == "__main__":
    main()
