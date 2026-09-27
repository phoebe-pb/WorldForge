from __future__ import annotations

from datetime import datetime

from sqlalchemy.orm import Session

from app.models import (
    CommitSource,
    Entity,
    EntityVersion,
    EntityRelationship,
    ProposalAction,
    ProposalStatus,
    RelationshipVersion,
    RelationshipChangeProposal,
    EntityChangeProposal,
    World,
    WorldVersion,
    WorldVersionChange,
    WorldVersionChangeLevel,
)
from app.services.proposal_merge import changed_field_paths


OBJECT_ACTIONS = {ProposalAction.CREATE, ProposalAction.DELETE}


def detach_world_version_change_references(
    db: Session,
    *,
    entity_version_ids: list[str] | None = None,
    relationship_version_ids: list[str] | None = None,
) -> None:
    """Keep audit snapshots while releasing FKs to versions being pruned."""
    if entity_version_ids:
        db.query(WorldVersionChange).filter(
            WorldVersionChange.entity_version_id.in_(entity_version_ids)
        ).update({WorldVersionChange.entity_version_id: None}, synchronize_session=False)
    if relationship_version_ids:
        db.query(WorldVersionChange).filter(
            WorldVersionChange.relationship_version_id.in_(relationship_version_ids)
        ).update({WorldVersionChange.relationship_version_id: None}, synchronize_session=False)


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
    if action_type == ProposalAction.ROLLBACK:
        return WorldVersionChangeLevel.ROLLBACK
    if action_type in OBJECT_ACTIONS:
        return WorldVersionChangeLevel.OBJECT
    return WorldVersionChangeLevel.FIELD


def levels_for_version(version: WorldVersion) -> set[WorldVersionChangeLevel]:
    if version.rollback_target_version_id:
        return {WorldVersionChangeLevel.ROLLBACK}
    if not version.changes:
        return {WorldVersionChangeLevel.STRUCTURE}
    levels: set[WorldVersionChangeLevel] = set()
    for change in version.changes:
        if change.action_type == ProposalAction.ROLLBACK:
            levels.add(WorldVersionChangeLevel.ROLLBACK)
        elif change.target_type == "world" and change.change_level == WorldVersionChangeLevel.STRUCTURE:
            levels.add(WorldVersionChangeLevel.STRUCTURE)
        elif change.action_type in OBJECT_ACTIONS:
            levels.add(WorldVersionChangeLevel.OBJECT)
        else:
            levels.add(WorldVersionChangeLevel.FIELD)
    return levels or {WorldVersionChangeLevel.FIELD}


def bump_version_numbers(
    major: int,
    minor: int,
    patch: int,
    levels: set[WorldVersionChangeLevel],
) -> tuple[int, int, int]:
    if WorldVersionChangeLevel.ROLLBACK in levels or WorldVersionChangeLevel.STRUCTURE in levels:
        return major + 1, 0, 0
    if WorldVersionChangeLevel.OBJECT in levels:
        minor += 1
        patch = 0
    if WorldVersionChangeLevel.FIELD in levels:
        patch += 1
    return major, minor, patch


def normalize_world_version_numbers(db: Session, world_id: str) -> None:
    rows = (
        db.query(WorldVersion)
        .filter(WorldVersion.world_id == world_id)
        .all()
    )
    if not rows:
        return
    baseline = min(
        rows,
        key=lambda version: (
            version.title not in {"Initial world", "Imported current world"},
            bool(version.changes),
            version.committed_at,
            version.version_major,
            version.version_minor,
            version.version_patch,
            version.id,
        ),
    )
    versions = [baseline, *sorted(
        (version for version in rows if version.id != baseline.id),
        key=lambda version: (
            version.committed_at,
            version.version_major,
            version.version_minor,
            version.version_patch,
            version.id,
        ),
    )]

    major, minor, patch = 1, 0, 0
    expected: list[tuple[WorldVersion, int, int, int, WorldVersionChangeLevel]] = []
    for index, version in enumerate(versions):
        levels = {WorldVersionChangeLevel.STRUCTURE} if index == 0 else levels_for_version(version)
        if index > 0:
            major, minor, patch = bump_version_numbers(major, minor, patch, levels)
        expected.append((version, major, minor, patch, highest_level(levels)))

    if all(
        version.version_major == expected_major
        and version.version_minor == expected_minor
        and version.version_patch == expected_patch
        and version.change_level == expected_level
        for version, expected_major, expected_minor, expected_patch, expected_level in expected
    ):
        return

    for index, (version, *_rest) in enumerate(expected):
        version.version_major = 100000 + index
        version.version_minor = 0
        version.version_patch = 0
    db.flush()

    for version, expected_major, expected_minor, expected_patch, expected_level in expected:
        version.version_major = expected_major
        version.version_minor = expected_minor
        version.version_patch = expected_patch
        version.change_level = expected_level
        for change in version.changes:
            change_fields = changed_field_paths(change.before_snapshot_json or {}, change.after_snapshot_json or {})
            if change.action_type == ProposalAction.ROLLBACK:
                change.change_level = WorldVersionChangeLevel.ROLLBACK
                change.field_path = None
            elif change.target_type == "world" and expected_level == WorldVersionChangeLevel.STRUCTURE:
                change.change_level = WorldVersionChangeLevel.STRUCTURE
                change.field_path = None
            elif change.action_type in OBJECT_ACTIONS:
                change.change_level = WorldVersionChangeLevel.OBJECT
                change.field_path = None
            else:
                change.change_level = WorldVersionChangeLevel.FIELD
                change.field_path = change_fields[0] if len(change_fields) == 1 else None
    db.flush()


def next_version_numbers(db: Session, world_id: str, levels: set[WorldVersionChangeLevel]) -> tuple[int, int, int]:
    normalize_world_version_numbers(db, world_id)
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
    return bump_version_numbers(major, minor, patch, levels)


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


def ensure_world_versions_backfilled(db: Session, world_id: str) -> None:
    if db.query(WorldVersion.id).filter(WorldVersion.world_id == world_id).first():
        return
    world = db.get(World, world_id)
    if not world:
        return
    baseline = WorldVersion(
        world_id=world_id,
        version_major=1,
        version_minor=0,
        version_patch=0,
        title="Imported current world",
        description="Baseline imported from existing world data.",
        change_level=WorldVersionChangeLevel.STRUCTURE,
        commit_source=CommitSource.DIRECT,
        snapshot_json=world_snapshot(db, world_id),
        submitted_by_id=world.created_by_id,
        approved_by_id=world.created_by_id,
        committed_by_id=world.created_by_id,
        committed_at=world.created_at,
    )
    db.add(baseline)
    db.flush()

    events = []
    entity_versions = (
        db.query(EntityVersion, Entity)
        .join(Entity, Entity.id == EntityVersion.entity_id)
        .filter(Entity.world_id == world_id)
        .all()
    )
    for version, entity in entity_versions:
        proposal = db.get(EntityChangeProposal, version.approved_proposal_id) if version.approved_proposal_id else None
        submitted_by_id = proposal.submitted_by_id if proposal else version.saved_by_id
        approved_by_id = proposal.reviewed_by_id if proposal and proposal.reviewed_by_id else version.saved_by_id
        committed_at = proposal.reviewed_at if proposal and proposal.reviewed_at else version.saved_at
        snapshot = {
            "id": entity.id,
            "world_id": entity.world_id,
            "is_deleted": version.action_type == ProposalAction.DELETE,
            **(version.snapshot_json or {}),
        }
        events.append(
            {
                "committed_at": committed_at,
                "title": f"Imported {version.action_type.value} for {snapshot.get('name') or entity.name}",
                "commit_source": version.commit_source,
                "submitted_by_id": submitted_by_id,
                "approved_by_id": approved_by_id,
                "committed_by_id": version.saved_by_id,
                "changes": [
                    build_entity_change(
                        action_type=version.action_type,
                        entity_id=entity.id,
                        target_name=snapshot.get("name") or entity.name,
                        before_snapshot=None,
                        after_snapshot=snapshot,
                        entity_version_id=version.id,
                    )
                ],
            }
        )

    relationship_versions = (
        db.query(RelationshipVersion, EntityRelationship)
        .join(EntityRelationship, EntityRelationship.id == RelationshipVersion.relationship_id)
        .filter(EntityRelationship.world_id == world_id)
        .all()
    )
    for version, relationship in relationship_versions:
        proposal = (
            db.get(RelationshipChangeProposal, version.approved_proposal_id)
            if version.approved_proposal_id
            else None
        )
        submitted_by_id = proposal.submitted_by_id if proposal else version.saved_by_id
        approved_by_id = proposal.reviewed_by_id if proposal and proposal.reviewed_by_id else version.saved_by_id
        committed_at = proposal.reviewed_at if proposal and proposal.reviewed_at else version.saved_at
        snapshot = {
            "id": relationship.id,
            "world_id": relationship.world_id,
            **(version.snapshot_json or {}),
        }
        events.append(
            {
                "committed_at": committed_at,
                "title": f"Imported {version.action_type.value} for relationship {snapshot.get('label') or relationship.label}",
                "commit_source": version.commit_source,
                "submitted_by_id": submitted_by_id,
                "approved_by_id": approved_by_id,
                "committed_by_id": version.saved_by_id,
                "changes": [
                    build_relationship_change(
                        action_type=version.action_type,
                        relationship_id=relationship.id,
                        target_name=snapshot.get("label") or relationship.label,
                        before_snapshot=None,
                        after_snapshot=snapshot,
                        relationship_version_id=version.id,
                    )
                ],
            }
        )

    for event in sorted(events, key=lambda item: item["committed_at"]):
        create_world_version(
            db,
            world_id=world_id,
            title=event["title"],
            commit_source=event["commit_source"],
            submitted_by_id=event["submitted_by_id"],
            approved_by_id=event["approved_by_id"],
            committed_by_id=event["committed_by_id"],
            committed_at=event["committed_at"],
            changes=event["changes"],
        )
    db.commit()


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
        "field_path": changed_fields[0] if level == WorldVersionChangeLevel.FIELD and len(changed_fields) == 1 else None,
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
        "field_path": changed_fields[0] if level == WorldVersionChangeLevel.FIELD and len(changed_fields) == 1 else None,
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


def stale_pending_proposals(db: Session, world_id: str, reviewed_by_id: str) -> None:
    for model in (EntityChangeProposal, RelationshipChangeProposal):
        db.query(model).filter(model.world_id == world_id, model.status.in_([
            ProposalStatus.PENDING,
            ProposalStatus.CONFLICT,
            ProposalStatus.RESOLVED,
        ])).update(
            {
                model.status: ProposalStatus.STALE,
                model.reviewed_by_id: reviewed_by_id,
                model.reviewed_at: datetime.utcnow(),
            },
            synchronize_session=False,
        )
