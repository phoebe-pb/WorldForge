from datetime import datetime
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.routes.worlds import apply_membership, invitation_role_is_allowed
from app.db.session import get_db
from app.core.images import versioned_image_response
from app.models import (
    EditorAccessRequest,
    Entity,
    EntityChangeProposal,
    EntityRelationship,
    InvitationStatus,
    Notification,
    RelationshipChangeProposal,
    User,
    World,
    WorldInvitation,
    WorldMember,
    WorldRole,
    WorldVisibility,
)
from app.schemas import InvitationResponse, NotificationRead


router = APIRouter()


@router.get("/{notification_id}/requester-avatar")
def read_requester_avatar(notification_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notification = db.get(Notification, notification_id)
    if notification is None or notification.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    request = db.get(EditorAccessRequest, notification.editor_request_id) if notification.editor_request_id else None
    user = db.get(User, request.requested_by_id) if request else None
    if user is None or user.avatar_bytes is None or user.avatar_updated_at is None:
        raise HTTPException(status_code=404, detail="No avatar available")
    return versioned_image_response(user.avatar_bytes, user.avatar_mime_type)


def serialize_notifications(notifications: list[Notification], db: Session) -> list[dict]:
    """Serialize an inbox with a bounded number of database round trips."""
    world_ids = {item.world_id for item in notifications if item.world_id}
    invitation_ids = {item.invitation_id for item in notifications if item.invitation_id}
    editor_request_ids = {item.editor_request_id for item in notifications if item.editor_request_id}
    entity_proposal_ids = {item.entity_proposal_id for item in notifications if item.entity_proposal_id}
    relationship_proposal_ids = {
        item.relationship_proposal_id for item in notifications if item.relationship_proposal_id
    }

    worlds = {
        item.id: item
        for item in db.query(World).filter(World.id.in_(world_ids)).all()
    } if world_ids else {}
    invitations = {
        item.id: item
        for item in db.query(WorldInvitation).filter(WorldInvitation.id.in_(invitation_ids)).all()
    } if invitation_ids else {}
    editor_requests = {
        item.id: item
        for item in db.query(EditorAccessRequest).filter(EditorAccessRequest.id.in_(editor_request_ids)).all()
    } if editor_request_ids else {}
    entity_proposals = {
        item.id: item
        for item in db.query(EntityChangeProposal).filter(EntityChangeProposal.id.in_(entity_proposal_ids)).all()
    } if entity_proposal_ids else {}
    relationship_proposals = {
        item.id: item
        for item in db.query(RelationshipChangeProposal)
        .filter(RelationshipChangeProposal.id.in_(relationship_proposal_ids))
        .all()
    } if relationship_proposal_ids else {}

    user_ids = {
        invitation.invited_by_id for invitation in invitations.values()
    } | {
        request.requested_by_id for request in editor_requests.values()
    }
    users = {
        item.id: item
        for item in db.query(User).filter(User.id.in_(user_ids)).all()
    } if user_ids else {}

    entity_ids = {
        proposal.entity_id for proposal in entity_proposals.values() if proposal.entity_id
    }
    entities = {
        item.id: item
        for item in db.query(Entity).filter(Entity.id.in_(entity_ids)).all()
    } if entity_ids else {}
    relationship_ids = {
        proposal.relationship_id
        for proposal in relationship_proposals.values()
        if proposal.relationship_id
    }
    relationships = {
        item.id: item
        for item in db.query(EntityRelationship).filter(EntityRelationship.id.in_(relationship_ids)).all()
    } if relationship_ids else {}

    requester_ids = {request.requested_by_id for request in editor_requests.values()}
    requester_world_counts = dict(
        db.query(World.created_by_id, func.count(World.id))
        .filter(World.created_by_id.in_(requester_ids))
        .group_by(World.created_by_id)
        .all()
    ) if requester_ids else {}
    requester_collaboration_counts = dict(
        db.query(WorldMember.user_id, func.count())
        .filter(
            WorldMember.user_id.in_(requester_ids),
            WorldMember.role != WorldRole.OWNER,
        )
        .group_by(WorldMember.user_id)
        .all()
    ) if requester_ids else {}

    results = []
    for notification in notifications:
        result = {
            "id": notification.id,
            "type": notification.type,
            "title": notification.title,
            "body": notification.body,
            "is_read": notification.is_read,
            "world_id": notification.world_id,
            "invitation_id": notification.invitation_id,
            "editor_request_id": notification.editor_request_id,
            "entity_proposal_id": notification.entity_proposal_id,
            "relationship_proposal_id": notification.relationship_proposal_id,
            "created_at": notification.created_at,
        }
        world = worlds.get(notification.world_id)
        result["world_name"] = world.name if world else None

        invitation = invitations.get(notification.invitation_id)
        if invitation:
            inviter = users.get(invitation.invited_by_id)
            result.update({
                "invitation_status": invitation.status,
                "invitation_role": invitation.role,
                "inviter_name": inviter.display_name if inviter else None,
            })

        request = editor_requests.get(notification.editor_request_id)
        if request:
            requester = users.get(request.requested_by_id)
            if requester:
                result.update({
                    "request_status": request.status,
                    "requester_name": requester.display_name,
                    "requester_avatar_url": f"/notifications/{notification.id}/requester-avatar?v={quote(requester.avatar_updated_at.isoformat())}" if requester.avatar_updated_at else None,
                    "requester_email": requester.email,
                    "requester_joined_at": requester.created_at,
                    "requester_world_count": requester_world_counts.get(requester.id, 0),
                    "requester_collaboration_count": requester_collaboration_counts.get(requester.id, 0),
                    "request_message": request.message or notification.body,
                })

        entity_proposal = entity_proposals.get(notification.entity_proposal_id)
        if entity_proposal:
            entity = entities.get(entity_proposal.entity_id)
            result.update({
                "proposal_status": entity_proposal.status,
                "proposal_action": entity_proposal.action_type.value,
                "proposal_target_type": "entity",
                "proposal_target_name": entity.name if entity else entity_proposal.proposed_snapshot_json.get("name", "Entity"),
            })

        relationship_proposal = relationship_proposals.get(notification.relationship_proposal_id)
        if relationship_proposal:
            relationship = relationships.get(relationship_proposal.relationship_id)
            result.update({
                "proposal_status": relationship_proposal.status,
                "proposal_action": relationship_proposal.action_type.value,
                "proposal_target_type": "relationship",
                "proposal_target_name": relationship.label if relationship else relationship_proposal.proposed_snapshot_json.get("label", "Relationship"),
            })
        results.append(result)
    return results


def serialize_notification(notification: Notification, db: Session) -> dict:
    return serialize_notifications([notification], db)[0]


@router.get("", response_model=list[NotificationRead])
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )
    return serialize_notifications(notifications, db)


@router.post("/{notification_id}/read", response_model=NotificationRead)
def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notification = db.get(Notification, notification_id)
    if not notification or notification.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    notification.is_read = True
    notification.read_at = datetime.utcnow()
    db.commit()
    db.refresh(notification)
    return serialize_notification(notification, db)


@router.post("/invitations/{invitation_id}/respond", status_code=status.HTTP_204_NO_CONTENT)
def respond_to_invitation(
    invitation_id: str,
    payload: InvitationResponse,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invitation = db.get(WorldInvitation, invitation_id)
    if not invitation or invitation.invited_user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Invitation not found")
    if invitation.status != InvitationStatus.PENDING:
        raise HTTPException(status_code=400, detail="Invitation has already been answered")

    world = db.get(World, invitation.world_id)
    if not world or not invitation_role_is_allowed(world.visibility, invitation.role):
        raise HTTPException(status_code=400, detail="This invitation is no longer active")
    if invitation.role not in {WorldRole.EDITOR, WorldRole.CO_OWNER}:
        raise HTTPException(status_code=400, detail="This invitation has an unsupported role")

    invitation.status = payload.decision
    invitation.responded_at = datetime.utcnow()
    if payload.decision == InvitationStatus.ACCEPTED:
        apply_membership(db, invitation.world_id, current_user.id, invitation.role)

    notifications = db.query(Notification).filter(Notification.invitation_id == invitation_id).all()
    for notification in notifications:
        notification.is_read = True
        notification.read_at = datetime.utcnow()

    db.add(
        Notification(
            user_id=invitation.invited_by_id,
            world_id=invitation.world_id,
            invitation_id=invitation.id,
            type="world_invitation_response",
            title=f"Invitation {payload.decision.value}",
            body=f"{current_user.email} {payload.decision.value} the invitation to {world.name}.",
        )
    )
    db.commit()
    return None
