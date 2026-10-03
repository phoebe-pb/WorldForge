from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_current_user, require_world_role
from app.db.session import get_db
from app.models import (
    CommitSource,
    Entity,
    EntityRelationship,
    EntityType,
    ProposalAction,
    RelationshipVersion,
    User,
    WorldRole,
)
from app.schemas import (
    GraphRead,
    RelationshipCreate,
    RelationshipRead,
    RelationshipUpdate,
    RelationshipVersionRead,
)
from app.services.world_versions import (
    build_relationship_change,
    create_world_version,
    relationship_snapshot as world_relationship_snapshot,
)


router = APIRouter()
graph_router = APIRouter()
DIRECT_WRITE_ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER}


def relationship_snapshot(relationship: EntityRelationship) -> dict:
    return {
        "source_entity_id": relationship.source_entity_id,
        "target_entity_id": relationship.target_entity_id,
        "label": relationship.label,
        "description": relationship.description,
        "is_deleted": relationship.is_deleted,
    }


def relationship_read(relationship: EntityRelationship) -> dict:
    return {
        "id": relationship.id,
        "world_id": relationship.world_id,
        "source_entity_id": relationship.source_entity_id,
        "target_entity_id": relationship.target_entity_id,
        "label": relationship.label,
        "description": relationship.description,
        "current_version": relationship.current_version_no,
        "is_deleted": relationship.is_deleted,
        "created_at": relationship.created_at,
        "updated_at": relationship.updated_at,
    }


def prune_relationship_versions(db: Session, relationship_id: str) -> None:
    """Retain the full object history so every recorded version remains rollbackable."""


def get_relationship_or_404(
    relationship_id: str, db: Session, *, include_deleted: bool = False
) -> EntityRelationship:
    relationship = db.get(EntityRelationship, relationship_id)
    if not relationship or (relationship.is_deleted and not include_deleted):
        raise HTTPException(status_code=404, detail="Relationship not found")
    return relationship


def validate_endpoints(
    world_id: str,
    source_entity_id: str,
    target_entity_id: str,
    db: Session,
) -> None:
    if source_entity_id == target_entity_id:
        raise HTTPException(status_code=400, detail="A relationship cannot connect an entity to itself")

    entities = (
        db.query(Entity)
        .filter(
            Entity.id.in_({source_entity_id, target_entity_id}),
            Entity.is_deleted.is_(False),
        )
        .all()
    )
    entities_by_id = {entity.id: entity for entity in entities}
    if source_entity_id not in entities_by_id or target_entity_id not in entities_by_id:
        raise HTTPException(status_code=400, detail="Source and target entities must exist")
    if any(entity.world_id != world_id for entity in entities):
        raise HTTPException(status_code=400, detail="Source and target entities must belong to the relationship world")


def ensure_not_duplicate(
    world_id: str,
    source_entity_id: str,
    target_entity_id: str,
    label: str,
    db: Session,
    excluding_id: str | None = None,
) -> None:
    query = db.query(EntityRelationship).filter(
        EntityRelationship.world_id == world_id,
        EntityRelationship.source_entity_id == source_entity_id,
        EntityRelationship.target_entity_id == target_entity_id,
        func.lower(EntityRelationship.label) == label.lower(),
        EntityRelationship.is_deleted.is_(False),
    )
    if excluding_id:
        query = query.filter(EntityRelationship.id != excluding_id)
    if query.first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This relationship already exists",
        )


@router.get("", response_model=list[RelationshipRead])
def list_relationships(
    world_id: str,
    deleted_only: bool = False,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id if current_user else None, set(WorldRole), db)
    relationships = (
        db.query(EntityRelationship)
        .filter(
            EntityRelationship.world_id == world_id,
            EntityRelationship.is_deleted.is_(deleted_only),
        )
        .order_by(EntityRelationship.updated_at.desc())
        .all()
    )
    return [relationship_read(relationship) for relationship in relationships]


@router.post("", response_model=RelationshipRead, status_code=status.HTTP_201_CREATED)
def create_relationship(
    payload: RelationshipCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(payload.world_id, current_user.id, DIRECT_WRITE_ROLES, db)
    validate_endpoints(
        payload.world_id,
        payload.source_entity_id,
        payload.target_entity_id,
        db,
    )
    ensure_not_duplicate(
        payload.world_id,
        payload.source_entity_id,
        payload.target_entity_id,
        payload.label,
        db,
    )

    relationship = EntityRelationship(
        world_id=payload.world_id,
        source_entity_id=payload.source_entity_id,
        target_entity_id=payload.target_entity_id,
        label=payload.label,
        description=payload.description.strip(),
        created_by_id=current_user.id,
        updated_by_id=current_user.id,
    )
    db.add(relationship)
    db.flush()
    version = RelationshipVersion(
        relationship_id=relationship.id,
        version_no=1,
        snapshot_json=relationship_snapshot(relationship),
        action_type=ProposalAction.CREATE,
        commit_source=CommitSource.DIRECT,
        saved_by_id=current_user.id,
    )
    db.add(version)
    db.flush()
    prune_relationship_versions(db, relationship.id)
    create_world_version(
        db,
        world_id=relationship.world_id,
        title=f"Created relationship {relationship.label}",
        commit_source=CommitSource.DIRECT,
        submitted_by_id=current_user.id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
        changes=[
            build_relationship_change(
                action_type=ProposalAction.CREATE,
                relationship_id=relationship.id,
                target_name=relationship.label,
                before_snapshot=None,
                after_snapshot=world_relationship_snapshot(relationship),
                relationship_version_id=version.id,
            )
        ],
    )
    db.commit()
    db.refresh(relationship)
    return relationship_read(relationship)


@router.get("/entity/{entity_id}", response_model=list[RelationshipRead])
def list_entity_relationships(
    entity_id: str,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity or entity.is_deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id if current_user else None, set(WorldRole), db)
    relationships = (
        db.query(EntityRelationship)
        .filter(
            EntityRelationship.world_id == entity.world_id,
            EntityRelationship.is_deleted.is_(False),
            or_(
                EntityRelationship.source_entity_id == entity_id,
                EntityRelationship.target_entity_id == entity_id,
            ),
        )
        .order_by(EntityRelationship.updated_at.desc())
        .all()
    )
    return [relationship_read(relationship) for relationship in relationships]


@router.get("/{relationship_id}", response_model=RelationshipRead)
def get_relationship(
    relationship_id: str,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    relationship = get_relationship_or_404(relationship_id, db)
    require_world_role(relationship.world_id, current_user.id if current_user else None, set(WorldRole), db)
    return relationship_read(relationship)


@router.get("/{relationship_id}/versions", response_model=list[RelationshipVersionRead])
def list_relationship_versions(
    relationship_id: str,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    relationship = get_relationship_or_404(relationship_id, db, include_deleted=True)
    require_world_role(relationship.world_id, current_user.id if current_user else None, set(WorldRole), db)
    versions = (
        db.query(RelationshipVersion)
        .filter(RelationshipVersion.relationship_id == relationship_id)
        .order_by(RelationshipVersion.version_no.desc())
        .all()
    )
    return [
        {
            "id": version.id,
            "relationship_id": version.relationship_id,
            "version_no": version.version_no,
            "snapshot": version.snapshot_json,
            "action_type": version.action_type.value,
            "commit_source": version.commit_source.value,
            "rollback_target_version_id": version.rollback_target_version_id,
            "saved_by_name": version.saved_by.display_name,
            "saved_at": version.saved_at,
        }
        for version in versions
    ]


@router.post("/{relationship_id}/versions/{version_id}/rollback", response_model=RelationshipRead)
def rollback_relationship_version(
    relationship_id: str,
    version_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    relationship = get_relationship_or_404(relationship_id, db, include_deleted=True)
    require_world_role(relationship.world_id, current_user.id, DIRECT_WRITE_ROLES, db)
    target_version = db.get(RelationshipVersion, version_id)
    if not target_version or target_version.relationship_id != relationship.id:
        raise HTTPException(status_code=404, detail="Relationship version not found")
    snapshot = dict(target_version.snapshot_json or {})
    is_legacy_restore = relationship.is_deleted and not bool(snapshot.get("is_deleted", False))
    if target_version.version_no == relationship.current_version_no and not is_legacy_restore:
        raise HTTPException(status_code=400, detail="The current relationship version cannot be rolled back")

    source_entity_id = str(snapshot.get("source_entity_id") or "")
    target_entity_id = str(snapshot.get("target_entity_id") or "")
    label = str(snapshot.get("label") or "").strip()
    if not label:
        raise HTTPException(status_code=409, detail="The selected version has no valid relationship label")
    validate_endpoints(relationship.world_id, source_entity_id, target_entity_id, db)
    ensure_not_duplicate(
        relationship.world_id,
        source_entity_id,
        target_entity_id,
        label,
        db,
        excluding_id=relationship.id,
    )

    before_snapshot = world_relationship_snapshot(relationship)
    relationship.source_entity_id = source_entity_id
    relationship.target_entity_id = target_entity_id
    relationship.label = label
    relationship.description = str(snapshot.get("description") or "")
    relationship.is_deleted = bool(snapshot.get("is_deleted", False))
    relationship.updated_by_id = current_user.id
    relationship.current_version_no += 1
    restored_version = RelationshipVersion(
        relationship_id=relationship.id,
        version_no=relationship.current_version_no,
        snapshot_json=relationship_snapshot(relationship),
        action_type=ProposalAction.ROLLBACK,
        commit_source=CommitSource.ROLLBACK,
        rollback_target_version_id=target_version.id,
        saved_by_id=current_user.id,
    )
    db.add(restored_version)
    db.flush()
    create_world_version(
        db,
        world_id=relationship.world_id,
        title=f"Rolled back relationship {relationship.label} to v{target_version.version_no}",
        description=f"Restored only this relationship to object version {target_version.version_no}.",
        commit_source=CommitSource.ROLLBACK,
        submitted_by_id=current_user.id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
        changes=[
            build_relationship_change(
                action_type=ProposalAction.ROLLBACK,
                relationship_id=relationship.id,
                target_name=relationship.label,
                before_snapshot=before_snapshot,
                after_snapshot=world_relationship_snapshot(relationship),
                relationship_version_id=restored_version.id,
            )
        ],
    )
    db.commit()
    db.refresh(relationship)
    return relationship_read(relationship)


@router.patch("/{relationship_id}", response_model=RelationshipRead)
def update_relationship(
    relationship_id: str,
    payload: RelationshipUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    relationship = get_relationship_or_404(relationship_id, db)
    require_world_role(relationship.world_id, current_user.id, DIRECT_WRITE_ROLES, db)

    source_entity_id = payload.source_entity_id or relationship.source_entity_id
    target_entity_id = payload.target_entity_id or relationship.target_entity_id
    label = payload.label or relationship.label
    validate_endpoints(relationship.world_id, source_entity_id, target_entity_id, db)
    ensure_not_duplicate(
        relationship.world_id,
        source_entity_id,
        target_entity_id,
        label,
        db,
        excluding_id=relationship.id,
    )

    desired_snapshot = {
        "source_entity_id": source_entity_id,
        "target_entity_id": target_entity_id,
        "label": label,
        "description": payload.description.strip() if payload.description is not None else relationship.description,
        "is_deleted": False,
    }
    if desired_snapshot == relationship_snapshot(relationship):
        return relationship_read(relationship)

    before_snapshot = world_relationship_snapshot(relationship)
    relationship.source_entity_id = source_entity_id
    relationship.target_entity_id = target_entity_id
    relationship.label = label
    if payload.description is not None:
        relationship.description = payload.description.strip()
    relationship.updated_by_id = current_user.id
    relationship.current_version_no += 1
    version = RelationshipVersion(
        relationship_id=relationship.id,
        version_no=relationship.current_version_no,
        snapshot_json=relationship_snapshot(relationship),
        action_type=ProposalAction.UPDATE,
        commit_source=CommitSource.DIRECT,
        saved_by_id=current_user.id,
    )
    db.add(version)
    db.flush()
    prune_relationship_versions(db, relationship.id)
    create_world_version(
        db,
        world_id=relationship.world_id,
        title=f"Updated relationship {relationship.label}",
        commit_source=CommitSource.DIRECT,
        submitted_by_id=current_user.id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
        changes=[
            build_relationship_change(
                action_type=ProposalAction.UPDATE,
                relationship_id=relationship.id,
                target_name=relationship.label,
                before_snapshot=before_snapshot,
                after_snapshot=world_relationship_snapshot(relationship),
                relationship_version_id=version.id,
            )
        ],
    )
    db.commit()
    db.refresh(relationship)
    return relationship_read(relationship)


@router.delete("/{relationship_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_relationship(
    relationship_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    relationship = get_relationship_or_404(relationship_id, db)
    require_world_role(relationship.world_id, current_user.id, DIRECT_WRITE_ROLES, db)
    before_snapshot = world_relationship_snapshot(relationship)
    relationship.is_deleted = True
    relationship.updated_by_id = current_user.id
    relationship.current_version_no += 1
    version = RelationshipVersion(
        relationship_id=relationship.id,
        version_no=relationship.current_version_no,
        snapshot_json=relationship_snapshot(relationship),
        action_type=ProposalAction.DELETE,
        commit_source=CommitSource.DIRECT,
        saved_by_id=current_user.id,
    )
    db.add(version)
    db.flush()
    prune_relationship_versions(db, relationship.id)
    create_world_version(
        db,
        world_id=relationship.world_id,
        title=f"Deleted relationship {relationship.label}",
        commit_source=CommitSource.DIRECT,
        submitted_by_id=current_user.id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
        changes=[
            build_relationship_change(
                action_type=ProposalAction.DELETE,
                relationship_id=relationship.id,
                target_name=relationship.label,
                before_snapshot=before_snapshot,
                after_snapshot=world_relationship_snapshot(relationship),
                relationship_version_id=version.id,
            )
        ],
    )
    db.commit()
    return None


@graph_router.get("/{world_id}/graph", response_model=GraphRead)
def get_world_graph(
    world_id: str,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id if current_user else None, set(WorldRole), db)
    entity_rows = (
        db.query(Entity, EntityType)
        .join(EntityType, EntityType.id == Entity.entity_type_id)
        .filter(Entity.world_id == world_id, Entity.is_deleted.is_(False))
        .order_by(Entity.name)
        .all()
    )
    node_ids = {entity.id for entity, _entity_type in entity_rows}
    relationships = (
        db.query(EntityRelationship)
        .filter(
            EntityRelationship.world_id == world_id,
            EntityRelationship.is_deleted.is_(False),
        )
        .order_by(EntityRelationship.created_at)
        .all()
    )
    return {
        "world_id": world_id,
        "nodes": [
            {
                "id": entity.id,
                "name": entity.name,
                "summary": entity.summary,
                "entity_type_id": entity.entity_type_id,
                "entity_type_name": entity_type.name,
                "color": entity_type.color,
                "display_size": entity_type.display_size,
            }
            for entity, entity_type in entity_rows
        ],
        "edges": [
            {
                "id": relationship.id,
                "source_entity_id": relationship.source_entity_id,
                "target_entity_id": relationship.target_entity_id,
                "label": relationship.label,
                "description": relationship.description,
            }
            for relationship in relationships
            if relationship.source_entity_id in node_ids and relationship.target_entity_id in node_ids
        ],
    }
