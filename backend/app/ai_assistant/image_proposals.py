"""Image adapters for the existing proposal merge/resolution service.

An illustration is atomic: its pixels cannot be merged as text fields. Its
revision includes its saved context, and the cover revision for replacements.
Entity display-image replacements include the current profile resource IDs.
"""
from types import SimpleNamespace

from app.models import EntityResource, World
from app.services.proposal_merge import changed_field_paths, conflicting_field_paths
from .retrieval import fingerprint
from .routes import world_records


def image_state(records, cover, profiles=None):
    revision = {"records": records, "cover": cover}
    if profiles is not None:
        revision["profiles"] = profiles
    return "state:" + fingerprint(revision)


def base_image_state(draft):
    snapshot = draft.context_snapshot_json
    cover = snapshot["base_cover"] if draft.target_kind == "world_cover" else None
    profiles = snapshot["base_profiles"] if draft.entity_id else None
    return {"image": image_state(snapshot["records"], cover, profiles), "records": snapshot["records"], "cover": cover,
            "profiles": profiles}


def current_image_state(db, draft, *, lock=False):
    records = world_records(db, draft.world_id, lock=lock)
    used = {key: records.get(key) for key in draft.context_snapshot_json["records"]}
    world = db.get(World, draft.world_id)
    cover = (world.cover_image_updated_at.isoformat() if world.cover_image_updated_at else None) if draft.target_kind == "world_cover" else None
    target = records.get(f"entity:{draft.entity_id}") if draft.entity_id else records["world"]
    profiles = None
    if draft.entity_id:
        query = db.query(EntityResource.id).filter(EntityResource.entity_id == draft.entity_id,
                                                   EntityResource.is_profile_image.is_(True))
        if lock:
            query = query.with_for_update()
        profiles = sorted(row.id for row in query.all())
    return {
        "image": image_state(used, cover, profiles), "records": used, "cover": cover, "profiles": profiles,
        "cover_url": f"/worlds/{world.id}/cover?v={cover}" if draft.target_kind == "world_cover" and world.cover_image_mime_type else None,
        "profile_url": f"/entities/{draft.entity_id}/resources/{profiles[0]}/content" if profiles else None,
        "target_version": target.get("version") if target else None,
        "target_available": target is not None,
    }


def proposed_image(draft):
    return {"image": "draft:" + draft.id}


def image_conflicts(draft, current):
    proposal = draft.context_snapshot_json["proposal"]
    base = proposal.get("resolution_base_snapshot") or base_image_state(draft)
    proposed = proposal.get("resolved_snapshot") or proposed_image(draft)
    return conflicting_field_paths({"image": base["image"]}, {"image": current["image"]}, {"image": proposed["image"]})


def image_changes(draft):
    proposal = draft.context_snapshot_json["proposal"]
    base = proposal.get("resolution_base_snapshot") or base_image_state(draft)
    proposed = proposal.get("resolved_snapshot") or proposed_image(draft)
    return changed_field_paths({"image": base["image"]}, {"image": proposed["image"]})


def resolve_image_state(current, selected_image):
    # Reuse the version-control resolution method without changing its code or
    # exposing an image draft to its entity/relationship mutation functions.
    from app.api.routes.proposals import resolve_proposal_conflict
    adapter = SimpleNamespace()
    resolve_proposal_conflict(adapter, {"image": selected_image}, {"image": current["image"]}, current["target_version"])
    return {
        "status": adapter.status.value,
        "resolved_snapshot": adapter.resolved_snapshot_json,
        "resolution_base_snapshot": adapter.resolution_base_snapshot_json,
        "resolved_against_version_no": adapter.resolved_against_version_no,
        "changed_fields": adapter.changed_fields_json,
        "conflicting_fields": adapter.conflicting_fields_json,
        "resolution_context": {"records": current["records"], "base_cover": current["cover"], "base_profiles": current["profiles"]},
    }
