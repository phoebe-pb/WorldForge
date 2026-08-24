from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_world_role
from app.db.session import get_db
from app.models import (
    AiGeneration,
    ChangeProposal,
    Entity,
    EntityLock,
    EntityRelationship,
    EntityType,
    EntityVersion,
    User,
    WorldRole,
)
from app.schemas import EntityCreate, EntityRead, EntityUpdate


router = APIRouter()
WRITE_ROLES = {WorldRole.owner, WorldRole.co_owner, WorldRole.editor}


def entity_snapshot(entity: Entity) -> dict:
    return {
        "name": entity.name,
        "summary": entity.summary,
        "body": entity.body,
        "attributes": entity.attributes,
        "entity_type_id": entity.entity_type_id,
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
                Entity.body.ilike(needle),
            )
        )
    return query.order_by(Entity.updated_at.desc()).all()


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
    entity = Entity(**payload.model_dump(), created_by_id=current_user.id)
    db.add(entity)
    db.flush()
    db.add(
        EntityVersion(
            entity_id=entity.id,
            version_number=1,
            snapshot=entity_snapshot(entity),
            created_by_id=current_user.id,
        )
    )
    db.commit()
    db.refresh(entity)
    return entity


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
    return entity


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

    for key, value in payload.model_dump().items():
        setattr(entity, key, value)
    entity.current_version += 1
    db.add(
        EntityVersion(
            entity_id=entity.id,
            version_number=entity.current_version,
            snapshot=entity_snapshot(entity),
            created_by_id=current_user.id,
        )
    )
    db.commit()
    db.refresh(entity)
    return entity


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
    db.query(EntityRelationship).filter(
        or_(
            EntityRelationship.source_entity_id == entity_id,
            EntityRelationship.target_entity_id == entity_id,
        )
    ).delete(synchronize_session=False)
    db.query(EntityLock).filter(EntityLock.entity_id == entity_id).delete(synchronize_session=False)
    db.query(ChangeProposal).filter(ChangeProposal.entity_id == entity_id).delete(synchronize_session=False)
    db.query(EntityVersion).filter(EntityVersion.entity_id == entity_id).delete(synchronize_session=False)
    db.delete(entity)
    db.commit()
    return None
