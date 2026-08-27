from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_world_role
from app.db.session import get_db
from app.models import (
    AiGeneration,
    CommitSource,
    Entity,
    EntityChangeProposal,
    EntityRelationship,
    EntityType,
    EntityTypeKind,
    EntityVersion,
    ProposalAction,
    RelationshipChangeProposal,
    RelationshipVersion,
    User,
    WorldRole,
)
from app.schemas import EntityCreate, EntityRead, EntityUpdate


router = APIRouter()
WRITE_ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER, WorldRole.EDITOR}
MAX_ENTITY_VERSIONS = 3


def entity_snapshot(entity: Entity) -> dict:
    return {
        "name": entity.name,
        "summary": entity.summary,
        "body": entity.body,
        "attributes": entity.attributes,
        "entity_type_id": entity.entity_type_id,
    }


def prune_entity_versions(db: Session, entity_id: str) -> None:
    stale_version_ids = [
        version_id
        for (version_id,) in (
            db.query(EntityVersion.id)
            .filter(EntityVersion.entity_id == entity_id)
            .order_by(
                EntityVersion.version_no.desc(),
                EntityVersion.saved_at.desc(),
                EntityVersion.id.desc(),
            )
            .offset(MAX_ENTITY_VERSIONS)
            .all()
        )
    ]
    if stale_version_ids:
        db.query(EntityVersion).filter(EntityVersion.id.in_(stale_version_ids)).delete(
            synchronize_session=False
        )


def entity_read(entity: Entity) -> dict:
    return {
        "id": entity.id,
        "world_id": entity.world_id,
        "entity_type_id": entity.entity_type_id,
        "name": entity.name,
        "summary": entity.summary,
        "body": entity.body,
        "attributes": entity.attributes,
        "current_version": entity.current_version,
    }


@router.get("", response_model=list[EntityRead])
def list_entities(
    world_id: str,
    q: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id, set(WorldRole), db)
    query = db.query(Entity).filter(Entity.world_id == world_id)
    if q:
        needle = f"%{q}%"
        query = query.filter(
            or_(
                Entity.name.ilike(needle),
                Entity.summary.ilike(needle),
            )
        )
    return [entity_read(entity) for entity in query.order_by(Entity.updated_at.desc()).all()]


@router.post("", response_model=EntityRead, status_code=status.HTTP_201_CREATED)
def create_entity(
    payload: EntityCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(payload.world_id, current_user.id, WRITE_ROLES, db)
    entity_type = db.get(EntityType, payload.entity_type_id)
    if not entity_type or entity_type.world_id != payload.world_id:
        raise HTTPException(status_code=400, detail="Entity type does not belong to world")
    if entity_type.type_kind == EntityTypeKind.CUSTOM and (payload.body or payload.attributes):
        raise HTTPException(status_code=400, detail="Custom entity types support only name and summary")
    attributes = dict(payload.attributes or {})
    if payload.body:
        attributes["_body"] = payload.body
    entity = Entity(
        world_id=payload.world_id,
        entity_type_id=payload.entity_type_id,
        name=payload.name,
        summary=payload.summary,
        attributes_json=attributes,
        created_by_id=current_user.id,
        updated_by_id=current_user.id,
    )
    db.add(entity)
    db.flush()
    db.add(
        EntityVersion(
            entity_id=entity.id,
            version_no=1,
            snapshot_json=entity_snapshot(entity),
            action_type=ProposalAction.CREATE,
            commit_source=CommitSource.DIRECT,
            saved_by_id=current_user.id,
        )
    )
    db.flush()
    prune_entity_versions(db, entity.id)
    db.commit()
    db.refresh(entity)
    return entity_read(entity)


@router.get("/{entity_id}", response_model=EntityRead)
def get_entity(
    entity_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id, set(WorldRole), db)
    return entity_read(entity)


@router.patch("/{entity_id}", response_model=EntityRead)
def update_entity(
    entity_id: str,
    payload: EntityUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id, WRITE_ROLES, db)
    entity_type = db.get(EntityType, payload.entity_type_id)
    if not entity_type or entity_type.world_id != entity.world_id:
        raise HTTPException(status_code=400, detail="Entity type does not belong to world")
    if entity_type.type_kind == EntityTypeKind.CUSTOM and (payload.body or payload.attributes):
        raise HTTPException(status_code=400, detail="Custom entity types support only name and summary")

    attributes = dict(payload.attributes or {})
    if payload.body:
        attributes["_body"] = payload.body
    entity.entity_type_id = payload.entity_type_id
    entity.name = payload.name
    entity.summary = payload.summary
    entity.attributes_json = attributes
    entity.updated_by_id = current_user.id
    entity.current_version_no += 1
    db.add(
        EntityVersion(
            entity_id=entity.id,
            version_no=entity.current_version_no,
            snapshot_json=entity_snapshot(entity),
            action_type=ProposalAction.UPDATE,
            commit_source=CommitSource.DIRECT,
            saved_by_id=current_user.id,
        )
    )
    db.flush()
    prune_entity_versions(db, entity.id)
    db.commit()
    db.refresh(entity)
    return entity_read(entity)


@router.delete("/{entity_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entity(
    entity_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id, WRITE_ROLES, db)
    db.query(AiGeneration).filter(AiGeneration.entity_id == entity_id).delete(synchronize_session=False)
    relationship_query = db.query(EntityRelationship).filter(
        or_(
            EntityRelationship.source_entity_id == entity_id,
            EntityRelationship.target_entity_id == entity_id,
        )
    )
    relationship_ids = [item.id for item in relationship_query.all()]
    if relationship_ids:
        db.query(RelationshipVersion).filter(RelationshipVersion.relationship_id.in_(relationship_ids)).delete(
            synchronize_session=False
        )
        db.query(RelationshipChangeProposal).filter(
            RelationshipChangeProposal.relationship_id.in_(relationship_ids)
        ).delete(synchronize_session=False)
    relationship_query.delete(synchronize_session=False)
    db.query(EntityChangeProposal).filter(EntityChangeProposal.entity_id == entity_id).delete(synchronize_session=False)
    db.query(EntityVersion).filter(EntityVersion.entity_id == entity_id).delete(synchronize_session=False)
    db.delete(entity)
    db.commit()
    return None
