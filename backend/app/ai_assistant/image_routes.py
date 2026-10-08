"""Image illustration workflow, isolated from the existing summary endpoints."""
import json
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_world_role
from app.api.routes.worlds import serialize_world
from app.db.session import get_db
from app.models import AiImageDraft, EntityResource, User, World, WorldRole
from app.schemas import ProposalResolve, ProposalReview
from . import image_provider
from .image_schemas import ImageBriefRequest, ImageAdoptRequest
from .providers import ProviderError
from .retrieval import compact_retrieve, fingerprint
from .image_proposals import base_image_state, current_image_state, image_changes, image_conflicts, proposed_image, resolve_image_state
from .routes import world_records

router = APIRouter(prefix="/api/assistant/images", tags=["AI illustrations"])
ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER, WorldRole.EDITOR}
REVIEW_ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER}


def request_data(draft):
    return {"target_kind": draft.target_kind, "target_name": draft.target_name,
            "prompt": draft.prompt, "style": draft.style, "aspect_ratio": draft.aspect_ratio}


def draft_read(draft):
    snapshot = draft.context_snapshot_json
    return {
        "id": draft.id, "world_id": draft.world_id, "entity_id": draft.entity_id,
        **request_data(draft), "status": draft.status, "created_at": draft.created_at,
        "brief": draft.visual_brief_json, "error_message": draft.error_message,
        "image_url": f"/assistant/images/drafts/{draft.id}/content" if draft.mime_type else None,
        "adoption": draft.adoption_json,
        "saved_at": snapshot.get("saved_at"),
        "proposal_status": (snapshot.get("proposal") or {}).get("status"),
        "sources": [{"key": key, "name": record["name"], "record": record,
                     "origin": snapshot["origins"][key]} for key, record in snapshot["supplied"].items()],
    }


def recover_expired(draft):
    if draft.status == "generating" and draft.generation_started_at:
        started = draft.generation_started_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) - started > timedelta(seconds=image_provider.settings.timeout_seconds + 30):
            draft.status = "prepared"
            draft.error_message = "Generation was interrupted. You can retry using this brief."


def own_draft(db, draft_id, user):
    draft = db.query(AiImageDraft).filter(AiImageDraft.id == draft_id).with_for_update().populate_existing().first()
    if not draft or draft.requested_by_id != user.id:
        raise HTTPException(404, "Image draft not found")
    membership = require_world_role(draft.world_id, user.id, ROLES, db)
    recover_expired(draft)
    return draft, membership


def ensure_fresh(db, world_id, snapshot, *, lock=False):
    current = world_records(db, world_id, lock=lock)
    changed = [key for key, value in snapshot["records"].items()
               if fingerprint(current.get(key)) != fingerprint(value)]
    if changed:
        raise HTTPException(409, {"message": "Source settings changed. Prepare a new visual brief before generating or applying this image.",
                                  "changed_sources": changed})


def image_context(records, payload):
    selected = list(dict.fromkeys(([payload.entity_id] if payload.entity_id else []) + payload.reference_ids))
    if any(f"entity:{item}" not in records for item in selected):
        raise HTTPException(400, "Selected entity does not belong to this world or was deleted")
    if len(json.dumps(records, ensure_ascii=False)) > 500000:
        raise HTTPException(413, "World exceeds the current indexing limit")
    target = records[f"entity:{payload.entity_id}"]["name"] if payload.entity_id else records["world"]["name"]
    query = f"{target}. {payload.prompt}. Appearance, landscape, architecture, clothing, species, geography, era."
    context = compact_retrieve(payload.world_id, records, query, selected)
    if payload.entity_id:
        key = f"entity:{payload.entity_id}"
        # Unlike summary generation, target body is mandatory: appearance may be stored there.
        context.supplied[key] = {**context.supplied[key], "body": records[key].get("body", "")}
    budget = image_provider.settings.context_bytes
    if len(json.dumps(context.supplied, ensure_ascii=False).encode()) > budget:
        raise ValueError("The target's full settings exceed the illustration context limit. Shorten the target settings or select fewer references.")
    # Direct neighbors provide background without becoming illustration subjects.
    for record in list(context.records.values()):
        for field in ("source_id", "target_id"):
            neighbor = record.get(field)
            key = f"entity:{neighbor}"
            if not neighbor or key in context.supplied or key not in records:
                continue
            value = {field: records[key][field] for field in ("name", "type", "summary", "attributes")}
            proposed = {**context.supplied, key: value}
            if len(json.dumps(proposed, ensure_ascii=False).encode()) <= budget:
                context.supplied = proposed
                context.records[key] = records[key]
                context.origins[key] = "retrieved"
    return context, target


@router.post("/brief", status_code=201)
def prepare(payload: ImageBriefRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_world_role(payload.world_id, user.id, ROLES, db)
    records = world_records(db, payload.world_id)
    stage = "Ollama image-context retrieval"
    try:
        context, target_name = image_context(records, payload)
        world = db.get(World, payload.world_id)
        base_cover = world.cover_image_updated_at.isoformat() if world.cover_image_updated_at else None
        base_profiles = [row.id for row in db.query(EntityResource).filter(
            EntityResource.entity_id == payload.entity_id, EntityResource.is_profile_image.is_(True)).all()] if payload.entity_id else []
        request = {**payload.model_dump(exclude={"world_id", "reference_ids", "entity_id"}), "target_name": target_name,
                   "target_key": f"entity:{payload.entity_id}" if payload.entity_id else "world",
                   "source_roles": context.origins}
        snapshot = {"records": context.records, "supplied": context.supplied, "origins": context.origins,
                    "reference_ids": payload.reference_ids, "base_cover": base_cover,
                    "base_profiles": sorted(base_profiles), "model": image_provider.settings.model,
                    "image_provider": image_provider.settings.provider, "aspect_ratio_mode": "center_crop",
                    "brief_model": image_provider.settings.brief_model}
        db.rollback()  # No database transaction remains open during the provider request.
        stage = "Gemini image context"
        brief = image_provider.prepare_brief(context.supplied, request)
        require_world_role(payload.world_id, user.id, ROLES, db)
        ensure_fresh(db, payload.world_id, snapshot)
        draft = AiImageDraft(world_id=payload.world_id, entity_id=payload.entity_id,
                             requested_by_id=user.id, target_kind=payload.target_kind, target_name=target_name,
                             prompt=payload.prompt, style=payload.style, aspect_ratio=payload.aspect_ratio,
                             status="prepared", context_snapshot_json=snapshot, visual_brief_json=brief)
        db.add(draft)
        db.commit()
        return draft_read(draft)
    except ProviderError as exc:
        message = str(exc)
        raise HTTPException(503, message if message.startswith(stage) else f"{stage}: {message}") from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.get("/drafts")
def list_drafts(world_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_world_role(world_id, user.id, ROLES, db)
    rows = db.query(AiImageDraft).filter(AiImageDraft.world_id == world_id,
        AiImageDraft.requested_by_id == user.id, AiImageDraft.status != "saved"
        ).order_by(AiImageDraft.created_at.desc(), AiImageDraft.id.desc()).limit(50).all()
    # Applied/approved records remain available for idempotency and proposal
    # history, but are no longer drafts. Filter before the visible history limit.
    for row in rows:
        recover_expired(row)
    db.commit()
    return [draft_read(row) for row in rows]


@router.post("/drafts/{draft_id}/generate")
def generate(draft_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft, _ = own_draft(db, draft_id, user)
    if draft.status == "draft":
        return draft_read(draft)  # Network retries never spend quota twice for a completed draft.
    if draft.status != "prepared":
        raise HTTPException(409, "This draft is already generating or has been applied")
    if draft.visual_brief_json["conflicts"]:
        raise HTTPException(409, "Resolve the visual brief conflicts by adjusting your request and preparing a new brief")
    ensure_fresh(db, draft.world_id, draft.context_snapshot_json)
    request = {**request_data(draft), "target_key": f"entity:{draft.entity_id}" if draft.entity_id else "world",
               "source_roles": draft.context_snapshot_json["origins"]}
    supplied, brief = draft.context_snapshot_json["supplied"], draft.visual_brief_json
    draft.context_snapshot_json = {**draft.context_snapshot_json, "model": image_provider.settings.model,
                                   "image_provider": image_provider.settings.provider, "aspect_ratio_mode": "center_crop"}
    started = datetime.now(timezone.utc)
    draft.status, draft.generation_started_at, draft.error_message = "generating", started, None
    db.commit()
    try:
        content, mime_type = image_provider.generate_image(supplied, request, brief)
        image_provider.validate_image(content, mime_type)
        db.expire_all()
        draft, _ = own_draft(db, draft_id, user)
        if draft.status != "generating" or draft.generation_started_at.replace(tzinfo=timezone.utc) != started:
            raise HTTPException(409, "This generation was superseded. Refresh image drafts.")
        # Retain a preview if settings changed during generation; applying it still checks freshness.
        draft.output_bytes, draft.mime_type, draft.status = content, mime_type, "draft"
        db.commit()
        return draft_read(draft)
    except Exception as exc:
        db.rollback()
        row = db.query(AiImageDraft).filter(AiImageDraft.id == draft_id).with_for_update().first()
        if row and row.status == "generating" and row.generation_started_at.replace(tzinfo=timezone.utc) == started:
            row.status = "prepared"
            row.error_message = str(exc) if isinstance(exc, ProviderError) else "Generation interrupted. Refresh drafts before retrying."
            db.commit()
        if isinstance(exc, ProviderError):
            raise HTTPException(503, str(exc)) from exc
        raise


@router.get("/drafts/{draft_id}/content")
def content(draft_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft = db.get(AiImageDraft, draft_id)
    if not draft:
        raise HTTPException(404, "Image draft not found")
    membership = require_world_role(draft.world_id, user.id, ROLES, db)
    if draft.requested_by_id != user.id and not (
        draft.context_snapshot_json.get("proposal") and membership.role in REVIEW_ROLES
    ):
        raise HTTPException(404, "Image draft not found")
    if not draft.mime_type or not draft.output_bytes:
        raise HTTPException(404, "This draft has no generated image")
    extension = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}[draft.mime_type]
    return Response(draft.output_bytes, media_type=draft.mime_type, headers={
        "Cache-Control": "private, no-store", "Content-Disposition": f'inline; filename="illustration-{draft.id}.{extension}"',
    })


@router.post("/drafts/{draft_id}/discard", status_code=204)
def discard(draft_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft, _ = own_draft(db, draft_id, user)
    if draft.status in {"generating", "saved", "submitted"}:
        raise HTTPException(409, "Generating, submitted or applied image drafts cannot be discarded")
    db.delete(draft)
    db.commit()
    return Response(status_code=204)


@router.post("/drafts/{draft_id}/adopt")
def adopt(draft_id: str, payload: ImageAdoptRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft, membership = own_draft(db, draft_id, user)
    require_world_role(draft.world_id, user.id, REVIEW_ROLES, db)
    if draft.status == "submitted":
        raise HTTPException(409, "Review this image through its submitted proposal")
    world = apply_image(db, draft, payload, user)
    db.commit()
    return {"draft": draft_read(draft), "world": serialize_world(world, membership.role) if world else None}


def apply_image(db, draft, payload, user, *, reviewed_context=None):
    """Apply once, shared by direct creation and approved image proposals."""
    cover = draft.target_kind == "world_cover"
    if (cover and payload.destination != "world_cover") or (not cover and payload.destination == "world_cover"):
        raise HTTPException(400, "Apply the image to its original target")
    if draft.adoption_json:
        if draft.adoption_json["destination"] != payload.destination:
            raise HTTPException(409, "This image was already applied to a different destination")
        return db.get(World, draft.world_id) if cover else None
    if draft.status not in {"draft", "submitted"} or not draft.output_bytes:
        raise HTTPException(409, "Generate and review the image before applying it")
    snapshot = reviewed_context or draft.context_snapshot_json
    ensure_fresh(db, draft.world_id, snapshot, lock=True)
    image_provider.validate_image(draft.output_bytes, draft.mime_type)
    content, mime_type = draft.output_bytes, draft.mime_type
    if payload.crop:
        try:
            content, mime_type = image_provider.crop_profile_image(content, mime_type, payload.crop.model_dump())
        except ProviderError as exc:
            raise HTTPException(422, str(exc)) from exc
    world = None
    if cover:
        world = db.get(World, draft.world_id)
        current = world.cover_image_updated_at.isoformat() if world.cover_image_updated_at else None
        if current != snapshot["base_cover"]:
            raise HTTPException(409, "The world cover changed since this brief was prepared. Prepare a new brief before replacing it.")
        world.cover_image_bytes, world.cover_image_mime_type = draft.output_bytes, draft.mime_type
        world.cover_image_updated_at = datetime.now(timezone.utc)
        adoption = {"destination": payload.destination, "world_id": draft.world_id}
    else:
        # Create entity image both retains the resource and updates the entity's
        # display image. The legacy explicit profile destination remains valid.
        profile = payload.destination in {"entity_image", "entity_profile"}
        if profile:
            profiles = db.query(EntityResource).filter(EntityResource.entity_id == draft.entity_id,
                                                      EntityResource.is_profile_image.is_(True)).all()
            if sorted(row.id for row in profiles) != snapshot["base_profiles"]:
                raise HTTPException(409, "The entity profile image changed. Prepare a new brief before replacing it.")
            for row in profiles:
                row.is_profile_image = False
        order = db.query(func.max(EntityResource.display_order)).filter(EntityResource.entity_id == draft.entity_id).scalar()
        extension = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}[mime_type]
        resource = EntityResource(entity_id=draft.entity_id, resource_url="", title=f"{draft.target_name} illustration"[:255],
                                  caption=draft.visual_brief_json["scene"], original_filename=f"illustration-{draft.id}.{extension}",
                                  mime_type=mime_type, file_size=len(content), content_bytes=content,
                                  is_profile_image=profile, display_order=(order + 1) if order is not None else 0,
                                  uploaded_by_id=user.id)
        db.add(resource)
        db.flush()
        resource.resource_url = f"/entities/{draft.entity_id}/resources/{resource.id}/content"
        adoption = {"destination": payload.destination, "entity_id": draft.entity_id, "resource_id": resource.id}
        if payload.crop:
            adoption["crop"] = payload.crop.model_dump()
    draft.status, draft.adoption_json = "saved", adoption
    return world


@router.post("/drafts/{draft_id}/save")
def save(draft_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft, _ = own_draft(db, draft_id, user)
    if draft.status not in {"prepared", "draft"}:
        raise HTTPException(409, "Only unsubmitted image drafts can be saved")
    draft.context_snapshot_json = {**draft.context_snapshot_json, "saved_at": datetime.now(timezone.utc).isoformat()}
    db.commit()
    return draft_read(draft)


def image_proposal_read(draft, db):
    proposal = draft.context_snapshot_json["proposal"]
    submitter = db.get(User, draft.requested_by_id)
    reviewer = db.get(User, proposal["reviewed_by_id"]) if proposal.get("reviewed_by_id") else None
    cover_metadata = {}
    if draft.target_kind == "world_cover" and proposal["status"] == "approved":
        world = db.get(World, draft.world_id)
        cover_metadata["cover_image_updated_at"] = world.cover_image_updated_at.isoformat() if world.cover_image_updated_at else None
    current = current_image_state(db, draft)
    conflicts = image_conflicts(draft, current) if proposal["status"] in {"pending", "conflict", "resolved"} else []
    if proposal["status"] == "conflict" and not conflicts:
        conflicts = proposal.get("conflicting_fields") or ["image"]
    return {
        "id": draft.id, "world_id": draft.world_id, "target_type": "image",
        "entity_id": draft.entity_id, "entity_name": draft.target_name, "target_name": draft.target_name,
        "submitted_by_name": submitter.display_name if submitter else "Unknown user",
        "action_type": "update" if draft.target_kind == "world_cover" else "create",
        "base_version_no": (draft.context_snapshot_json["records"].get(f"entity:{draft.entity_id}") or {}).get("version"),
        "base_snapshot": base_image_state(draft), "current_snapshot": current,
        "proposed_snapshot": {**request_data(draft), **proposed_image(draft), "image_url": f"/assistant/images/drafts/{draft.id}/content",
                              **cover_metadata},
        "resolved_snapshot": proposal.get("resolved_snapshot"),
        "resolved_against_version_no": proposal.get("resolved_against_version_no"),
        "changed_fields": image_changes(draft), "conflicting_fields": conflicts, "status": proposal["status"],
        "submitted_at": proposal["submitted_at"], "reviewed_at": proposal.get("reviewed_at"),
        "reviewed_by_name": reviewer.display_name if reviewer else None,
    }


def list_image_proposals(db, world_id, user_id, role):
    query = db.query(AiImageDraft).filter(AiImageDraft.world_id == world_id,
                                        AiImageDraft.status.in_(["submitted", "saved"]))
    if role not in REVIEW_ROLES:
        query = query.filter(AiImageDraft.requested_by_id == user_id)
    return [image_proposal_read(row, db) for row in query.all() if row.context_snapshot_json.get("proposal")]


@router.post("/drafts/{draft_id}/submit")
def submit(draft_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft, _ = own_draft(db, draft_id, user)
    if draft.context_snapshot_json.get("proposal"):
        return draft_read(draft)
    if draft.status != "draft" or not draft.output_bytes:
        raise HTTPException(409, "Generate the image before submitting a proposal")
    draft.context_snapshot_json = {**draft.context_snapshot_json, "proposal": {
        "status": "pending", "submitted_at": datetime.now(timezone.utc).isoformat(),
    }}
    draft.status = "submitted"
    db.commit()
    return draft_read(draft)


@router.post("/drafts/{draft_id}/review")
def review(draft_id: str, payload: ProposalReview, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft = db.query(AiImageDraft).filter(AiImageDraft.id == draft_id).with_for_update().populate_existing().first()
    if not draft or not draft.context_snapshot_json.get("proposal"):
        raise HTTPException(404, "Image proposal not found")
    require_world_role(draft.world_id, user.id, REVIEW_ROLES, db)
    proposal = draft.context_snapshot_json["proposal"]
    decision = payload.decision.value
    if proposal["status"] not in {"pending", "conflict", "resolved"}:
        if proposal["status"] != decision:
            raise HTTPException(409, "This image proposal has already been reviewed")
        return image_proposal_read(draft, db)
    if decision == "approved":
        current = current_image_state(db, draft, lock=True)
        conflicts = image_conflicts(draft, current)
        if conflicts or proposal["status"] == "conflict":
            draft.context_snapshot_json = {**draft.context_snapshot_json, "proposal": {
                **proposal, "status": "conflict", "conflicting_fields": conflicts or ["image"],
                "resolved_snapshot": None, "resolution_base_snapshot": None,
            }}
            db.commit()
            return image_proposal_read(draft, db)
        chosen = (proposal.get("resolved_snapshot") or proposed_image(draft))["image"]
        destination = "world_cover" if draft.target_kind == "world_cover" else "entity_image"
        if chosen == proposed_image(draft)["image"]:
            if not current["target_available"]:
                raise HTTPException(409, "The image target was deleted. Keep the current world state or reject this proposal.")
            reviewed_context = {"records": current["records"], "base_cover": current["cover"], "base_profiles": current["profiles"]} if proposal.get("resolved_snapshot") else None
            apply_image(db, draft, ImageAdoptRequest(destination=destination), user, reviewed_context=reviewed_context)
        else:
            # Keeping current is an approved no-op, just like a resolved text
            # proposal whose final values all match the live object.
            draft.status = "saved"
            draft.adoption_json = {"destination": destination, "kept_current": True}
    draft.context_snapshot_json = {**draft.context_snapshot_json, "proposal": {
        **proposal, "status": decision, "reviewed_by_id": user.id,
        "reviewed_at": datetime.now(timezone.utc).isoformat(),
    }}
    db.commit()
    return image_proposal_read(draft, db)


@router.post("/drafts/{draft_id}/resolve")
def resolve(draft_id: str, payload: ProposalResolve, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft = db.query(AiImageDraft).filter(AiImageDraft.id == draft_id).with_for_update().populate_existing().first()
    if not draft or not draft.context_snapshot_json.get("proposal"):
        raise HTTPException(404, "Image proposal not found")
    require_world_role(draft.world_id, user.id, REVIEW_ROLES, db)
    proposal = draft.context_snapshot_json["proposal"]
    if proposal["status"] != "conflict":
        raise HTTPException(400, "Only conflicted image proposals can be resolved")
    current = current_image_state(db, draft, lock=True)
    if payload.resolved_snapshot.get("resolution_base_image") != current["image"]:
        raise HTTPException(409, "The world changed while resolving this image. Refresh the proposal and review the latest state.")
    selected = payload.resolved_snapshot.get("image")
    if not isinstance(selected, str) or selected not in {current["image"], proposed_image(draft)["image"]}:
        raise HTTPException(422, "Choose the current world state or this proposal image")
    if selected == proposed_image(draft)["image"] and not current["target_available"]:
        raise HTTPException(409, "The image target was deleted. Keep the current world state or reject this proposal.")
    draft.context_snapshot_json = {**draft.context_snapshot_json, "proposal": {
        **proposal, **resolve_image_state(current, selected),
        "resolved_by_id": user.id, "resolved_at": datetime.now(timezone.utc).isoformat(),
    }}
    db.commit()
    return image_proposal_read(draft, db)
