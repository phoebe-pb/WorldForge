from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_world_role
from app.db.session import get_db
from app.models import (
    AiGeneration,
    Entity,
    EntityChangeProposal,
    EntityRelationship,
    EntityTypeKind,
    EntityTypeTemplate,
    EntityType,
    EntityVersion,
    ForumPost,
    ForumThread,
    RelationshipChangeProposal,
    RelationshipVersion,
    User,
    World,
    WorldMember,
    WorldRole,
)
from app.schemas import EntityTypeCreate, EntityTypeRead, WorldCreate, WorldRead


router = APIRouter()
OWNER_ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER}


@router.get("", response_model=list[WorldRead])
def list_worlds(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(World, WorldMember.role)
        .join(WorldMember, WorldMember.world_id == World.id)
        .filter(WorldMember.user_id == current_user.id)
        .order_by(World.created_at.desc())
        .all()
    )
    return [
        {
            "id": world.id,
            "name": world.name,
            "description": world.description,
            "created_at": world.created_at,
            "role": role,
        }
        for world, role in rows
    ]


@router.post("", response_model=WorldRead, status_code=status.HTTP_201_CREATED)
def create_world(
    payload: WorldCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    world = World(name=payload.name, summary=payload.description, created_by_id=current_user.id)
    db.add(world)
    db.flush()
    db.add(WorldMember(world_id=world.id, user_id=current_user.id, role=WorldRole.OWNER))
    templates = db.query(EntityTypeTemplate).order_by(EntityTypeTemplate.display_name).all()
    for template in templates:
        db.add(
            EntityType(
                world_id=world.id,
                template_id=template.id,
                name=template.display_name,
                type_kind=EntityTypeKind.PREDEFINED,
                created_by_id=current_user.id,
            )
        )
    db.commit()
    db.refresh(world)
    return {
        "id": world.id,
        "name": world.name,
        "description": world.description,
        "created_at": world.created_at,
        "role": WorldRole.OWNER,
    }


@router.get("/{world_id}", response_model=WorldRead)
def get_world(
    world_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    membership = require_world_role(world_id, current_user.id, set(WorldRole), db)
    world = db.get(World, world_id)
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    return {
        "id": world.id,
        "name": world.name,
        "description": world.description,
        "created_at": world.created_at,
        "role": membership.role,
    }


@router.delete("/{world_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_world(
    world_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id, OWNER_ROLES, db)
    world = db.get(World, world_id)
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    entity_ids = [row[0] for row in db.query(Entity.id).filter(Entity.world_id == world_id).all()]
    db.query(AiGeneration).filter(AiGeneration.world_id == world_id).delete(synchronize_session=False)
    relationship_ids = [
        row[0] for row in db.query(EntityRelationship.id).filter(EntityRelationship.world_id == world_id).all()
    ]
    if relationship_ids:
        db.query(RelationshipVersion).filter(RelationshipVersion.relationship_id.in_(relationship_ids)).delete(
            synchronize_session=False
        )
        db.query(RelationshipChangeProposal).filter(
            RelationshipChangeProposal.relationship_id.in_(relationship_ids)
        ).delete(synchronize_session=False)
    db.query(EntityRelationship).filter(EntityRelationship.world_id == world_id).delete(
        synchronize_session=False
    )
    if entity_ids:
        db.query(EntityChangeProposal).filter(EntityChangeProposal.entity_id.in_(entity_ids)).delete(
            synchronize_session=False
        )
        db.query(EntityVersion).filter(EntityVersion.entity_id.in_(entity_ids)).delete(
            synchronize_session=False
        )
    thread_ids = [row[0] for row in db.query(ForumThread.id).filter(ForumThread.world_id == world_id).all()]
    if thread_ids:
        db.query(ForumPost).filter(ForumPost.thread_id.in_(thread_ids)).delete(synchronize_session=False)
    db.query(ForumThread).filter(ForumThread.world_id == world_id).delete(synchronize_session=False)
    db.delete(world)
    db.commit()
    return None


@router.get("/{world_id}/entity-types", response_model=list[EntityTypeRead])
def list_entity_types(
    world_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id, set(WorldRole), db)
    return (
        db.query(EntityType)
        .filter(EntityType.world_id == world_id)
        .order_by(EntityType.created_at)
        .all()
    )


@router.post("/{world_id}/entity-types", response_model=EntityTypeRead, status_code=status.HTTP_201_CREATED)
def create_entity_type(
    world_id: str,
    payload: EntityTypeCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id, OWNER_ROLES, db)
    entity_type = EntityType(
        world_id=world_id,
        name=payload.name,
        type_kind=EntityTypeKind.CUSTOM,
        created_by_id=current_user.id,
    )
    db.add(entity_type)
    db.commit()
    db.refresh(entity_type)
    return entity_type
