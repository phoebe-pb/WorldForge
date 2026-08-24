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
    WorldVisibility,
)
from app.schemas import (
    EntityTypeCreate,
    EntityTypeRead,
    WorldAccessRead,
    WorldAccessUpdate,
    WorldCreate,
    WorldListResponse,
    WorldRead,
)


router = APIRouter()
OWNER_ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER}
ROLE_PRIORITY = {
    WorldRole.VIEWER: 1,
    WorldRole.EDITOR: 2,
    WorldRole.CO_OWNER: 3,
    WorldRole.OWNER: 4,
}


def serialize_world(world: World, role: WorldRole | None) -> dict:
    return {
        "id": world.id,
        "name": world.name,
        "description": world.description,
        "visibility": world.visibility,
        "created_at": world.created_at,
        "role": role,
    }


def apply_membership(db: Session, world_id: str, user_id: str, role: WorldRole) -> None:
    membership = (
        db.query(WorldMember)
        .filter(WorldMember.world_id == world_id, WorldMember.user_id == user_id)
        .first()
    )
    if not membership:
        db.add(WorldMember(world_id=world_id, user_id=user_id, role=role))
        return
    if ROLE_PRIORITY[role] > ROLE_PRIORITY[membership.role]:
        membership.role = role


def users_by_email(db: Session, emails: list[str]) -> dict[str, User]:
    normalized = {email.lower() for email in emails if email}
    if not normalized:
        return {}
    users = db.query(User).filter(User.email.in_(normalized)).all()
    found = {user.email.lower(): user for user in users}
    missing = sorted(normalized - set(found))
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"These users must register before they can be invited: {', '.join(missing)}",
        )
    return found


def apply_world_access(db: Session, world: World, payload: WorldCreate | WorldAccessUpdate) -> None:
    invited_emails = [
        *payload.viewer_emails,
        *payload.editor_emails,
        *payload.co_owner_emails,
    ]
    invited_users = users_by_email(db, invited_emails)
    world.visibility = payload.visibility.value
    memberships = db.query(WorldMember).filter(WorldMember.world_id == world.id).all()
    owner_ids = {membership.user_id for membership in memberships if membership.role == WorldRole.OWNER}
    for membership in memberships:
        if membership.user_id not in owner_ids:
            db.delete(membership)
    db.flush()

    if payload.visibility == WorldVisibility.PUBLIC:
        for user in db.query(User).all():
            if user.id in owner_ids:
                continue
            apply_membership(db, world.id, user.id, WorldRole.VIEWER)
        db.flush()

    for email in payload.viewer_emails:
        apply_membership(db, world.id, invited_users[email.lower()].id, WorldRole.VIEWER)
    for email in payload.editor_emails:
        apply_membership(db, world.id, invited_users[email.lower()].id, WorldRole.EDITOR)
    for email in payload.co_owner_emails:
        apply_membership(db, world.id, invited_users[email.lower()].id, WorldRole.CO_OWNER)


@router.get("", response_model=WorldListResponse)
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
    return {
        "worlds": [serialize_world(world, role) for world, role in rows],
        "total_world_count": db.query(World).count(),
    }


@router.post("", response_model=WorldRead, status_code=status.HTTP_201_CREATED)
def create_world(
    payload: WorldCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    world = World(
        name=payload.name,
        summary=payload.description,
        visibility=payload.visibility.value,
        created_by_id=current_user.id,
    )
    db.add(world)
    db.flush()
    apply_membership(db, world.id, current_user.id, WorldRole.OWNER)
    db.flush()
    apply_world_access(db, world, payload)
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
    return serialize_world(world, WorldRole.OWNER)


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
    return serialize_world(world, membership.role)


@router.get("/{world_id}/access", response_model=WorldAccessRead)
def get_world_access(
    world_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id, OWNER_ROLES, db)
    world = db.get(World, world_id)
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    rows = (
        db.query(User.email, WorldMember.role)
        .join(WorldMember, WorldMember.user_id == User.id)
        .filter(WorldMember.world_id == world_id)
        .order_by(User.email)
        .all()
    )
    return {
        "visibility": world.visibility,
        "viewer_emails": [email for email, role in rows if role == WorldRole.VIEWER],
        "editor_emails": [email for email, role in rows if role == WorldRole.EDITOR],
        "co_owner_emails": [email for email, role in rows if role == WorldRole.CO_OWNER],
    }


@router.put("/{world_id}/access", response_model=WorldRead)
def update_world_access(
    world_id: str,
    payload: WorldAccessUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    membership = require_world_role(world_id, current_user.id, OWNER_ROLES, db)
    world = db.get(World, world_id)
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    if membership.role == WorldRole.CO_OWNER and current_user.email not in payload.co_owner_emails:
        payload.co_owner_emails.append(current_user.email)
    apply_world_access(db, world, payload)
    db.commit()
    db.refresh(world)
    updated_membership = require_world_role(world_id, current_user.id, set(WorldRole), db)
    return serialize_world(world, updated_membership.role)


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
