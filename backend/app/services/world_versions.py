from __future__ import annotations

from datetime import datetime

from sqlalchemy.orm import Session

from app.models import (
    CommitSource,
    Entity,
    EntityRelationship,
    ProposalAction,
    RelationshipChangeProposal,
    EntityChangeProposal,
    WorldVersion,
    WorldVersionChange,
    WorldVersionChangeLevel,
)
from app.services.proposal_merge import changed_field_paths


STRUCTURE_ACTIONS = {ProposalAction.CREATE, ProposalAction.DELETE}


def entity_snapshot(entity: Entity) -> dict:
    return {
        "id": entity.id,
        "world_id": entity.world_id,
        "entity_type_id": entity.entity_type_id,
        "name": entity.name,
        "summary": entity.summary,
        "body": entity.body,
        "attributes": entity.attributes,
        "is_deleted": entity.is_deleted,
    }


def relationship_snapshot(relationship: EntityRelationship) -> dict:
    return {
        "id": relationship.id,
        "world_id": relationship.world_id,
        "source_entity_id": relationship.source_entity_id,
        "target_entity_id": relationship.target_entity_id,
        "label": relationship.label,
        "description": relationship.description,
        "is_deleted": relationship.is_deleted,
    }


def world_snapshot(db: Session, world_id: str) -> dict:
    entities = (
        db.query(Entity)
        .filter(Entity.world_id == world_id)
        .order_by(Entity.id)
        .all()
    )
    relationships = (
        db.query(EntityRelationship)
        .filter(EntityRelationship.world_id == world_id)
        .order_by(EntityRelationship.id)
        .all()
    )
    return {
        "entities": [entity_snapshot(entity) for entity in entities],
        "relationships": [relationship_snapshot(relationship) for relationship in relationships],
    }


def classify_change(action_type: ProposalAction, before_snapshot: dict | None, after_snapshot: dict | None) -> WorldVersionChangeLevel:
    if action_type in STRUCTURE_ACTIONS:
        return WorldVersionChangeLevel.STRUCTURE
    changed_fields = changed_field_paths(before_snapshot or {}, after_snapshot or {})
    return WorldVersionChangeLevel.FIELD if len(changed_fields) == 1 else WorldVersionChangeLevel.OBJECT


def next_version_numbers(db: Session, world_id: str, levels: set[WorldVersionChangeLevel]) -> tuple[int, int, int]:
    latest = (
        db.query(WorldVersion)
        .filter(WorldVersion.world_id == world_id)
        .order_by(
            WorldVersion.version_major.desc(),
            WorldVersion.version_minor.desc(),
            WorldVersion.version_patch.desc(),
        )
        .first()
    )
    major, minor, patch = (
        (latest.version_major, latest.version_minor, latest.version_patch)
        if latest
        else (1, 0, 0)
    )
    if WorldVersionChangeLevel.ROLLBACK in levels:
        return major + 1, 0, 0
    if WorldVersionChangeLevel.STRUCTURE in levels:
        major += 1
        minor = 0
        patch = 0
    if WorldVersionChangeLevel.OBJECT in levels:
        minor += 1
        patch = 0
    if WorldVersionChangeLevel.FIELD in levels:
        patch += 1
    return major, minor, patch


def highest_level(levels: set[WorldVersionChangeLevel]) -> WorldVersionChangeLevel:
    for level in (
        WorldVersionChangeLevel.ROLLBACK,
        WorldVersionChangeLevel.STRUCTURE,
        WorldVersionChangeLevel.OBJECT,
        WorldVersionChangeLevel.FIELD,
    ):
        if level in levels:
            return level
    return WorldVersionChangeLevel.FIELD


def create_world_version(
    db: Session,
    *,
    world_id: str,
    title: str,
    description: str = "",
    commit_source: CommitSource,
    submitted_by_id: str,
    approved_by_id: str,
    committed_by_id: str,
    committed_at: datetime | None = None,
    changes: list[dict],
    rollback_target_version_id: str | None = None,
) -> WorldVersion:
    levels = {change["change_level"] for change in changes} or {WorldVersionChangeLevel.FIELD}
    major, minor, patch = next_version_numbers(db, world_id, levels)
    version = WorldVersion(
        world_id=world_id,
        version_major=major,
        version_minor=minor,
        version_patch=patch,
        title=title,
        description=description,
        change_level=highest_level(levels),
        commit_source=commit_source,
        snapshot_json=world_snapshot(db, world_id),
        submitted_by_id=submitted_by_id,
        approved_by_id=approved_by_id,
        committed_by_id=committed_by_id,
        committed_at=committed_at,
        rollback_target_version_id=rollback_target_version_id,
    )
    db.add(version)
    db.flush()
    for change in changes:
        db.add(WorldVersionChange(world_version_id=version.id, **change))
    db.flush()
    return version


def build_entity_change(
    *,
    action_type: ProposalAction,
    entity_id: str,
    target_name: str,
    before_snapshot: dict | None,
    after_snapshot: dict | None,
    entity_version_id: str | None = None,
) -> dict:
    level = classify_change(action_type, before_snapshot, after_snapshot)
    changed_fields = changed_field_paths(before_snapshot or {}, after_snapshot or {})
    return {
        "target_type": "entity",
        "target_id": entity_id,
        "target_name": target_name,
        "action_type": action_type,
        "change_level": level,
        "field_path": changed_fields[0] if level == WorldVersionChangeLevel.FIELD and changed_fields else None,
        "before_snapshot_json": before_snapshot,
        "after_snapshot_json": after_snapshot,
        "entity_version_id": entity_version_id,
    }


def build_relationship_change(
    *,
    action_type: ProposalAction,
    relationship_id: str,
    target_name: str,
    before_snapshot: dict | None,
    after_snapshot: dict | None,
    relationship_version_id: str | None = None,
) -> dict:
    level = classify_change(action_type, before_snapshot, after_snapshot)
    changed_fields = changed_field_paths(before_snapshot or {}, after_snapshot or {})
    return {
        "target_type": "relationship",
        "target_id": relationship_id,
        "target_name": target_name,
        "action_type": action_type,
        "change_level": level,
        "field_path": changed_fields[0] if level == WorldVersionChangeLevel.FIELD and changed_fields else None,
        "before_snapshot_json": before_snapshot,
        "after_snapshot_json": after_snapshot,
        "relationship_version_id": relationship_version_id,
    }


def apply_world_snapshot(db: Session, world_id: str, snapshot: dict, actor_id: str) -> None:
    target_entities = {item["id"]: item for item in snapshot.get("entities", [])}
    current_entities = {
        entity.id: entity
        for entity in db.query(Entity).filter(Entity.world_id == world_id).all()
    }
    for entity_id, entity in current_entities.items():
        if entity_id not in target_entities:
            entity.is_deleted = True
            entity.updated_by_id = actor_id
    for entity_id, item in target_entities.items():
        entity = current_entities.get(entity_id)
        attributes = dict(item.get("attributes") or {})
        body = str(item.get("body") or "")
        if body:
            attributes["_body"] = body
        if not entity:
            entity = Entity(
                id=entity_id,
                world_id=world_id,
                entity_type_id=item["entity_type_id"],
                name=item["name"],
                summary=item.get("summary") or "",
                attributes_json=attributes,
                is_deleted=bool(item.get("is_deleted", False)),
                created_by_id=actor_id,
                updated_by_id=actor_id,
            )
            db.add(entity)
            continue
        entity.entity_type_id = item["entity_type_id"]
        entity.name = item["name"]
        entity.summary = item.get("summary") or ""
        entity.attributes_json = attributes
        entity.is_deleted = bool(item.get("is_deleted", False))
        entity.updated_by_id = actor_id

    db.flush()
    target_relationships = {item["id"]: item for item in snapshot.get("relationships", [])}
    current_relationships = {
        relationship.id: relationship
        for relationship in db.query(EntityRelationship).filter(EntityRelationship.world_id == world_id).all()
    }
    for relationship_id, relationship in current_relationships.items():
        if relationship_id not in target_relationships:
            relationship.is_deleted = True
            relationship.updated_by_id = actor_id
    for relationship_id, item in target_relationships.items():
        relationship = current_relationships.get(relationship_id)
        if not relationship:
            relationship = EntityRelationship(
                id=relationship_id,
                world_id=world_id,
                source_entity_id=item["source_entity_id"],
                target_entity_id=item["target_entity_id"],
                label=item["label"],
                description=item.get("description") or "",
                is_deleted=bool(item.get("is_deleted", False)),
                created_by_id=actor_id,
                updated_by_id=actor_id,
            )
            db.add(relationship)
            continue
        relationship.source_entity_id = item["source_entity_id"]
        relationship.target_entity_id = item["target_entity_id"]
        relationship.label = item["label"]
        relationship.description = item.get("description") or ""
        relationship.is_deleted = bool(item.get("is_deleted", False))
        relationship.updated_by_id = actor_id


def stale_pending_proposals(db: Session, world_id: str) -> None:
    for model in (EntityChangeProposal, RelationshipChangeProposal):
        db.query(model).filter(model.world_id == world_id, model.status.in_(["pending", "conflict", "resolved"])).update(
            {model.status: "rejected", model.reviewed_at: datetime.utcnow()},
            synchronize_session=False,
        )
