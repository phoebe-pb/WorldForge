"""Adapt the image slot to the shared proposal merge service."""
from hashlib import sha256
from types import SimpleNamespace

from fastapi import HTTPException

from app.models import Entity, EntityResource, World
from app.services.proposal_merge import changed_field_paths, conflicting_field_paths


def target_image(db, world_id, entity_id=None, *, lock=False):
    # Serialize image commits without comparing reference settings.
    query = db.query(World).filter(World.id == world_id)
    if lock:
        query = query.with_for_update()
    world = query.populate_existing().first()
    if not world:
        raise HTTPException(404, "World not found")
    if entity_id:
        query = db.query(Entity).filter(Entity.id == entity_id, Entity.world_id == world_id,
                                        Entity.is_deleted.is_(False))
        if lock:
            query = query.with_for_update()
        entity = query.populate_existing().first()
        query = db.query(EntityResource).filter(EntityResource.entity_id == entity_id).order_by(
            EntityResource.display_order, EntityResource.created_at, EntityResource.id)
        if lock:
            query = query.with_for_update()
        resources = query.populate_existing().all()
        resource = next((row for row in resources if row.is_profile_image), resources[0] if resources else None)
        if entity and "_display_image" in (entity.attributes_json or {}) and entity.attributes_json["_display_image"] is None:
            resource = None
        data = resource.content_bytes if resource else None
        mime = resource.mime_type if resource else None
        url = resource.resource_url if resource else ""
        revision = f"{url}?v={sha256(data or b'').hexdigest()}" if resource else ""
        return {"image": revision, "target_available": entity is not None,
                "target_version": entity.current_version_no if entity else None,
                "resource": resource, "resources": resources, "content": data, "mime_type": mime,
                "world": world, "entity": entity}
    data, mime = world.cover_image_bytes, world.cover_image_mime_type
    revision = f"/worlds/{world.id}/cover?v={sha256(data or b'').hexdigest()}" if mime else ""
    return {"image": revision, "target_available": True, "target_version": None,
            "resource": None, "resources": [], "content": data, "mime_type": mime,
            "world": world, "entity": None}


def image_base(db, payload):
    state = target_image(db, payload.world_id, payload.entity_id)
    if not state["target_available"]:
        raise HTTPException(409, "The image target was deleted")
    return {"base_image": state["image"], "base_image_version_no": state["target_version"]}


def base_image_state(draft):
    snapshot = draft.context_snapshot_json
    if "base_image" in snapshot:
        return {"image": snapshot["base_image"]}
    # Legacy baselines contain only image identifiers, never compare sources.
    if draft.entity_id:
        profiles = snapshot.get("base_profiles", [])
        image = f"/entities/{draft.entity_id}/resources/{profiles[0]}/content" if profiles else ""
    else:
        cover = snapshot.get("base_cover")
        image = f"/worlds/{draft.world_id}/cover?v={cover}" if cover else ""
    return {"image": image}


def current_image_state(db, draft, *, lock=False):
    state = target_image(db, draft.world_id, draft.entity_id, lock=lock)
    image = state["image"]
    if "base_image" not in draft.context_snapshot_json:
        if draft.entity_id:
            resource = state["resource"]
            image = f"/entities/{draft.entity_id}/resources/{resource.id}/content" if resource else ""
        else:
            stamp = state["world"].cover_image_updated_at
            image = f"/worlds/{draft.world_id}/cover?v={stamp.isoformat()}" if stamp else ""
    return {"image": image, "target_version": state["target_version"],
            "target_available": state["target_available"]}


def proposed_image(draft):
    return {"image": f"/assistant/images/drafts/{draft.id}/content"}


def image_conflicts(draft, current):
    proposal = draft.context_snapshot_json.get("proposal", {})
    base = proposal.get("resolution_base_snapshot") or base_image_state(draft)
    proposed = proposal.get("resolved_snapshot") or proposed_image(draft)
    return conflicting_field_paths({"image": base["image"]}, {"image": current["image"]}, {"image": proposed["image"]})


def image_changes(draft):
    proposal = draft.context_snapshot_json["proposal"]
    base = proposal.get("resolution_base_snapshot") or base_image_state(draft)
    proposed = proposal.get("resolved_snapshot") or proposed_image(draft)
    return changed_field_paths({"image": base["image"]}, {"image": proposed["image"]})


def resolve_image_state(current, selected_image):
    from app.api.routes.proposals import resolve_proposal_conflict
    adapter = SimpleNamespace()
    resolve_proposal_conflict(adapter, {"image": selected_image}, {"image": current["image"]}, current["target_version"])
    return {"status": adapter.status.value, "resolved_snapshot": adapter.resolved_snapshot_json,
            "resolution_base_snapshot": adapter.resolution_base_snapshot_json,
            "resolved_against_version_no": adapter.resolved_against_version_no,
            "changed_fields": adapter.changed_fields_json, "conflicting_fields": adapter.conflicting_fields_json}
