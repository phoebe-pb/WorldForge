from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_world_role
from app.db.session import get_db
from app.models import (
    AiGeneration,
    DEFAULT_WORLD_ENTITY_TYPE_KEYS,
    Entity,
    EntityChangeProposal,
    EntityRelationship,
    EntityTypeKind,
    EntityTypeTemplate,
    EntityType,
    EntityVersion,
    EditorAccessRequest,
    EditorAccessRequestStatus,
    ForumPost,
    ForumThread,
    InvitationStatus,
    Notification,
    RelationshipChangeProposal,
    RelationshipVersion,
    User,
    World,
    WorldInvitation,
    WorldMember,
    WorldRole,
    WorldVisibility,
)
from app.schemas import (
    EditorAccessRequestRead,
    EditorAccessRequestReview,
    EntityTypeCreate,
    EntityTypeRead,
    PendingInvitationRead,
    WorldAccessRead,
    WorldAccessUpdate,
    WorldCreate,
    WorldListResponse,
    WorldRead,
    WorldWorkspaceRead,
)


router = APIRouter()
OWNER_ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER}
PUBLIC_VISIBILITIES = {
    WorldVisibility.PUBLIC_VIEW.value,
    WorldVisibility.PUBLIC_COLLABORATE.value,
    "public",
}
ROLE_PRIORITY = {
    WorldRole.VIEWER: 1,
    WorldRole.EDITOR: 2,
    WorldRole.CO_OWNER: 3,
    WorldRole.OWNER: 4,
}


def normalized_visibility(world: World) -> str:
    if world.visibility == "public":
        return WorldVisibility.PUBLIC_COLLABORATE.value
    return world.visibility


def serialize_world(world: World, role: WorldRole | None) -> dict:
    return {
        "id": world.id,
        "name": world.name,
        "description": world.description,
        "cover_page_image_url": world.cover_page_image_url,
        "visibility": normalized_visibility(world),
        "created_at": world.created_at,
        "updated_at": world.updated_at,
        "role": role,
    }


def serialize_entity(entity: Entity) -> dict:
    return {
        "id": entity.id,
        "world_id": entity.world_id,
        "entity_type_id": entity.entity_type_id,
        "name": entity.name,
        "summary": entity.summary,
        "body": entity.body,
        "attributes": entity.attributes,
        "current_version": entity.current_version,
        "created_by_name": entity.created_by_name,
        "created_at": entity.created_at,
        "updated_at": entity.updated_at,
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


def notify_user(
    db: Session,
    user_id: str,
    title: str,
    body: str,
    notification_type: str,
    world_id: str | None = None,
    invitation_id: str | None = None,
    editor_request_id: str | None = None,
    entity_proposal_id: str | None = None,
    relationship_proposal_id: str | None = None,
) -> None:
    db.add(
        Notification(
            user_id=user_id,
            world_id=world_id,
            type=notification_type,
            title=title,
            body=body,
            invitation_id=invitation_id,
            editor_request_id=editor_request_id,
            entity_proposal_id=entity_proposal_id,
            relationship_proposal_id=relationship_proposal_id,
        )
    )


def invite_user_to_world(
    db: Session,
    world: World,
    invited_user: User,
    invited_by_id: str,
    role: WorldRole,
) -> None:
    existing_member = (
        db.query(WorldMember)
        .filter(WorldMember.world_id == world.id, WorldMember.user_id == invited_user.id)
        .first()
    )
    if existing_member and ROLE_PRIORITY[existing_member.role] >= ROLE_PRIORITY[role]:
        return

    pending = (
        db.query(WorldInvitation)
        .filter(
            WorldInvitation.world_id == world.id,
            WorldInvitation.invited_user_id == invited_user.id,
            WorldInvitation.status == InvitationStatus.PENDING,
        )
        .first()
    )
    if pending:
        pending.role = role
        return

    invitation = WorldInvitation(
        world_id=world.id,
        invited_user_id=invited_user.id,
        invited_by_id=invited_by_id,
        role=role,
    )
    db.add(invitation)
    db.flush()
    notify_user(
        db,
        invited_user.id,
        f"Invitation to {world.name}",
        f"You were invited to join {world.name} as {role.value.replace('_', ' ')}.",
        "world_invitation",
        world.id,
        invitation_id=invitation.id,
    )


def apply_world_access(db: Session, world: World, payload: WorldCreate | WorldAccessUpdate, actor_id: str) -> None:
    if payload.viewer_emails:
        raise HTTPException(
            status_code=400,
            detail="Viewer access is derived from public visibility and is not assigned by invitation",
        )
    if payload.visibility != WorldVisibility.PRIVATE_GROUP and (
        payload.editor_emails or payload.co_owner_emails
    ):
        raise HTTPException(
            status_code=400,
            detail="Editor and co-owner invitations are only available for private group worlds",
        )

    invited_emails = [*payload.editor_emails, *payload.co_owner_emails]
    invited_users = users_by_email(db, invited_emails)
    world.visibility = payload.visibility.value

    for email in payload.editor_emails:
        invite_user_to_world(db, world, invited_users[email.lower()], actor_id, WorldRole.EDITOR)
    for email in payload.co_owner_emails:
        invite_user_to_world(db, world, invited_users[email.lower()], actor_id, WorldRole.CO_OWNER)

    if payload.visibility != WorldVisibility.PRIVATE_GROUP:
        pending_invitations = (
            db.query(WorldInvitation)
            .filter(
                WorldInvitation.world_id == world.id,
                WorldInvitation.status == InvitationStatus.PENDING,
            )
            .all()
        )
        for invitation in pending_invitations:
            invitation.status = InvitationStatus.REJECTED
            invitation.responded_at = datetime.utcnow()

    if payload.visibility == WorldVisibility.PRIVATE:
        db.query(WorldMember).filter(
            WorldMember.world_id == world.id,
            WorldMember.user_id != world.created_by_id,
        ).delete(synchronize_session=False)


@router.get("", response_model=WorldListResponse)
def list_worlds(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    member_rows = (
        db.query(World, WorldMember.role)
        .join(WorldMember, WorldMember.world_id == World.id)
        .filter(WorldMember.user_id == current_user.id)
        .order_by(World.updated_at.desc())
        .all()
    )
    member_rows = [
        (world, role)
        for world, role in member_rows
        if world.visibility != WorldVisibility.PRIVATE.value or world.created_by_id == current_user.id
    ]
    member_world_ids = {world.id for world, _role in member_rows}
    public_worlds = (
        db.query(World)
        .filter(World.visibility.in_(PUBLIC_VISIBILITIES), World.id.not_in(member_world_ids))
        .order_by(World.updated_at.desc())
        .all()
    )
    rows = [*member_rows, *[(world, WorldRole.VIEWER) for world in public_worlds]]
    owned_world_count = (
        db.query(World)
        .filter(World.created_by_id == current_user.id)
        .count()
    )
    collaborator_count = (
        db.query(func.count(func.distinct(WorldMember.user_id)))
        .join(World, WorldMember.world_id == World.id)
        .filter(World.created_by_id == current_user.id, WorldMember.user_id != current_user.id)
        .scalar()
        or 0
    )
    return {
        "worlds": [serialize_world(world, role) for world, role in rows],
        "total_world_count": len(rows),
        "owned_world_count": owned_world_count,
        "collaborator_count": collaborator_count,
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
        cover_page_image_url=payload.cover_page_image_url,
        visibility=payload.visibility.value,
        created_by_id=current_user.id,
    )
    db.add(world)
    db.flush()
    apply_membership(db, world.id, current_user.id, WorldRole.OWNER)
    db.flush()
    apply_world_access(db, world, payload, current_user.id)
    templates = (
        db.query(EntityTypeTemplate)
        .filter(EntityTypeTemplate.key.in_(DEFAULT_WORLD_ENTITY_TYPE_KEYS))
        .order_by(EntityTypeTemplate.display_name)
        .all()
    )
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
    pending_rows = (
        db.query(WorldInvitation, User.email)
        .join(User, User.id == WorldInvitation.invited_user_id)
        .filter(WorldInvitation.world_id == world_id, WorldInvitation.status == InvitationStatus.PENDING)
        .order_by(WorldInvitation.created_at.desc())
        .all()
    )
    return {
        "visibility": normalized_visibility(world),
        "members": [{"email": email, "role": role} for email, role in rows],
        "viewer_emails": [email for email, role in rows if role == WorldRole.VIEWER],
        "editor_emails": [email for email, role in rows if role == WorldRole.EDITOR],
        "co_owner_emails": [email for email, role in rows if role == WorldRole.CO_OWNER],
        "pending_invitations": [
            {
                "id": invitation.id,
                "email": email,
                "role": invitation.role,
                "status": invitation.status,
                "created_at": invitation.created_at,
            }
            for invitation, email in pending_rows
        ],
    }


@router.put("/{world_id}/access", response_model=WorldRead)
def update_world_access(
    world_id: str,
    payload: WorldAccessUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id, OWNER_ROLES, db)
    world = db.get(World, world_id)
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    if payload.visibility == WorldVisibility.PRIVATE and current_user.id != world.created_by_id:
        raise HTTPException(status_code=403, detail="Only the original owner can make a world private")
    apply_world_access(db, world, payload, current_user.id)
    db.commit()
    db.refresh(world)
    updated_membership = require_world_role(world_id, current_user.id, set(WorldRole), db)
    return serialize_world(world, updated_membership.role)


@router.post("/{world_id}/editor-requests", response_model=EditorAccessRequestRead, status_code=status.HTTP_201_CREATED)
def request_editor_access(
    world_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    membership = require_world_role(world_id, current_user.id, {WorldRole.VIEWER}, db)
    world = db.get(World, world_id)
    if not world:
        raise HTTPException(status_code=404, detail="World not found")
    if world.visibility != WorldVisibility.PUBLIC_COLLABORATE.value:
        raise HTTPException(status_code=400, detail="Only public collaborate worlds accept editor requests")
    if membership.role != WorldRole.VIEWER:
        raise HTTPException(status_code=400, detail="Only viewers can request editor access")
    existing = (
        db.query(EditorAccessRequest)
        .filter(
            EditorAccessRequest.world_id == world_id,
            EditorAccessRequest.requested_by_id == current_user.id,
            EditorAccessRequest.status == EditorAccessRequestStatus.PENDING,
        )
        .first()
    )
    if existing:
        return {
            "id": existing.id,
            "world_id": world.id,
            "world_name": world.name,
            "requested_by_email": current_user.email,
            "status": existing.status,
            "created_at": existing.created_at,
        }

    editor_request = EditorAccessRequest(world_id=world_id, requested_by_id=current_user.id)
    db.add(editor_request)
    db.flush()
    reviewers = (
        db.query(WorldMember)
        .filter(WorldMember.world_id == world_id, WorldMember.role.in_(OWNER_ROLES))
        .all()
    )
    for reviewer in reviewers:
        notify_user(
            db,
            reviewer.user_id,
            f"Editor request for {world.name}",
            f"{current_user.email} requested editor access.",
            "editor_access_request",
            world.id,
            editor_request_id=editor_request.id,
        )
    db.commit()
    db.refresh(editor_request)
    return {
        "id": editor_request.id,
        "world_id": world.id,
        "world_name": world.name,
        "requested_by_email": current_user.email,
        "status": editor_request.status,
        "created_at": editor_request.created_at,
    }


@router.post("/editor-requests/{request_id}/review", response_model=EditorAccessRequestRead)
def review_editor_access_request(
    request_id: str,
    payload: EditorAccessRequestReview,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    editor_request = db.get(EditorAccessRequest, request_id)
    if not editor_request:
        raise HTTPException(status_code=404, detail="Editor request not found")
    require_world_role(editor_request.world_id, current_user.id, OWNER_ROLES, db)
    if editor_request.status != EditorAccessRequestStatus.PENDING:
        raise HTTPException(status_code=400, detail="Editor request has already been reviewed")
    world = db.get(World, editor_request.world_id)
    requester = db.get(User, editor_request.requested_by_id)
    if not world or not requester:
        raise HTTPException(status_code=404, detail="Related world or user not found")

    editor_request.status = payload.decision
    editor_request.reviewed_by_id = current_user.id
    editor_request.reviewed_at = datetime.utcnow()
    if payload.decision == EditorAccessRequestStatus.APPROVED:
        apply_membership(db, editor_request.world_id, editor_request.requested_by_id, WorldRole.EDITOR)
        notify_user(
            db,
            requester.id,
            f"Editor request approved",
            f"Your editor request for {world.name} was approved.",
            "editor_access_request_reviewed",
            world.id,
            editor_request_id=editor_request.id,
        )
    else:
        notify_user(
            db,
            requester.id,
            f"Editor request rejected",
            f"Your editor request for {world.name} was rejected.",
            "editor_access_request_reviewed",
            world.id,
            editor_request_id=editor_request.id,
        )
    reviewer_notifications = (
        db.query(Notification)
        .filter(Notification.editor_request_id == editor_request.id, Notification.type == "editor_access_request")
        .all()
    )
    for notification in reviewer_notifications:
        notification.is_read = True
        notification.read_at = datetime.utcnow()
    db.commit()
    return {
        "id": editor_request.id,
        "world_id": world.id,
        "world_name": world.name,
        "requested_by_email": requester.email,
        "status": editor_request.status,
        "created_at": editor_request.created_at,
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
    db.query(Notification).filter(Notification.world_id == world_id).delete(synchronize_session=False)
    db.query(EditorAccessRequest).filter(EditorAccessRequest.world_id == world_id).delete(synchronize_session=False)
    db.query(WorldInvitation).filter(WorldInvitation.world_id == world_id).delete(synchronize_session=False)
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


@router.get("/{world_id}/workspace", response_model=WorldWorkspaceRead)
def get_world_workspace(
    world_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id, set(WorldRole), db)
    entity_types = (
        db.query(EntityType)
        .filter(EntityType.world_id == world_id)
        .order_by(EntityType.created_at)
        .all()
    )
    entities = (
        db.query(Entity)
        .filter(Entity.world_id == world_id, Entity.is_deleted.is_(False))
        .order_by(Entity.updated_at.desc())
        .all()
    )
    return {
        "entity_types": entity_types,
        "entities": [serialize_entity(entity) for entity in entities],
    }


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
    existing_type = (
        db.query(EntityType)
        .filter(EntityType.world_id == world_id, func.lower(EntityType.name) == payload.name.lower())
        .first()
    )
    if existing_type:
        raise HTTPException(status_code=409, detail="An entity type with this name already exists")
    entity_type = EntityType(
        world_id=world_id,
        name=payload.name,
        type_kind=EntityTypeKind.CUSTOM,
        custom_color=payload.color,
        custom_display_size=payload.display_size,
        created_by_id=current_user.id,
    )
    db.add(entity_type)
    db.commit()
    db.refresh(entity_type)
    return entity_type
