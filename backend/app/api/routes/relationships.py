from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_world_role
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
)
from app.services.world_versions import (
    build_relationship_change,
    create_world_version,
    detach_world_version_change_references,
    relationship_snapshot as world_relationship_snapshot,
)


router = APIRouter()
graph_router = APIRouter()
DIRECT_WRITE_ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER}
MAX_RELATIONSHIP_VERSIONS = 3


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
        "created_at": relationship.created_at,
        "updated_at": relationship.updated_at,
    }


def prune_relationship_versions(db: Session, relationship_id: str) -> None:
    stale_version_ids = [
        version_id
        for (version_id,) in (
            db.query(RelationshipVersion.id)
            .filter(RelationshipVersion.relationship_id == relationship_id)
            .order_by(
                RelationshipVersion.version_no.desc(),
                RelationshipVersion.saved_at.desc(),
                RelationshipVersion.id.desc(),
            )
            .offset(MAX_RELATIONSHIP_VERSIONS)
            .all()
        )
    ]
    if stale_version_ids:
        detach_world_version_change_references(db, relationship_version_ids=stale_version_ids)
        db.query(RelationshipVersion).filter(RelationshipVersion.id.in_(stale_version_ids)).delete(
            synchronize_session=False
        )


def get_relationship_or_404(relationship_id: str, db: Session) -> EntityRelationship:
    relationship = db.get(EntityRelationship, relationship_id)
    if not relationship or relationship.is_deleted:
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
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id, set(WorldRole), db)
    relationships = (
        db.query(EntityRelationship)
        .filter(
            EntityRelationship.world_id == world_id,
            EntityRelationship.is_deleted.is_(False),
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
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity or entity.is_deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id, set(WorldRole), db)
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
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    relationship = get_relationship_or_404(relationship_id, db)
    require_world_role(relationship.world_id, current_user.id, set(WorldRole), db)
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
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id, set(WorldRole), db)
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
