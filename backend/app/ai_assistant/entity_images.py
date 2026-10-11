"""Private image bytes used by ordinary entity version snapshots.

There is no separate image version list, version counter or rollback endpoint.
"""
from fastapi import HTTPException

from app.models import (AiImageDraft, CommitSource, EntityResource, EntityVersion,
                        ProposalAction, WorldMember, WorldRole, WorldVersionChangeLevel)


def archive_resource(db, entity, resource, user_id):
    metadata = {key: getattr(resource, key) for key in (
        "id", "resource_url", "title", "caption", "original_filename", "mime_type", "file_size")}
    row = AiImageDraft(world_id=entity.world_id, entity_id=entity.id, requested_by_id=user_id,
        target_kind="entity_image", target_name=entity.name, prompt="Entity image snapshot",
        style="painterly", aspect_ratio="1:1", status="saved",
        output_bytes=resource.content_bytes, mime_type=resource.mime_type,
        context_snapshot_json={"image_archive": {"resource": metadata}}, visual_brief_json={})
    db.add(row)
    db.flush()
    return f"/entities/{entity.id}/images/{row.id}/content"


def set_display_image(entity, image):
    entity.attributes_json = {**(entity.attributes_json or {}), "_display_image": image}


def ensure_archived(db, entity, user_id):
    image = entity.display_image
    if image and not image.startswith(f"/entities/{entity.id}/images/"):
        resources = sorted(entity.resources, key=lambda row: (row.display_order, row.created_at, row.id))
        resource = next((row for row in resources if row.resource_url == image), None)
        if resource:
            image = archive_resource(db, entity, resource, user_id)
    set_display_image(entity, image)
    return image


def restore_display_image(db, entity, image, user_id):
    if image is None or image == "":
        for row in entity.resources:
            row.is_profile_image = False
        set_display_image(entity, None)
        return
    if not isinstance(image, str):
        raise HTTPException(422, "Invalid entity image snapshot")
    prefix = f"/entities/{entity.id}/images/"
    if image.startswith(prefix) and image.endswith("/content"):
        row = db.get(AiImageDraft, image[len(prefix):-len("/content")])
        if not row or row.entity_id != entity.id or row.world_id != entity.world_id:
            raise HTTPException(409, "The version image is no longer available")
        metadata = (row.context_snapshot_json.get("image_archive") or {}).get("resource")
        if not metadata:
            raise HTTPException(409, "The version has no image archive")
        resource = next((item for item in entity.resources if item.id == metadata["id"]
                         and item.content_bytes == row.output_bytes), None)
        if resource is None:
            resource = EntityResource(entity_id=entity.id, uploaded_by_id=user_id,
                **{key: value for key, value in metadata.items() if key not in {"id", "resource_url"}},
                resource_url=metadata["resource_url"], content_bytes=row.output_bytes,
                display_order=max((item.display_order for item in entity.resources), default=-1) + 1,
                is_profile_image=True)
            db.add(resource)
            db.flush()
            if row.output_bytes:
                resource.resource_url = f"/entities/{entity.id}/resources/{resource.id}/content"
    else:
        resource = next((item for item in entity.resources if item.resource_url == image), None)
        if resource is None:
            raise HTTPException(409, "The version image is no longer available")
        image = archive_resource(db, entity, resource, user_id)
    for item in entity.resources:
        item.is_profile_image = item.id == resource.id
    resource.is_profile_image = True
    set_display_image(entity, image)


def record_entity_image(db, entity, resource, before_snapshot, user, *, submitted_by_id=None, proposal=False):
    from app.api.routes.entities import entity_snapshot
    from app.services.world_versions import build_entity_change, create_world_version, entity_snapshot as world_snapshot
    set_display_image(entity, archive_resource(db, entity, resource, user.id))
    entity.updated_by_id = user.id
    entity.current_version_no += 1
    source = CommitSource.APPROVED_PROPOSAL if proposal else CommitSource.DIRECT
    version = EntityVersion(entity_id=entity.id, version_no=entity.current_version_no,
        snapshot_json=entity_snapshot(entity), action_type=ProposalAction.UPDATE,
        commit_source=source, saved_by_id=user.id)
    db.add(version)
    db.flush()
    create_world_version(db, world_id=entity.world_id, title=f"Updated image for {entity.name}",
        commit_source=source, submitted_by_id=submitted_by_id or user.id,
        approved_by_id=user.id, committed_by_id=user.id,
        changes=[build_entity_change(action_type=ProposalAction.UPDATE, entity_id=entity.id,
            target_name=entity.name, before_snapshot=before_snapshot, after_snapshot=world_snapshot(entity),
            entity_version_id=version.id)])
    return version


def checkpoint(db, draft, state, user_id):
    if draft.entity_id:
        from app.services.world_versions import entity_snapshot
        ensure_archived(db, state["entity"], user_id)
        state["entity_snapshot"] = entity_snapshot(state["entity"])


def record_image_commit(db, draft, before, after, user):
    from app.services.world_versions import create_world_version, ensure_world_versions_backfilled
    proposal = bool(draft.context_snapshot_json.get("proposal"))
    if draft.entity_id:
        version = record_entity_image(db, after["entity"], after["resource"], before["entity_snapshot"], user,
            submitted_by_id=draft.requested_by_id, proposal=proposal)
        draft.adoption_json = {**draft.adoption_json, "entity_version_id": version.id}
        return
    ensure_world_versions_backfilled(db, draft.world_id)
    create_world_version(db, world_id=draft.world_id, title=f"Updated cover for {draft.target_name}",
        commit_source=CommitSource.APPROVED_PROPOSAL if proposal else CommitSource.DIRECT,
        submitted_by_id=draft.requested_by_id, approved_by_id=user.id, committed_by_id=user.id,
        changes=[{"target_type": "world", "target_id": draft.world_id, "target_name": draft.target_name,
                  "action_type": ProposalAction.UPDATE, "change_level": WorldVersionChangeLevel.FIELD,
                  "field_path": "cover_image", "before_snapshot_json": {"cover_image": before["image"]},
                  "after_snapshot_json": {"cover_image": after["image"]}}])


def notify_image_reviewers(db, draft, user):
    from app.api.routes.worlds import notify_user
    reviewers = db.query(WorldMember).filter(WorldMember.world_id == draft.world_id,
        WorldMember.role.in_({WorldRole.OWNER, WorldRole.CO_OWNER})).all()
    for reviewer in reviewers:
        if reviewer.user_id != user.id:
            notify_user(db, reviewer.user_id, "Image proposal ready for review",
                        f"{user.email} proposed an image change for {draft.target_name}.",
                        "change_proposal", draft.world_id)
