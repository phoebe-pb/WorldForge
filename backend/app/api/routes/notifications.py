from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.routes.worlds import apply_membership, invitation_role_is_allowed
from app.db.session import get_db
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


def serialize_notification(notification: Notification, db: Session) -> dict:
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
    world = db.get(World, notification.world_id) if notification.world_id else None
    result["world_name"] = world.name if world else None
    if notification.invitation_id:
        invitation = db.get(WorldInvitation, notification.invitation_id)
        inviter = db.get(User, invitation.invited_by_id) if invitation else None
        if invitation:
            result.update({
                "invitation_status": invitation.status,
                "invitation_role": invitation.role,
                "inviter_name": inviter.display_name if inviter else None,
            })
    if notification.editor_request_id:
        request = db.get(EditorAccessRequest, notification.editor_request_id)
        requester = db.get(User, request.requested_by_id) if request else None
        if request and requester:
            result.update({
                "request_status": request.status,
                "requester_name": requester.display_name,
                "requester_email": requester.email,
                "requester_joined_at": requester.created_at,
                "requester_world_count": db.query(World).filter(World.created_by_id == requester.id).count(),
                "requester_collaboration_count": db.query(WorldMember).filter(WorldMember.user_id == requester.id, WorldMember.role != WorldRole.OWNER).count(),
                "request_message": request.message or notification.body,
            })
    if notification.entity_proposal_id:
        proposal = db.get(EntityChangeProposal, notification.entity_proposal_id)
        entity = db.get(Entity, proposal.entity_id) if proposal and proposal.entity_id else None
        if proposal:
            result.update({
                "proposal_status": proposal.status,
                "proposal_action": proposal.action_type.value,
                "proposal_target_type": "entity",
                "proposal_target_name": entity.name if entity else proposal.proposed_snapshot_json.get("name", "Entity"),
            })
    if notification.relationship_proposal_id:
        proposal = db.get(RelationshipChangeProposal, notification.relationship_proposal_id)
        relationship = db.get(EntityRelationship, proposal.relationship_id) if proposal and proposal.relationship_id else None
        if proposal:
            result.update({
                "proposal_status": proposal.status,
                "proposal_action": proposal.action_type.value,
                "proposal_target_type": "relationship",
                "proposal_target_name": relationship.label if relationship else proposal.proposed_snapshot_json.get("label", "Relationship"),
            })
    return result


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
    return [serialize_notification(notification, db) for notification in notifications]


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
