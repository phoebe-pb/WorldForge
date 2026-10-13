import json
import logging
from contextlib import aclosing
import anyio
from pydantic import Field

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, require_world_role
from app.api.routes.entities import create_entity, update_entity
from app.api.routes.proposals import create_entity_proposal
from app.api.routes.relationships import create_relationship
from app.db.session import get_db, SessionLocal
from app.models import (AiGeneration, AiGenerationStatus, AiGenerationType, Entity, EntityType, EntityTypeTemplate,
                        EntityRelationship, EntityChangeProposal, User, World, WorldRole)
from app.schemas import EntityCreate, EntityUpdate, EntityProposalCreate, RelationshipCreate
from app.services.proposal_merge import changed_field_paths
from .config import settings
from .schemas import GenerateRequest, AdoptRequest
from . import providers
from .retrieval import fingerprint, compact_retrieve

router = APIRouter(prefix="/api/assistant", tags=["AI assistant"])
ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER, WorldRole.EDITOR}


class LengthAwareGenerateRequest(GenerateRequest):
    requested_words: int | None = Field(default=None, ge=1, strict=True)


class DeferredCommit:
    """Reuse existing mutations inside the caller's atomic adoption transaction."""
    def __init__(self, session):
        self.session = session

    def __getattr__(self, name):
        return getattr(self.session, name)

    def commit(self):
        self.session.flush()


def world_records(db: Session, world_id: str, lock=False):
    world_query = db.query(World).filter(World.id == world_id)
    entities_query = (
        db.query(Entity)
        .options(selectinload(Entity.entity_type).selectinload(EntityType.template)
                 .selectinload(EntityTypeTemplate.fields))
        .filter(Entity.world_id == world_id, Entity.is_deleted.is_(False))
        .order_by(Entity.id)
    )
    edges_query = db.query(EntityRelationship).filter(EntityRelationship.world_id == world_id, EntityRelationship.is_deleted.is_(False)).order_by(EntityRelationship.id)
    if lock:
        world_query, entities_query, edges_query = (q.with_for_update() for q in (world_query, entities_query, edges_query))
    world = world_query.first()
    if not world:
        raise HTTPException(404, "World not found")
    records = {"world": {"name": world.name, "description": world.description}}
    for entity in entities_query.all():
        records[f"entity:{entity.id}"] = {
            "name": entity.name, "type": entity.entity_type.name,
            "entity_type_id": entity.entity_type_id, "schema": entity.entity_type.field_schema,
            "summary": entity.summary, "body": entity.body, "attributes": entity.attributes,
            "version": entity.current_version_no,
        }
    for edge in edges_query.all():
        source, target = records.get(f"entity:{edge.source_entity_id}"), records.get(f"entity:{edge.target_entity_id}")
        if source and target:
            records[f"relationship:{edge.id}"] = {
                "name": edge.label, "source_id": edge.source_entity_id, "source_name": source["name"],
                "target_id": edge.target_entity_id, "target_name": target["name"],
                "description": edge.description, "version": edge.current_version_no,
            }
    return records


def draft_read(draft, db):
    snapshot = draft.context_snapshot_json or {}
    source_origins = snapshot.get("source_origins", {})
    adoption = snapshot.get("adoption")
    lifecycle = "draft"
    reviewed_by_id = None
    if adoption and adoption.get("proposal_id"):
        proposal = db.get(EntityChangeProposal, adoption["proposal_id"])
        adoption = {**adoption, "proposal_status": proposal.status.value if proposal else "unavailable"}
        lifecycle = adoption["proposal_status"]
        reviewed_by_id = proposal.reviewed_by_id if proposal else None
    elif adoption and adoption.get("kind") == "entity":
        lifecycle = "saved"
    elif draft.status == AiGenerationStatus.REJECTED:
        lifecycle = "discarded"  # Legacy author-discard, not an owner's rejection.
    elif draft.status == AiGenerationStatus.ACCEPTED:
        lifecycle = "unavailable"  # Legacy row without a traceable save/proposal.
    target_record = snapshot.get("records", {}).get(f"entity:{draft.entity_id}", {}) if draft.entity_id else {}
    return {
        "id": draft.id, "world_id": draft.world_id, "entity_id": draft.entity_id,
        "entity_type_id": snapshot.get("target_type", {}).get("id"),
        "name": snapshot.get("adopted_content", {}).get(
            "name", snapshot.get("target_name", target_record.get("name", ""))
        ),
        "prompt": draft.prompt,
        "text": snapshot.get("adopted_content", {}).get("summary", draft.output_text),
        "status": lifecycle, "adoption": adoption, "reviewed_by_id": reviewed_by_id,
        "sources": [{"key": key, "name": value["name"], "record": value,
                     "origin": source_origins.get(key, "world" if key == "world" else "retrieved")}
                    for key, value in snapshot.get("supplied_records", snapshot.get("records", {})).items()],
    }


def own_draft(db, draft_id, user):
    draft = db.query(AiGeneration).filter(AiGeneration.id == draft_id).with_for_update().first()
    if not draft or draft.requested_by_id != user.id:
        raise HTTPException(404, "Draft not found")
    membership = require_world_role(draft.world_id, user.id, ROLES, db)
    if (draft.context_snapshot_json or {}).get("assistant_version") != 1:
        raise HTTPException(400, "This draft belongs to the legacy AI endpoint")
    return draft, membership


def prepare_generation(payload, user, db):
    require_world_role(payload.world_id, user.id, ROLES, db)
    records = world_records(db, payload.world_id)
    if not payload.entity_id and not payload.name:
        raise HTTPException(422, "Enter an entity name")
    selected = list(dict.fromkeys(([payload.entity_id] if payload.entity_id else []) + payload.reference_ids))
    if any(f"entity:{item}" not in records for item in selected):
        raise HTTPException(400, "Selected entity does not belong to this world or was deleted")
    target_type = None
    if payload.entity_type_id:
        entity_type = db.get(EntityType, payload.entity_type_id)
        if not entity_type or entity_type.world_id != payload.world_id:
            raise HTTPException(400, "Entity type does not belong to this world")
        if payload.entity_id and records[f"entity:{payload.entity_id}"]["entity_type_id"] != entity_type.id:
            raise HTTPException(400, "Selected entity and type do not match")
        target_type = {"id": entity_type.id, "name": entity_type.name, "schema": entity_type.field_schema}
    if len(json.dumps(records, ensure_ascii=False)) > settings.max_world_chars:
        raise HTTPException(413, "World exceeds the current MVP indexing limit")
    return records, selected, target_type


def model_context(context, target_type, payload):
    lines = ["Task: " + ("replace the existing summary, preserving its facts" if payload.entity_id else "create a new entity summary")]
    current_summary = (context.records.get(f"entity:{payload.entity_id}", {}).get("summary") or "") if payload.entity_id else ""
    current_words = len(current_summary.split())
    requested_words_value = getattr(payload, "requested_words", None)
    requested_words = requested_words_value if requested_words_value is not None else "default"
    lines.append(
        f"[SUMMARY_LENGTH mode={'update' if payload.entity_id else 'create'} "
        f"current_words={current_words} requested_words={requested_words}]"
    )
    if payload.entity_id:
        lines.append("Target: " + context.records[f"entity:{payload.entity_id}"]["name"])
    elif payload.name:
        lines.append("Target: " + payload.name)
    if target_type:
        lines.append("Entity type: " + target_type["name"])
    sections = (
        ("WORLD SETTING", "world", None),
        ("USER-SELECTED REFERENCES — PRIMARY CONTEXT", "selected", "Prioritize these when answering."),
        ("DIRECT RELATIONSHIPS OF SELECTED REFERENCES", "selected_relationship", None),
        ("AUTOMATICALLY RETRIEVED CONTEXT — SECONDARY", "retrieved", "Use only for consistency and background."),
    )
    for heading, origin, guidance in sections:
        records = [record for key, record in context.supplied.items() if context.origins.get(key) == origin]
        if not records:
            continue
        lines.append(f"\n{heading}")
        if guidance:
            lines.append(guidance)
        for number, record in enumerate(records, 1):
            lines.append(f"\nReference {number}:")
            for field, value in record.items():
                if isinstance(value, list):
                    value = "\n".join(str(item) for item in value)
                elif isinstance(value, dict):
                    value = "; ".join(f"{key}: {item}" for key, item in value.items())
                lines.append(f"{field.replace('_', ' ')}: {value}")
    return "\n".join(lines)


def retain_draft(payload, user, db, context, target_type, output):
    # External generation may take time; recheck access before retaining output.
    db.expire_all()
    require_world_role(payload.world_id, user.id, ROLES, db)
    if payload.entity_id:
        target = db.get(Entity, payload.entity_id)
        if not target or target.is_deleted:
            raise HTTPException(409, "The target entity was deleted during generation. Select another target.")
        target_name = target.name
    else:
        target_name = payload.name
    draft = AiGeneration(
        world_id=payload.world_id, entity_id=payload.entity_id, requested_by_id=user.id,
        generation_type=AiGenerationType.TEXT, prompt=payload.prompt, output_text=output,
        status=AiGenerationStatus.DRAFT,
        context_snapshot_json={"assistant_version": 1, "records": context.records,
                               "supplied_records": context.supplied,
                               "source_origins": context.origins,
                               "target_name": target_name,
                               **({"target_type": target_type} if target_type else {}),
                               "embedding_model": settings.embedding_model,
                               "provider": settings.provider},
    )
    db.add(draft)
    db.commit()
    return draft_read(draft, db)


@router.post("/generate")
def generate_draft(payload: LengthAwareGenerateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    records, selected, target_type = prepare_generation(payload, user, db)
    try:
        context = compact_retrieve(payload.world_id, records, payload.prompt, selected)
        output = providers.generate(model_context(context, target_type, payload), payload.prompt)
    except providers.ProviderError as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return retain_draft(payload, user, db, context, target_type, output)


@router.post("/generate/stream")
def generate_stream(payload: LengthAwareGenerateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Authenticate and validate before opening a stream. Never reuse a dependency
    # session inside StreamingResponse (FastAPI may already have closed it).
    records, selected, target_type = prepare_generation(payload, user, db)
    user_id = user.id

    def save(context, output):
        with SessionLocal() as session:
            current_user = session.get(User, user_id)
            if not current_user:
                raise HTTPException(401, "Session expired")
            return retain_draft(payload, current_user, session, context, target_type, output)

    def event(kind, **data):
        return json.dumps({"type": kind, **data}, ensure_ascii=False) + "\n"

    async def events():
        try:
            with anyio.fail_after(settings.generation_timeout_seconds):
                yield event("status", message="Finding relevant world settings...")
                # Cancellation can abandon retrieval, but its worker only updates
                # the embedding cache. It cannot generate or persist a draft.
                context = await anyio.to_thread.run_sync(
                    compact_retrieve, payload.world_id, records, payload.prompt, selected, abandon_on_cancel=True)
                yield event("sources", sources=[{"key": key, "name": value["name"], "record": value,
                                                  "origin": context.origins[key]}
                                                 for key, value in context.supplied.items()])
                yield event("status", message="Generating draft...")
                output = ""
                async with aclosing(providers.stream_generate(model_context(context, target_type, payload), payload.prompt)) as stream:
                    async for delta in stream:
                        output += delta
                        yield event("delta", text=delta)
                await anyio.lowlevel.checkpoint()
                if not output.strip():
                    raise providers.ProviderError("The AI service returned no usable draft.")
                # Shield only the final short DB transaction, never inference.
                draft = await anyio.to_thread.run_sync(save, context, output.strip())
                yield event("done", draft=draft)
        except TimeoutError:
            yield event("error", message="Generation exceeded 3 minutes. The preview is incomplete; refresh drafts before retrying.")
        except (providers.ProviderError, ValueError) as exc:
            yield event("error", message=str(exc))
        except HTTPException as exc:
            yield event("error", message=str(exc.detail))
        except Exception:
            logging.getLogger(__name__).exception("AI streaming generation failed")
            yield event("error", message="Generation could not be completed. Refresh drafts before retrying.")

    return StreamingResponse(events(), media_type="application/x-ndjson",
                             headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})


@router.get("/drafts")
def list_drafts(world_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_world_role(world_id, user.id, ROLES, db)
    rows = db.query(AiGeneration).filter(AiGeneration.world_id == world_id, AiGeneration.requested_by_id == user.id).order_by(AiGeneration.created_at.desc()).yield_per(50)
    # Filter legacy discarded records before applying the visible history limit.
    visible = []
    for row in rows:
        snapshot = row.context_snapshot_json or {}
        adoption = snapshot.get("adoption") or {}
        if (
            snapshot.get("assistant_version") != 1
            or (row.status == AiGenerationStatus.REJECTED and not adoption)
            or adoption.get("kind") == "entity"
        ):
            continue
        visible.append(draft_read(row, db))
        if len(visible) == 50:
            break
    return visible


@router.post("/drafts/{draft_id}/discard", status_code=204)
def discard(draft_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft, _ = own_draft(db, draft_id, user)
    if (draft.context_snapshot_json or {}).get("adoption") or draft.status == AiGenerationStatus.ACCEPTED:
        raise HTTPException(409, "Submitted or saved drafts cannot be discarded. Their review history must be retained.")
    db.delete(draft)
    db.commit()
    return Response(status_code=204)


@router.post("/drafts/{draft_id}/save")
def save_draft(draft_id: str, payload: AdoptRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft, _ = own_draft(db, draft_id, user)
    if draft.status != AiGenerationStatus.DRAFT or (draft.context_snapshot_json or {}).get("adoption"):
        raise HTTPException(409, "Only an unsubmitted draft can be saved")
    draft.output_text = payload.summary
    db.commit()
    db.refresh(draft)
    return draft_read(draft, db)


@router.post("/drafts/{draft_id}/adopt")
def adopt(draft_id: str, payload: AdoptRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    draft, membership = own_draft(db, draft_id, user)
    snapshot = dict(draft.context_snapshot_json)
    request_hash = fingerprint(payload.model_dump())
    if snapshot.get("adoption"):
        if snapshot.get("adoption_hash") != request_hash:
            raise HTTPException(409, "This draft was already submitted or saved with different content")
        return draft_read(draft, db)
    if draft.status != AiGenerationStatus.DRAFT:
        raise HTTPException(409, "Discarded drafts cannot be adopted")
    target_record = snapshot.get("records", {}).get(f"entity:{draft.entity_id}", {}) if draft.entity_id else {}
    stored_name = snapshot.get("target_name", target_record.get("name"))
    if stored_name and payload.name != stored_name:
        raise HTTPException(400, "Use the entity name selected for generation")
    if draft.entity_id and payload.relationship:
        raise HTTPException(400, "Relationships can only be added when creating a new entity")
    if snapshot.get("target_type"):
        stored_type = snapshot["target_type"]
        current_type = db.get(EntityType, payload.entity_type_id)
        if payload.entity_type_id != stored_type["id"]:
            raise HTTPException(400, "Use the entity type selected for generation")
        if not draft.entity_id and (not current_type or current_type.world_id != draft.world_id):
            raise HTTPException(409, "Entity type changed. Regenerate before adopting.")
    # References explain the generated text. Editor proposals compare only
    # the summary being written; preserve the target's other live fields.
    world_records(db, draft.world_id, lock=True)
    entity = db.get(Entity, draft.entity_id) if draft.entity_id else None
    if draft.entity_id and (not entity or entity.is_deleted or entity.world_id != draft.world_id):
        raise HTTPException(409, "Restore the deleted entity before applying its summary")
    if entity and payload.entity_type_id != target_record.get("entity_type_id", entity.entity_type_id):
        raise HTTPException(400, "An AI summary update cannot change the entity type")
    fields = {"entity_type_id": entity.entity_type_id if entity else payload.entity_type_id,
              "name": entity.name if entity else payload.name,
              "summary": payload.summary, "body": entity.body if entity else "",
              "attributes": entity.attributes if entity else {}}
    base_summary = target_record.get("summary", "")
    relationship_intent = payload.relationship.model_dump() if payload.relationship else None
    # Defer the existing route's commit until the origin association is also ready.
    # No shared route or Session method is modified.
    mutation_db = DeferredCommit(db)
    try:
        if membership.role == WorldRole.EDITOR:
            proposal = create_entity_proposal(EntityProposalCreate(
                world_id=draft.world_id, entity_id=draft.entity_id,
                action_type="update" if entity else "create",
                relationship=relationship_intent, **fields), user, mutation_db)
            if entity:
                stored_proposal = db.get(EntityChangeProposal, proposal["id"])
                stored_proposal.base_snapshot_json = {**stored_proposal.base_snapshot_json, "summary": base_summary}
                stored_proposal.base_version_no = target_record.get("version", stored_proposal.base_version_no)
                stored_proposal.changed_fields_json = changed_field_paths(
                    stored_proposal.base_snapshot_json, stored_proposal.proposed_snapshot_json)
                db.flush()
            association = {"proposal_id": proposal["id"], "kind": "proposal"}
        elif entity:
            result = update_entity(entity.id, EntityUpdate(**fields), user, mutation_db)
            association = {"entity_id": result["id"], "kind": "entity"}
        else:
            result = create_entity(EntityCreate(world_id=draft.world_id, **fields), user, mutation_db)
            association = {"entity_id": result["id"], "kind": "entity"}
        if relationship_intent and membership.role != WorldRole.EDITOR:
            source_id, target_id = (
                (result["id"], relationship_intent["related_entity_id"])
                if relationship_intent["direction"] == "outgoing"
                else (relationship_intent["related_entity_id"], result["id"])
            )
            relationship = create_relationship(
                RelationshipCreate(
                    world_id=draft.world_id,
                    source_entity_id=source_id,
                    target_entity_id=target_id,
                    label=relationship_intent["label"],
                ),
                user,
                mutation_db,
            )
            association["relationship_id"] = relationship["id"]
        # Submission/save is not an approval decision. Actual review metadata
        # comes from the existing proposal, never from the author's submit click.
        # Keep the existing storage-only finalized marker so the legacy draft
        # retention job cannot delete a submitted/saved record. API/UI lifecycle
        # is derived independently in draft_read; this marker is not approval.
        draft.status = AiGenerationStatus.ACCEPTED
        draft.reviewed_by_id = None
        draft.reviewed_at = None
        draft.context_snapshot_json = {**snapshot, "adoption": association,
                                      "adoption_hash": request_hash, "adopted_content": fields}
        db.commit()
    except Exception:
        db.rollback()
        raise
    return draft_read(draft, db)
