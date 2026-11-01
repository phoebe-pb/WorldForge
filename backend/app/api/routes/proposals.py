from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.services.entity_copy import copy_entity_resources, get_copy_source

from app.api.deps import get_current_user, require_world_role
from app.api.routes.entities import entity_snapshot, prune_entity_versions, validate_entity_fields
from app.api.routes.relationships import (
    ensure_not_duplicate,
    prune_relationship_versions,
    relationship_snapshot,
    validate_endpoints,
)
from app.api.routes.worlds import OWNER_ROLES, notify_user
from app.db.session import get_db
from app.models import (
    CommitSource,
    Entity,
    EntityChangeProposal,
    EntityRelationship,
    EntityType,
    EntityTypeKind,
    EntityVersion,
    ProposalAction,
    ProposalStatus,
    RelationshipChangeProposal,
    RelationshipVersion,
    User,
    WorldMember,
    WorldRole,
)
from app.schemas import EntityProposalCreate, EntityProposalRead, ProposalResolve, ProposalReview, RelationshipProposalCreate
from app.services.proposal_merge import changed_field_paths, conflicting_field_paths, merge_changed_fields
from app.ai_assistant.entity_images import restore_display_image
from app.services.world_versions import (
    build_entity_change,
    build_relationship_change,
    create_world_version,
    entity_snapshot as world_entity_snapshot,
    relationship_snapshot as world_relationship_snapshot,
)


router = APIRouter()
SUBMIT_ROLES = {WorldRole.EDITOR, WorldRole.CO_OWNER, WorldRole.OWNER}


def proposal_title(proposal: EntityChangeProposal | RelationshipChangeProposal, db: Session) -> tuple[str, str | None]:
    if isinstance(proposal, EntityChangeProposal):
        entity = db.get(Entity, proposal.entity_id) if proposal.entity_id else None
        return entity.name if entity else proposal.proposed_snapshot_json.get("name", "Unknown entity"), None
    relationship = db.get(EntityRelationship, proposal.relationship_id) if proposal.relationship_id else None
    proposed = proposal.proposed_snapshot_json or {}
    label = relationship.label if relationship else proposed.get("label", "Unknown relationship")
    return label, label


def current_entity_snapshot(proposal: EntityChangeProposal, db: Session) -> dict | None:
    entity = db.get(Entity, proposal.entity_id) if proposal.entity_id else None
    if not entity or entity.is_deleted:
        return None
    return entity_snapshot(entity)


def current_relationship_snapshot(proposal: RelationshipChangeProposal, db: Session) -> dict | None:
    relationship = db.get(EntityRelationship, proposal.relationship_id) if proposal.relationship_id else None
    if not relationship:
        return None
    return relationship_snapshot(relationship)


def live_conflicting_fields(
    proposal: EntityChangeProposal | RelationshipChangeProposal,
    current_snapshot: dict | None,
) -> list[str]:
    """Preview approval conflicts against the latest persisted object state."""
    if proposal.status not in {ProposalStatus.PENDING, ProposalStatus.RESOLVED} or current_snapshot is None:
        return proposal.conflicting_fields_json or []
    merge_base = proposal.resolution_base_snapshot_json or proposal.base_snapshot_json or {}
    proposed_snapshot = proposal.resolved_snapshot_json or proposal.proposed_snapshot_json or {}
    return conflicting_field_paths(merge_base, current_snapshot, proposed_snapshot)


def proposal_read(proposal: EntityChangeProposal | RelationshipChangeProposal, db: Session) -> dict:
    submitter = db.get(User, proposal.submitted_by_id)
    reviewer = db.get(User, proposal.reviewed_by_id) if proposal.reviewed_by_id else None
    target_name, relationship_label = proposal_title(proposal, db)
    is_entity = isinstance(proposal, EntityChangeProposal)
    current_snapshot = current_entity_snapshot(proposal, db) if is_entity else current_relationship_snapshot(proposal, db)
    return {
        "id": proposal.id,
        "world_id": proposal.world_id,
        "target_type": "entity" if is_entity else "relationship",
        "entity_id": proposal.entity_id if is_entity else None,
        "entity_name": target_name,
        "relationship_id": None if is_entity else proposal.relationship_id,
        "relationship_label": relationship_label,
        "target_name": target_name,
        "submitted_by_name": submitter.display_name if submitter else "Unknown user",
        "action_type": proposal.action_type.value,
        "base_version_no": proposal.base_version_no,
        "base_snapshot": proposal.base_snapshot_json or {},
        "current_snapshot": current_snapshot,
        "proposed_snapshot": proposal.proposed_snapshot_json or {},
        "resolved_snapshot": proposal.resolved_snapshot_json,
        "resolved_against_version_no": proposal.resolved_against_version_no,
        "changed_fields": proposal.changed_fields_json or [],
        "conflicting_fields": live_conflicting_fields(proposal, current_snapshot),
        "status": proposal.status.value,
        "reviewed_by_name": reviewer.display_name if reviewer else None,
        "submitted_at": proposal.submitted_at,
        "reviewed_at": proposal.reviewed_at,
    }


def snapshot_from_entity_payload(payload: EntityProposalCreate, entity_type: EntityType) -> dict:
    attributes = validate_entity_fields(entity_type, dict(payload.attributes or {}))
    if payload.body:
        attributes["_body"] = payload.body
    snapshot = {
        "name": payload.name,
        "summary": payload.summary,
        "body": payload.body,
        "attributes": {key: value for key, value in attributes.items() if key != "_body"},
        "entity_type_id": payload.entity_type_id,
        "is_deleted": False,
    }
    if payload.relationship:
        snapshot["relationship"] = payload.relationship.model_dump()
    if payload.copy_source_entity_id:
        snapshot["copy_source_entity_id"] = payload.copy_source_entity_id
    return snapshot


def deleted_entity_snapshot(entity: Entity) -> dict:
    return {**entity_snapshot(entity), "is_deleted": True}


def proposal_display_image(payload, entity, db):
    if payload.action_type == ProposalAction.ROLLBACK and payload.rollback_target_version_id:
        target = db.get(EntityVersion, payload.rollback_target_version_id)
        if not target or target.entity_id != entity.id:
            raise HTTPException(404, "Entity version not found")
        return target.snapshot_json.get("display_image", entity.display_image)
    return entity.display_image


def snapshot_from_relationship_payload(payload: RelationshipProposalCreate) -> dict:
    return {
        "source_entity_id": payload.source_entity_id,
        "target_entity_id": payload.target_entity_id,
        "label": payload.label,
        "description": payload.description.strip(),
        "is_deleted": payload.action_type == ProposalAction.DELETE,
    }


def apply_entity_snapshot(entity: Entity, snapshot: dict, actor_id: str) -> None:
    attributes = dict(snapshot.get("attributes") or {})
    body = str(snapshot.get("body") or "")
    if body:
        attributes["_body"] = body
    entity.entity_type_id = snapshot["entity_type_id"]
    entity.name = snapshot["name"]
    entity.summary = snapshot.get("summary") or ""
    image_state = {key: value for key, value in (entity.attributes_json or {}).items() if key == "_display_image"}
    entity.attributes_json = {**attributes, **image_state}
    entity.updated_by_id = actor_id
    entity.current_version_no += 1


def apply_relationship_snapshot(relationship: EntityRelationship, snapshot: dict, actor_id: str) -> None:
    relationship.source_entity_id = snapshot["source_entity_id"]
    relationship.target_entity_id = snapshot["target_entity_id"]
    relationship.label = snapshot["label"]
    relationship.description = snapshot.get("description") or ""
    relationship.is_deleted = bool(snapshot.get("is_deleted", False))
    relationship.updated_by_id = actor_id
    relationship.current_version_no += 1


def proposal_notification_kwargs(proposal: EntityChangeProposal | RelationshipChangeProposal) -> dict:
    if isinstance(proposal, EntityChangeProposal):
        return {"entity_proposal_id": proposal.id}
    return {"relationship_proposal_id": proposal.id}


def notify_world_reviewers(
    db: Session,
    world_id: str,
    proposal: EntityChangeProposal | RelationshipChangeProposal,
    submitter: User,
) -> None:
    reviewers = (
        db.query(WorldMember)
        .filter(WorldMember.world_id == world_id, WorldMember.role.in_(OWNER_ROLES))
        .all()
    )
    title = "Entity proposal ready for review" if isinstance(proposal, EntityChangeProposal) else "Relationship proposal ready for review"
    target_name, _label = proposal_title(proposal, db)
    for reviewer in reviewers:
        if reviewer.user_id == submitter.id:
            continue
        notify_user(
            db,
            reviewer.user_id,
            title,
            f"{submitter.email} proposed changes to {target_name}.",
            "change_proposal",
            world_id,
            **proposal_notification_kwargs(proposal),
        )


def notify_submitter(
    db: Session,
    proposal: EntityChangeProposal | RelationshipChangeProposal,
    title: str,
    body: str,
) -> None:
    notify_user(
        db,
        proposal.submitted_by_id,
        title,
        body,
        "change_proposal_review",
        proposal.world_id,
        **proposal_notification_kwargs(proposal),
    )


def validate_relationship_snapshot(world_id: str, snapshot: dict, db: Session, excluding_id: str | None = None) -> None:
    if snapshot.get("is_deleted"):
        return
    validate_endpoints(world_id, snapshot["source_entity_id"], snapshot["target_entity_id"], db)
    ensure_not_duplicate(
        world_id,
        snapshot["source_entity_id"],
        snapshot["target_entity_id"],
        snapshot["label"],
        db,
        excluding_id=excluding_id,
    )


def validate_entity_relationship_intent(
    world_id: str,
    entity_id: str | None,
    intent: dict | None,
    db: Session,
) -> None:
    if not intent:
        return
    related = db.get(Entity, intent.get("related_entity_id"))
    if not related or related.is_deleted or related.world_id != world_id:
        raise HTTPException(status_code=400, detail="Related entity must belong to this world")
    if not entity_id:
        return
    source_id, target_id = (
        (entity_id, related.id)
        if intent.get("direction") == "outgoing"
        else (related.id, entity_id)
    )
    validate_relationship_snapshot(
        world_id,
        {
            "source_entity_id": source_id,
            "target_entity_id": target_id,
            "label": intent.get("label", ""),
            "description": "",
            "is_deleted": False,
        },
        db,
    )


@router.post("/proposals/entities", response_model=EntityProposalRead, status_code=status.HTTP_201_CREATED)
def create_entity_proposal(
    payload: EntityProposalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    membership = require_world_role(payload.world_id, current_user.id, SUBMIT_ROLES, db)
    if payload.copy_source_entity_id:
        if payload.action_type != ProposalAction.CREATE:
            raise HTTPException(400, "Only new entities can copy resources")
        get_copy_source(db, payload.copy_source_entity_id, payload.world_id)
    entity_type = db.get(EntityType, payload.entity_type_id)
    if not entity_type or entity_type.world_id != payload.world_id:
        raise HTTPException(status_code=400, detail="Entity type does not belong to world")
    if entity_type.type_kind == EntityTypeKind.CUSTOM and payload.body:
        raise HTTPException(status_code=400, detail="Custom entity types support only name and summary")

    entity = db.get(Entity, payload.entity_id) if payload.entity_id else None
    if payload.action_type == ProposalAction.CREATE:
        base_snapshot = {}
        proposed_snapshot = snapshot_from_entity_payload(payload, entity_type)
        base_version_no = None
    else:
        if not entity or entity.is_deleted:
            raise HTTPException(status_code=404, detail="Entity not found")
        if payload.world_id != entity.world_id:
            raise HTTPException(status_code=400, detail="Entity does not belong to world")
        base_snapshot = entity_snapshot(entity)
        proposed_snapshot = (
            deleted_entity_snapshot(entity)
            if payload.action_type == ProposalAction.DELETE
            else snapshot_from_entity_payload(payload, entity_type)
        )
        base_version_no = entity.current_version_no
        proposed_snapshot["display_image"] = proposal_display_image(payload, entity, db)

    validate_entity_relationship_intent(
        payload.world_id,
        entity.id if entity else None,
        proposed_snapshot.get("relationship"),
        db,
    )

    changed_fields = changed_field_paths(base_snapshot, proposed_snapshot)
    if not changed_fields:
        raise HTTPException(status_code=400, detail="Proposal does not change any fields")

    proposal = EntityChangeProposal(
        world_id=payload.world_id,
        entity_id=entity.id if entity else None,
        submitted_by_id=current_user.id,
        action_type=payload.action_type,
        base_version_no=base_version_no,
        base_snapshot_json=base_snapshot,
        proposed_snapshot_json=proposed_snapshot,
        changed_fields_json=changed_fields,
    )
    db.add(proposal)
    db.flush()
    if membership.role == WorldRole.EDITOR:
        notify_world_reviewers(db, payload.world_id, proposal, current_user)
    db.commit()
    db.refresh(proposal)
    return proposal_read(proposal, db)


@router.post("/proposals/relationships", response_model=EntityProposalRead, status_code=status.HTTP_201_CREATED)
def create_relationship_proposal(
    payload: RelationshipProposalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    membership = require_world_role(payload.world_id, current_user.id, SUBMIT_ROLES, db)
    if payload.action_type in {ProposalAction.UPDATE, ProposalAction.DELETE, ProposalAction.ROLLBACK}:
        if not payload.relationship_id:
            raise HTTPException(status_code=400, detail="Relationship id is required")
        relationship = db.get(EntityRelationship, payload.relationship_id)
        if not relationship or relationship.is_deleted:
            raise HTTPException(status_code=404, detail="Relationship not found")
        if relationship.world_id != payload.world_id:
            raise HTTPException(status_code=400, detail="Relationship does not belong to world")
        base_snapshot = relationship_snapshot(relationship)
        proposed_snapshot = snapshot_from_relationship_payload(payload)
        base_version_no = relationship.current_version_no
    else:
        relationship = None
        base_snapshot = {}
        proposed_snapshot = snapshot_from_relationship_payload(payload)
        base_version_no = None

    validate_relationship_snapshot(
        payload.world_id,
        proposed_snapshot,
        db,
        excluding_id=relationship.id if relationship else None,
    )
    changed_fields = changed_field_paths(base_snapshot, proposed_snapshot)
    if not changed_fields:
        raise HTTPException(status_code=400, detail="Proposal does not change any fields")

    proposal = RelationshipChangeProposal(
        world_id=payload.world_id,
        relationship_id=relationship.id if relationship else None,
        submitted_by_id=current_user.id,
        action_type=payload.action_type,
        base_version_no=base_version_no,
        base_snapshot_json=base_snapshot,
        proposed_snapshot_json=proposed_snapshot,
        changed_fields_json=changed_fields,
    )
    db.add(proposal)
    db.flush()
    if membership.role == WorldRole.EDITOR:
        notify_world_reviewers(db, payload.world_id, proposal, current_user)
    db.commit()
    db.refresh(proposal)
    return proposal_read(proposal, db)


@router.get("/worlds/{world_id}/proposals", response_model=list[EntityProposalRead])
def list_world_proposals(
    world_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    membership = require_world_role(world_id, current_user.id, SUBMIT_ROLES, db)
    entity_query = db.query(EntityChangeProposal).filter(EntityChangeProposal.world_id == world_id)
    relationship_query = db.query(RelationshipChangeProposal).filter(RelationshipChangeProposal.world_id == world_id)
    if membership.role not in OWNER_ROLES:
        entity_query = entity_query.filter(EntityChangeProposal.submitted_by_id == current_user.id)
        relationship_query = relationship_query.filter(RelationshipChangeProposal.submitted_by_id == current_user.id)
    entity_proposals = entity_query.all()
    relationship_proposals = relationship_query.all()
    proposals = sorted(
        [*entity_proposals, *relationship_proposals],
        key=lambda item: (item.submitted_at or datetime.min, item.id),
        reverse=True,
    )
    from app.ai_assistant.image_routes import list_image_proposals
    rows = [proposal_read(proposal, db) for proposal in proposals]
    rows.extend(list_image_proposals(db, world_id, current_user.id, membership.role))
    return sorted(rows, key=lambda item: (datetime.fromisoformat(str(item["submitted_at"])).replace(tzinfo=None), item["id"]), reverse=True)


@router.get("/proposals/entities/{proposal_id}", response_model=EntityProposalRead)
def get_entity_proposal(
    proposal_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proposal = db.get(EntityChangeProposal, proposal_id)
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    require_world_role(proposal.world_id, current_user.id, OWNER_ROLES, db)
    return proposal_read(proposal, db)


@router.get("/proposals/relationships/{proposal_id}", response_model=EntityProposalRead)
def get_relationship_proposal(
    proposal_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proposal = db.get(RelationshipChangeProposal, proposal_id)
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    require_world_role(proposal.world_id, current_user.id, OWNER_ROLES, db)
    return proposal_read(proposal, db)


@router.patch("/proposals/entities/{proposal_id}", response_model=EntityProposalRead)
def update_entity_proposal(
    proposal_id: str,
    payload: EntityProposalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proposal = db.get(EntityChangeProposal, proposal_id)
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    if proposal.submitted_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the submitter can edit this proposal")
    if proposal.status != ProposalStatus.PENDING:
        raise HTTPException(status_code=400, detail="Only pending proposals can be edited")
    if payload.world_id != proposal.world_id or payload.action_type != proposal.action_type:
        raise HTTPException(status_code=400, detail="Proposal target cannot be changed")
    entity_type = db.get(EntityType, payload.entity_type_id)
    if not entity_type or entity_type.world_id != proposal.world_id:
        raise HTTPException(status_code=400, detail="Entity type does not belong to world")
    if entity_type.type_kind == EntityTypeKind.CUSTOM and payload.body:
        raise HTTPException(status_code=400, detail="Custom entity types support only name and summary")
    previous_relationship = (proposal.proposed_snapshot_json or {}).get("relationship")
    if proposal.action_type == ProposalAction.CREATE:
        proposed_snapshot = snapshot_from_entity_payload(payload, entity_type)
        copy_source = (proposal.proposed_snapshot_json or {}).get("copy_source_entity_id")
        if copy_source:
            proposed_snapshot["copy_source_entity_id"] = copy_source
    else:
        if payload.entity_id != proposal.entity_id:
            raise HTTPException(status_code=400, detail="Proposal target cannot be changed")
        entity = db.get(Entity, proposal.entity_id)
        if not entity or entity.is_deleted:
            raise HTTPException(status_code=404, detail="Entity not found")
        proposed_snapshot = (
            deleted_entity_snapshot(entity)
            if proposal.action_type == ProposalAction.DELETE
            else snapshot_from_entity_payload(payload, entity_type)
        )
    if previous_relationship and "relationship" not in proposed_snapshot:
        proposed_snapshot["relationship"] = previous_relationship
    if proposal.entity_id:
        if proposal.action_type == ProposalAction.ROLLBACK and not payload.rollback_target_version_id:
            proposed_snapshot["display_image"] = proposal.proposed_snapshot_json.get("display_image", entity.display_image)
        else:
            proposed_snapshot["display_image"] = proposal_display_image(payload, entity, db)
    validate_entity_relationship_intent(
        proposal.world_id,
        proposal.entity_id,
        proposed_snapshot.get("relationship"),
        db,
    )
    changed_fields = changed_field_paths(proposal.base_snapshot_json or {}, proposed_snapshot)
    if not changed_fields:
        raise HTTPException(status_code=400, detail="Proposal does not change any fields")
    proposal.proposed_snapshot_json = proposed_snapshot
    proposal.resolved_snapshot_json = None
    proposal.resolution_base_snapshot_json = None
    proposal.resolved_against_version_no = None
    proposal.changed_fields_json = changed_fields
    proposal.conflicting_fields_json = []
    db.commit()
    db.refresh(proposal)
    return proposal_read(proposal, db)


@router.patch("/proposals/relationships/{proposal_id}", response_model=EntityProposalRead)
def update_relationship_proposal(
    proposal_id: str,
    payload: RelationshipProposalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proposal = db.get(RelationshipChangeProposal, proposal_id)
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    if proposal.submitted_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the submitter can edit this proposal")
    if proposal.status != ProposalStatus.PENDING:
        raise HTTPException(status_code=400, detail="Only pending proposals can be edited")
    if payload.world_id != proposal.world_id or payload.action_type != proposal.action_type:
        raise HTTPException(status_code=400, detail="Proposal target cannot be changed")
    if proposal.action_type in {ProposalAction.UPDATE, ProposalAction.DELETE, ProposalAction.ROLLBACK}:
        if payload.relationship_id != proposal.relationship_id:
            raise HTTPException(status_code=400, detail="Proposal target cannot be changed")
        relationship = db.get(EntityRelationship, proposal.relationship_id)
        if not relationship or relationship.is_deleted:
            raise HTTPException(status_code=404, detail="Relationship not found")
    else:
        relationship = None
    proposed_snapshot = snapshot_from_relationship_payload(payload)
    validate_relationship_snapshot(
        proposal.world_id,
        proposed_snapshot,
        db,
        excluding_id=relationship.id if relationship else None,
    )
    changed_fields = changed_field_paths(proposal.base_snapshot_json or {}, proposed_snapshot)
    if not changed_fields:
        raise HTTPException(status_code=400, detail="Proposal does not change any fields")
    proposal.proposed_snapshot_json = proposed_snapshot
    proposal.resolved_snapshot_json = None
    proposal.resolution_base_snapshot_json = None
    proposal.resolved_against_version_no = None
    proposal.changed_fields_json = changed_fields
    proposal.conflicting_fields_json = []
    db.commit()
    db.refresh(proposal)
    return proposal_read(proposal, db)


def resolve_proposal_conflict(
    proposal: EntityChangeProposal | RelationshipChangeProposal,
    resolved_snapshot: dict,
    current_snapshot: dict,
    current_version_no: int,
) -> None:
    # A reviewer is explicitly selecting the final value for every conflict.
    # Record the live snapshot used for that decision; approval will compare
    # against it again so later concurrent writes cannot be overwritten.
    changed_fields = changed_field_paths(current_snapshot, resolved_snapshot)
    proposal.status = ProposalStatus.RESOLVED
    proposal.resolved_snapshot_json = resolved_snapshot
    proposal.resolution_base_snapshot_json = current_snapshot
    proposal.resolved_against_version_no = current_version_no
    proposal.changed_fields_json = changed_fields
    proposal.conflicting_fields_json = []


RESOLVABLE_STATUSES = {ProposalStatus.PENDING, ProposalStatus.CONFLICT, ProposalStatus.RESOLVED}


def ensure_has_live_conflicts(
    proposal: EntityChangeProposal | RelationshipChangeProposal,
    current_snapshot: dict,
) -> None:
    # Reviewers can resolve as soon as the live preview shows a conflict,
    # without first making an approval attempt that is bound to fail.
    if not live_conflicting_fields(proposal, current_snapshot):
        raise HTTPException(status_code=400, detail="Only conflicted proposals can be resolved")


@router.post("/proposals/entities/{proposal_id}/resolve", response_model=EntityProposalRead)
def resolve_entity_proposal(
    proposal_id: str,
    payload: ProposalResolve,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proposal = db.get(EntityChangeProposal, proposal_id)
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    require_world_role(proposal.world_id, current_user.id, OWNER_ROLES, db)
    if proposal.status not in RESOLVABLE_STATUSES:
        raise HTTPException(status_code=400, detail="Only conflicted proposals can be resolved")
    entity = db.get(Entity, proposal.entity_id) if proposal.entity_id else None
    if not entity or entity.is_deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    current_snapshot = entity_snapshot(entity)
    ensure_has_live_conflicts(proposal, current_snapshot)
    resolve_proposal_conflict(
        proposal,
        payload.resolved_snapshot,
        current_snapshot,
        entity.current_version_no,
    )
    db.commit()
    db.refresh(proposal)
    return proposal_read(proposal, db)


@router.post("/proposals/relationships/{proposal_id}/resolve", response_model=EntityProposalRead)
def resolve_relationship_proposal(
    proposal_id: str,
    payload: ProposalResolve,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proposal = db.get(RelationshipChangeProposal, proposal_id)
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    require_world_role(proposal.world_id, current_user.id, OWNER_ROLES, db)
    if proposal.status not in RESOLVABLE_STATUSES:
        raise HTTPException(status_code=400, detail="Only conflicted proposals can be resolved")
    relationship = db.get(EntityRelationship, proposal.relationship_id) if proposal.relationship_id else None
    if not relationship:
        raise HTTPException(status_code=404, detail="Relationship not found")
    current_snapshot = relationship_snapshot(relationship)
    ensure_has_live_conflicts(proposal, current_snapshot)
    validate_relationship_snapshot(proposal.world_id, payload.resolved_snapshot, db, excluding_id=relationship.id)
    resolve_proposal_conflict(
        proposal,
        payload.resolved_snapshot,
        current_snapshot,
        relationship.current_version_no,
    )
    db.commit()
    db.refresh(proposal)
    return proposal_read(proposal, db)


def review_change_proposal(
    proposal: EntityChangeProposal | RelationshipChangeProposal,
    payload: ProposalReview,
    current_user: User,
    db: Session,
) -> dict:
    require_world_role(proposal.world_id, current_user.id, OWNER_ROLES, db)
    if proposal.status not in {ProposalStatus.PENDING, ProposalStatus.CONFLICT, ProposalStatus.RESOLVED}:
        raise HTTPException(status_code=400, detail="Proposal has already been reviewed")
    if payload.decision == ProposalStatus.REJECTED:
        proposal.status = ProposalStatus.REJECTED
        proposal.reviewed_by_id = current_user.id
        proposal.reviewed_at = datetime.utcnow()
        notify_submitter(db, proposal, "Proposal rejected", "Your proposed change was rejected.")
        db.commit()
        db.refresh(proposal)
        return proposal_read(proposal, db)
    if payload.decision != ProposalStatus.APPROVED:
        raise HTTPException(status_code=422, detail="Decision must be approved or rejected")

    committed_at = datetime.utcnow()
    applied = (
        apply_entity_proposal(proposal, current_user, db, committed_at)
        if isinstance(proposal, EntityChangeProposal)
        else apply_relationship_proposal(proposal, current_user, db, committed_at)
    )
    if not applied:
        db.commit()
        db.refresh(proposal)
        return proposal_read(proposal, db)
    proposal.status = ProposalStatus.APPROVED
    proposal.reviewed_by_id = current_user.id
    proposal.reviewed_at = committed_at
    proposal.conflicting_fields_json = []
    notify_submitter(db, proposal, "Proposal approved", "Your proposed change was approved and merged.")
    db.commit()
    db.refresh(proposal)
    return proposal_read(proposal, db)


def apply_entity_relationship_intent(
    entity_proposal: EntityChangeProposal,
    entity: Entity,
    snapshot: dict,
    current_user: User,
    db: Session,
    committed_at: datetime,
) -> None:
    intent = snapshot.get("relationship")
    if not intent:
        return
    source_id, target_id = (
        (entity.id, intent["related_entity_id"])
        if intent["direction"] == "outgoing"
        else (intent["related_entity_id"], entity.id)
    )
    proposed_snapshot = {
        "source_entity_id": source_id,
        "target_entity_id": target_id,
        "label": intent["label"],
        "description": "",
        "is_deleted": False,
    }
    validate_relationship_snapshot(entity.world_id, proposed_snapshot, db)
    relationship_proposal = RelationshipChangeProposal(
        world_id=entity.world_id,
        relationship_id=None,
        submitted_by_id=entity_proposal.submitted_by_id,
        action_type=ProposalAction.CREATE,
        base_version_no=None,
        base_snapshot_json={},
        proposed_snapshot_json=proposed_snapshot,
        changed_fields_json=changed_field_paths({}, proposed_snapshot),
        status=ProposalStatus.APPROVED,
        reviewed_by_id=current_user.id,
        submitted_at=entity_proposal.submitted_at,
        reviewed_at=committed_at,
    )
    db.add(relationship_proposal)
    db.flush()
    apply_relationship_proposal(relationship_proposal, current_user, db, committed_at)


def apply_entity_proposal(
    proposal: EntityChangeProposal,
    current_user: User,
    db: Session,
    committed_at: datetime,
) -> bool:
    proposed_snapshot = proposal.resolved_snapshot_json or proposal.proposed_snapshot_json or {}
    if proposal.action_type == ProposalAction.CREATE:
        entity_type = db.get(EntityType, proposed_snapshot.get("entity_type_id"))
        if not entity_type or entity_type.world_id != proposal.world_id:
            raise HTTPException(status_code=400, detail="Entity type does not belong to world")
        entity = Entity(
            world_id=proposal.world_id,
            entity_type_id=proposed_snapshot["entity_type_id"],
            name=proposed_snapshot["name"],
            summary=proposed_snapshot.get("summary") or "",
            attributes_json=dict(proposed_snapshot.get("attributes") or {}),
            created_by_id=proposal.submitted_by_id,
            updated_by_id=current_user.id,
        )
        db.add(entity)
        db.flush()
        entity.body = proposed_snapshot.get("body") or ""
        if proposed_snapshot.get("copy_source_entity_id"):
            copy_entity_resources(db, proposed_snapshot["copy_source_entity_id"], entity, current_user.id)
        proposal.entity_id = entity.id
        version = EntityVersion(
            entity_id=entity.id,
            version_no=entity.current_version_no,
            snapshot_json=entity_snapshot(entity),
            action_type=ProposalAction.CREATE,
            commit_source=CommitSource.APPROVED_PROPOSAL,
            approved_proposal_id=proposal.id,
            saved_by_id=current_user.id,
        )
        db.add(version)
        db.flush()
        prune_entity_versions(db, entity.id)
        create_world_version(
            db,
            world_id=proposal.world_id,
            title=f"Approved creation of {entity.name}",
            commit_source=CommitSource.APPROVED_PROPOSAL,
            submitted_by_id=proposal.submitted_by_id,
            approved_by_id=current_user.id,
            committed_by_id=current_user.id,
            committed_at=committed_at,
            changes=[
                build_entity_change(
                    action_type=ProposalAction.CREATE,
                    entity_id=entity.id,
                    target_name=entity.name,
                    before_snapshot=None,
                    after_snapshot=world_entity_snapshot(entity),
                    entity_version_id=version.id,
                )
            ],
        )
        apply_entity_relationship_intent(proposal, entity, proposed_snapshot, current_user, db, committed_at)
        return True

    entity = db.get(Entity, proposal.entity_id)
    if not entity or entity.is_deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    current_snapshot = entity_snapshot(entity)
    current_world_snapshot = world_entity_snapshot(entity)
    merge_base = (
        proposal.resolution_base_snapshot_json
        if proposal.status == ProposalStatus.RESOLVED and proposal.resolution_base_snapshot_json is not None
        else proposal.base_snapshot_json or {}
    )
    conflicts = conflicting_field_paths(merge_base, current_snapshot, proposed_snapshot)
    if conflicts:
        proposal.status = ProposalStatus.CONFLICT
        proposal.conflicting_fields_json = conflicts
        notify_submitter(db, proposal, "Proposal needs resolution", "Your proposed change has conflicts for review.")
        return False

    changed_fields = proposal.changed_fields_json or changed_field_paths(merge_base, proposed_snapshot)
    final_snapshot = merge_changed_fields(current_snapshot, proposed_snapshot, changed_fields)
    if proposal.action_type == ProposalAction.DELETE:
        entity.is_deleted = True
        entity.updated_by_id = current_user.id
        entity.current_version_no += 1
        connected_relationships = (
            db.query(EntityRelationship)
            .filter(
                EntityRelationship.world_id == entity.world_id,
                EntityRelationship.is_deleted.is_(False),
                (EntityRelationship.source_entity_id == entity.id) | (EntityRelationship.target_entity_id == entity.id),
            )
            .all()
        )
        for relationship in connected_relationships:
            relationship.is_deleted = True
            relationship.updated_by_id = current_user.id
        version = EntityVersion(
            entity_id=entity.id,
            version_no=entity.current_version_no,
            snapshot_json={**entity_snapshot(entity), "is_deleted": True},
            action_type=ProposalAction.DELETE,
            commit_source=CommitSource.APPROVED_PROPOSAL,
            approved_proposal_id=proposal.id,
            saved_by_id=current_user.id,
        )
        db.add(version)
        db.flush()
        prune_entity_versions(db, entity.id)
        create_world_version(
            db,
            world_id=proposal.world_id,
            title=f"Approved deletion of {entity.name}",
            commit_source=CommitSource.APPROVED_PROPOSAL,
            submitted_by_id=proposal.submitted_by_id,
            approved_by_id=current_user.id,
            committed_by_id=current_user.id,
            committed_at=committed_at,
            changes=[
                build_entity_change(
                    action_type=ProposalAction.DELETE,
                    entity_id=entity.id,
                    target_name=entity.name,
                    before_snapshot=current_world_snapshot,
                    after_snapshot=world_entity_snapshot(entity),
                    entity_version_id=version.id,
                )
            ],
        )
        return True

    entity_type = db.get(EntityType, final_snapshot.get("entity_type_id"))
    if not entity_type or entity_type.world_id != entity.world_id:
        raise HTTPException(status_code=400, detail="Entity type does not belong to world")
    apply_entity_snapshot(entity, final_snapshot, current_user.id)
    if "display_image" in final_snapshot and final_snapshot["display_image"] != current_snapshot.get("display_image"):
        restore_display_image(db, entity, final_snapshot["display_image"], current_user.id)
    version = EntityVersion(
        entity_id=entity.id,
        version_no=entity.current_version_no,
        snapshot_json=entity_snapshot(entity),
        action_type=proposal.action_type,
        commit_source=CommitSource.APPROVED_PROPOSAL,
        approved_proposal_id=proposal.id,
        saved_by_id=current_user.id,
    )
    db.add(version)
    db.flush()
    prune_entity_versions(db, entity.id)
    create_world_version(
        db,
        world_id=proposal.world_id,
        title=f"Approved {proposal.action_type.value} of {entity.name}",
        commit_source=CommitSource.APPROVED_PROPOSAL,
        submitted_by_id=proposal.submitted_by_id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
        committed_at=committed_at,
        changes=[
            build_entity_change(
                action_type=proposal.action_type,
                entity_id=entity.id,
                target_name=entity.name,
                before_snapshot=current_world_snapshot,
                after_snapshot=world_entity_snapshot(entity),
                entity_version_id=version.id,
            )
        ],
    )
    apply_entity_relationship_intent(proposal, entity, final_snapshot, current_user, db, committed_at)
    return True


def apply_relationship_proposal(
    proposal: RelationshipChangeProposal,
    current_user: User,
    db: Session,
    committed_at: datetime,
) -> bool:
    proposed_snapshot = proposal.resolved_snapshot_json or proposal.proposed_snapshot_json or {}
    if proposal.action_type == ProposalAction.CREATE:
        validate_relationship_snapshot(proposal.world_id, proposed_snapshot, db)
        relationship = EntityRelationship(
            world_id=proposal.world_id,
            source_entity_id=proposed_snapshot["source_entity_id"],
            target_entity_id=proposed_snapshot["target_entity_id"],
            label=proposed_snapshot["label"],
            description=proposed_snapshot.get("description") or "",
            created_by_id=proposal.submitted_by_id,
            updated_by_id=current_user.id,
        )
        db.add(relationship)
        db.flush()
        proposal.relationship_id = relationship.id
        version_action = ProposalAction.CREATE
        before_world_snapshot = None
    else:
        relationship = db.get(EntityRelationship, proposal.relationship_id)
        if not relationship:
            raise HTTPException(status_code=404, detail="Relationship not found")
        current_snapshot = relationship_snapshot(relationship)
        before_world_snapshot = world_relationship_snapshot(relationship)
        merge_base = (
            proposal.resolution_base_snapshot_json
            if proposal.status == ProposalStatus.RESOLVED and proposal.resolution_base_snapshot_json is not None
            else proposal.base_snapshot_json or {}
        )
        conflicts = conflicting_field_paths(merge_base, current_snapshot, proposed_snapshot)
        if conflicts:
            proposal.status = ProposalStatus.CONFLICT
            proposal.conflicting_fields_json = conflicts
            notify_submitter(db, proposal, "Proposal needs resolution", "Your proposed relationship change has conflicts for review.")
            return False
        changed_fields = proposal.changed_fields_json or changed_field_paths(merge_base, proposed_snapshot)
        final_snapshot = merge_changed_fields(current_snapshot, proposed_snapshot, changed_fields)
        validate_relationship_snapshot(proposal.world_id, final_snapshot, db, excluding_id=relationship.id)
        apply_relationship_snapshot(relationship, final_snapshot, current_user.id)
        version_action = proposal.action_type

    version = RelationshipVersion(
        relationship_id=relationship.id,
        version_no=relationship.current_version_no,
        snapshot_json=relationship_snapshot(relationship),
        action_type=version_action,
        commit_source=CommitSource.APPROVED_PROPOSAL,
        approved_proposal_id=proposal.id,
        saved_by_id=current_user.id,
    )
    db.add(version)
    db.flush()
    prune_relationship_versions(db, relationship.id)
    create_world_version(
        db,
        world_id=proposal.world_id,
        title=f"Approved {version_action.value} of relationship {relationship.label}",
        commit_source=CommitSource.APPROVED_PROPOSAL,
        submitted_by_id=proposal.submitted_by_id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
        committed_at=committed_at,
        changes=[
            build_relationship_change(
                action_type=version_action,
                relationship_id=relationship.id,
                target_name=relationship.label,
                before_snapshot=before_world_snapshot,
                after_snapshot=world_relationship_snapshot(relationship),
                relationship_version_id=version.id,
            )
        ],
    )
    return True


@router.post("/proposals/entities/{proposal_id}/review", response_model=EntityProposalRead)
def review_entity_proposal(
    proposal_id: str,
    payload: ProposalReview,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proposal = db.get(EntityChangeProposal, proposal_id)
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    return review_change_proposal(proposal, payload, current_user, db)


@router.post("/proposals/relationships/{proposal_id}/review", response_model=EntityProposalRead)
def review_relationship_proposal(
    proposal_id: str,
    payload: ProposalReview,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proposal = db.get(RelationshipChangeProposal, proposal_id)
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    return review_change_proposal(proposal, payload, current_user, db)
