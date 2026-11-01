from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import String, cast, func, or_
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, get_optional_current_user, require_world_role
from app.db.session import get_db
from app.models import (
    CommitSource,
    Entity,
    EntityRelationship,
    EntityResource,
    EntityType,
    EntityTypeKind,
    EntityVersion,
    ProposalAction,
    RelationshipVersion,
    User,
    WorldRole,
)
from app.schemas import EntityCreate, EntityRead, EntityResourceRead, EntityUpdate, EntityVersionRead
from app.ai_assistant.entity_images import ensure_archived, record_entity_image, restore_display_image
from app.services.version_retention import prune_entity_versions
from app.services.entity_copy import copy_entity_resources
from app.services.world_versions import (
    build_entity_change,
    build_relationship_change,
    create_world_version,
    entity_snapshot as world_entity_snapshot,
    relationship_snapshot as world_relationship_snapshot,
)


router = APIRouter()
DIRECT_COMMIT_ROLES = {WorldRole.OWNER, WorldRole.CO_OWNER}
MAX_IMAGE_BYTES = 20 * 1024 * 1024
IMAGE_SIGNATURES = {
    "image/png": lambda content: content.startswith(b"\x89PNG\r\n\x1a\n"),
    "image/jpeg": lambda content: content.startswith(b"\xff\xd8\xff"),
}


def entity_snapshot(entity: Entity) -> dict:
    return {
        "name": entity.name,
        "summary": entity.summary,
        "body": entity.body,
        "attributes": entity.attributes,
        "entity_type_id": entity.entity_type_id,
        "is_deleted": entity.is_deleted,
        "display_image": entity.display_image,
    }


def entity_read(entity: Entity) -> dict:
    return {
        "id": entity.id,
        "world_id": entity.world_id,
        "entity_type_id": entity.entity_type_id,
        "name": entity.name,
        "summary": entity.summary,
        "body": entity.body,
        "attributes": entity.attributes,
        "current_version": entity.current_version,
        "is_deleted": entity.is_deleted,
        "display_image": entity.display_image,
        "created_by_name": entity.created_by_name,
        "created_at": entity.created_at,
        "updated_at": entity.updated_at,
    }


def validate_entity_fields(entity_type: EntityType, attributes: dict) -> dict:
    """Keep entity attributes aligned with the selected type's free-text schema."""
    if entity_type.type_kind == EntityTypeKind.CUSTOM:
        if attributes:
            raise HTTPException(status_code=400, detail="Custom entity types support only name and summary")
        return {}

    allowed_keys = set(entity_type.field_schema) - {"name", "summary"}
    unknown_keys = set(attributes) - allowed_keys
    if unknown_keys:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported fields for {entity_type.name}: {', '.join(sorted(unknown_keys))}",
        )
    if any(not isinstance(value, str) for value in attributes.values()):
        raise HTTPException(status_code=400, detail="All entity fields must use free-text values")
    return {key: value.strip() for key, value in attributes.items() if value.strip()}


def escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


@router.get("", response_model=list[EntityRead])
def list_entities(
    world_id: str,
    q: str | None = None,
    deleted_only: bool = False,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(world_id, current_user.id if current_user else None, set(WorldRole), db)
    # display_image falls back to resource metadata for legacy/manual uploads.
    # Batch that metadata without loading every image's binary content.
    query = db.query(Entity).options(
        selectinload(Entity.created_by),
        selectinload(Entity.resources).defer(EntityResource.content_bytes),
    ).join(EntityType).filter(
        Entity.world_id == world_id,
        Entity.is_deleted.is_(deleted_only),
    )
    if q and q.strip():
        needle = f"%{escape_like(q.strip())}%"
        query = query.filter(
            or_(
                Entity.name.ilike(needle, escape="\\"),
                Entity.summary.ilike(needle, escape="\\"),
                cast(Entity.attributes_json, String).ilike(needle, escape="\\"),
                EntityType.name.ilike(needle, escape="\\"),
            )
        )
    return [entity_read(entity) for entity in query.order_by(Entity.updated_at.desc()).all()]


@router.post("", response_model=EntityRead, status_code=status.HTTP_201_CREATED)
def create_entity(
    payload: EntityCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_world_role(payload.world_id, current_user.id, DIRECT_COMMIT_ROLES, db)
    entity_type = db.get(EntityType, payload.entity_type_id)
    if not entity_type or entity_type.world_id != payload.world_id:
        raise HTTPException(status_code=400, detail="Entity type does not belong to world")
    if entity_type.type_kind == EntityTypeKind.CUSTOM and payload.body:
        raise HTTPException(status_code=400, detail="Custom entity types support only name and summary")
    attributes = validate_entity_fields(entity_type, dict(payload.attributes or {}))
    if payload.body:
        attributes["_body"] = payload.body
    entity = Entity(
        world_id=payload.world_id,
        entity_type_id=payload.entity_type_id,
        name=payload.name,
        summary=payload.summary,
        attributes_json=attributes,
        created_by_id=current_user.id,
        updated_by_id=current_user.id,
    )
    db.add(entity)
    db.flush()
    if payload.copy_source_entity_id:
        copy_entity_resources(db, payload.copy_source_entity_id, entity, current_user.id)
    version = EntityVersion(
        entity_id=entity.id,
        version_no=1,
        snapshot_json=entity_snapshot(entity),
        action_type=ProposalAction.CREATE,
        commit_source=CommitSource.DIRECT,
        saved_by_id=current_user.id,
    )
    db.add(version)
    db.flush()
    prune_entity_versions(db, entity.id)
    create_world_version(
        db,
        world_id=entity.world_id,
        title=f"Created entity {entity.name}",
        commit_source=CommitSource.DIRECT,
        submitted_by_id=current_user.id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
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
    db.commit()
    db.refresh(entity)
    return entity_read(entity)


@router.get("/{entity_id}", response_model=EntityRead)
def get_entity(
    entity_id: str,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity or entity.is_deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id if current_user else None, set(WorldRole), db)
    return entity_read(entity)


@router.get("/{entity_id}/versions", response_model=list[EntityVersionRead])
def list_entity_versions(
    entity_id: str,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id if current_user else None, set(WorldRole), db)
    versions = (
        db.query(EntityVersion)
        .filter(EntityVersion.entity_id == entity_id)
        .order_by(EntityVersion.version_no.desc())
        .all()
    )
    return [
        {
            "id": version.id,
            "entity_id": version.entity_id,
            "version_no": version.version_no,
            "snapshot": version.snapshot_json,
            "action_type": version.action_type.value,
            "commit_source": version.commit_source.value,
            "rollback_target_version_id": version.rollback_target_version_id,
            "saved_by_name": version.saved_by.display_name,
            "saved_at": version.saved_at,
        }
        for version in versions
    ]


@router.post("/{entity_id}/versions/{version_id}/rollback", response_model=EntityRead)
def rollback_entity_version(
    entity_id: str,
    version_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id, DIRECT_COMMIT_ROLES, db)
    target_version = db.get(EntityVersion, version_id)
    if not target_version or target_version.entity_id != entity.id:
        raise HTTPException(status_code=404, detail="Entity version not found")
    snapshot = dict(target_version.snapshot_json or {})
    is_legacy_restore = entity.is_deleted and not bool(snapshot.get("is_deleted", False))
    if target_version.version_no == entity.current_version_no and not is_legacy_restore:
        raise HTTPException(status_code=400, detail="The current entity version cannot be rolled back")

    entity_type = db.get(EntityType, snapshot.get("entity_type_id"))
    if not entity_type or entity_type.world_id != entity.world_id:
        raise HTTPException(status_code=409, detail="The version uses an entity type that is no longer available")
    try:
        attributes = validate_entity_fields(entity_type, dict(snapshot.get("attributes") or {}))
    except HTTPException as error:
        raise HTTPException(
            status_code=409,
            detail=f"The selected version no longer matches the current {entity_type.name} schema: {error.detail}",
        ) from error
    body = str(snapshot.get("body") or "")
    if entity_type.type_kind == EntityTypeKind.CUSTOM and body:
        raise HTTPException(status_code=409, detail="The version is no longer valid for this entity type")
    if body:
        attributes["_body"] = body

    before_snapshot = world_entity_snapshot(entity)
    image_state = {key: value for key, value in (entity.attributes_json or {}).items() if key == "_display_image"}
    entity.entity_type_id = entity_type.id
    entity.name = str(snapshot.get("name") or "").strip()
    if not entity.name:
        raise HTTPException(status_code=409, detail="The selected version has no valid entity name")
    entity.summary = str(snapshot.get("summary") or "")
    entity.attributes_json = attributes
    entity.attributes_json.update(image_state)
    if "display_image" in snapshot:
        restore_display_image(db, entity, snapshot["display_image"], current_user.id)
    entity.is_deleted = bool(snapshot.get("is_deleted", False))
    entity.updated_by_id = current_user.id
    entity.current_version_no += 1
    restored_version = EntityVersion(
        entity_id=entity.id,
        version_no=entity.current_version_no,
        snapshot_json=entity_snapshot(entity),
        action_type=ProposalAction.ROLLBACK,
        commit_source=CommitSource.ROLLBACK,
        rollback_target_version_id=target_version.id,
        saved_by_id=current_user.id,
    )
    db.add(restored_version)
    db.flush()
    create_world_version(
        db,
        world_id=entity.world_id,
        title=f"Rolled back entity {entity.name} to v{target_version.version_no}",
        description=f"Restored only this entity to object version {target_version.version_no}.",
        commit_source=CommitSource.ROLLBACK,
        submitted_by_id=current_user.id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
        changes=[
            build_entity_change(
                action_type=ProposalAction.ROLLBACK,
                entity_id=entity.id,
                target_name=entity.name,
                before_snapshot=before_snapshot,
                after_snapshot=world_entity_snapshot(entity),
                entity_version_id=restored_version.id,
            )
        ],
    )
    db.commit()
    db.refresh(entity)
    return entity_read(entity)


@router.get("/{entity_id}/resources", response_model=list[EntityResourceRead])
def list_entity_resources(
    entity_id: str,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity or entity.is_deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id if current_user else None, set(WorldRole), db)
    return (
        db.query(EntityResource)
        .filter(EntityResource.entity_id == entity_id)
        .order_by(EntityResource.display_order, EntityResource.created_at)
        .all()
    )


@router.post(
    "/{entity_id}/resources",
    response_model=EntityResourceRead,
    status_code=status.HTTP_201_CREATED,
)
async def upload_entity_resource(
    entity_id: str,
    file: UploadFile = File(...),
    title: str | None = Form(default=None),
    caption: str | None = Form(default=None),
    is_profile_image: bool = Form(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity or entity.is_deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id, DIRECT_COMMIT_ROLES, db)

    content = await file.read(MAX_IMAGE_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="The selected image is empty")
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Images must be 20 MB or smaller")
    mime_type = file.content_type or ""
    matches_signature = IMAGE_SIGNATURES.get(mime_type)
    if not matches_signature or not matches_signature(content):
        raise HTTPException(status_code=400, detail="Only valid PNG and JPG images are supported")

    image_was_explicit = "_display_image" in (entity.attributes_json or {})
    previous_image = entity.display_image
    changes_display_image = is_profile_image or (not previous_image and not image_was_explicit)
    if changes_display_image:
        ensure_archived(db, entity, current_user.id)
        before_snapshot = world_entity_snapshot(entity)

    if is_profile_image:
        db.query(EntityResource).filter(
            EntityResource.entity_id == entity_id,
            EntityResource.is_profile_image.is_(True),
        ).update({EntityResource.is_profile_image: False}, synchronize_session=False)

    next_order = (
        db.query(func.coalesce(func.max(EntityResource.display_order), -1) + 1)
        .filter(EntityResource.entity_id == entity_id)
        .scalar()
    )
    original_filename = Path(file.filename or "entity-image").name[:255]
    resource = EntityResource(
        entity_id=entity_id,
        resource_url="",
        title=(title or original_filename).strip()[:255],
        caption=(caption or "").strip() or None,
        original_filename=original_filename,
        mime_type=mime_type,
        file_size=len(content),
        content_bytes=content,
        is_profile_image=is_profile_image,
        display_order=int(next_order or 0),
        uploaded_by_id=current_user.id,
    )
    db.add(resource)
    db.flush()
    resource.resource_url = f"/entities/{entity_id}/resources/{resource.id}/content"
    db.flush()
    if changes_display_image:
        record_entity_image(db, entity, resource, before_snapshot, current_user)
    db.commit()
    db.refresh(resource)
    return resource


@router.get("/{entity_id}/resources/{resource_id}/content")
def get_entity_resource_content(
    entity_id: str,
    resource_id: str,
    download: bool = Query(default=False),
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity or entity.is_deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id if current_user else None, set(WorldRole), db)
    resource = db.get(EntityResource, resource_id)
    if not resource or resource.entity_id != entity_id or resource.content_bytes is None:
        raise HTTPException(status_code=404, detail="Image resource not found")
    filename = resource.original_filename or "entity-image"
    disposition = "attachment" if download else "inline"
    return Response(
        content=resource.content_bytes,
        media_type=resource.mime_type or "application/octet-stream",
        headers={"Content-Disposition": f"{disposition}; filename*=UTF-8''{quote(filename)}"},
    )


@router.get("/{entity_id}/images/{archive_id}/content")
def get_entity_version_image(entity_id: str, archive_id: str,
                             current_user: User | None = Depends(get_optional_current_user),
                             db: Session = Depends(get_db)):
    from app.models import AiImageDraft
    entity = db.get(Entity, entity_id)
    if not entity:
        raise HTTPException(404, "Entity not found")
    require_world_role(entity.world_id, current_user.id if current_user else None, set(WorldRole), db)
    archive = db.get(AiImageDraft, archive_id)
    if (not archive or archive.entity_id != entity_id or archive.world_id != entity.world_id
            or not archive.context_snapshot_json.get("image_archive") or archive.output_bytes is None):
        raise HTTPException(404, "Version image not found")
    return Response(archive.output_bytes, media_type=archive.mime_type,
                    headers={"Cache-Control": "private, no-store"})


@router.patch("/{entity_id}", response_model=EntityRead)
def update_entity(
    entity_id: str,
    payload: EntityUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id, DIRECT_COMMIT_ROLES, db)
    entity_type = db.get(EntityType, payload.entity_type_id)
    if not entity_type or entity_type.world_id != entity.world_id:
        raise HTTPException(status_code=400, detail="Entity type does not belong to world")
    if entity_type.type_kind == EntityTypeKind.CUSTOM and payload.body:
        raise HTTPException(status_code=400, detail="Custom entity types support only name and summary")

    before_snapshot = world_entity_snapshot(entity)
    attributes = validate_entity_fields(entity_type, dict(payload.attributes or {}))
    if payload.body:
        attributes["_body"] = payload.body
    desired_snapshot = {
        "name": payload.name,
        "summary": payload.summary,
        "body": payload.body,
        "attributes": {key: value for key, value in attributes.items() if key != "_body"},
        "entity_type_id": payload.entity_type_id,
        "is_deleted": False,
        "display_image": entity.display_image,
    }
    if desired_snapshot == entity_snapshot(entity):
        return entity_read(entity)
    entity.entity_type_id = payload.entity_type_id
    entity.name = payload.name
    entity.summary = payload.summary
    image_state = {key: value for key, value in (entity.attributes_json or {}).items() if key == "_display_image"}
    entity.attributes_json = attributes
    entity.attributes_json.update(image_state)
    entity.updated_by_id = current_user.id
    entity.current_version_no += 1
    version = EntityVersion(
        entity_id=entity.id,
        version_no=entity.current_version_no,
        snapshot_json=entity_snapshot(entity),
        action_type=ProposalAction.UPDATE,
        commit_source=CommitSource.DIRECT,
        saved_by_id=current_user.id,
    )
    db.add(version)
    db.flush()
    prune_entity_versions(db, entity.id)
    create_world_version(
        db,
        world_id=entity.world_id,
        title=f"Updated entity {entity.name}",
        commit_source=CommitSource.DIRECT,
        submitted_by_id=current_user.id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
        changes=[
            build_entity_change(
                action_type=ProposalAction.UPDATE,
                entity_id=entity.id,
                target_name=entity.name,
                before_snapshot=before_snapshot,
                after_snapshot=world_entity_snapshot(entity),
                entity_version_id=version.id,
            )
        ],
    )
    db.commit()
    db.refresh(entity)
    return entity_read(entity)


@router.delete("/{entity_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entity(
    entity_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entity = db.get(Entity, entity_id)
    if not entity or entity.is_deleted:
        raise HTTPException(status_code=404, detail="Entity not found")
    require_world_role(entity.world_id, current_user.id, DIRECT_COMMIT_ROLES, db)
    before_snapshot = world_entity_snapshot(entity)
    world_id = entity.world_id
    target_name = entity.name
    relationships = db.query(EntityRelationship).filter(
        or_(
            EntityRelationship.source_entity_id == entity_id,
            EntityRelationship.target_entity_id == entity_id,
        ),
        EntityRelationship.is_deleted.is_(False),
    ).all()
    changes = []
    for relationship in relationships:
        relationship_before = world_relationship_snapshot(relationship)
        relationship.is_deleted = True
        relationship.updated_by_id = current_user.id
        relationship.current_version_no += 1
        relationship_version = RelationshipVersion(
            relationship_id=relationship.id,
            version_no=relationship.current_version_no,
            snapshot_json={
                "source_entity_id": relationship.source_entity_id,
                "target_entity_id": relationship.target_entity_id,
                "label": relationship.label,
                "description": relationship.description,
                "is_deleted": True,
            },
            action_type=ProposalAction.DELETE,
            commit_source=CommitSource.DIRECT,
            saved_by_id=current_user.id,
        )
        db.add(relationship_version)
        db.flush()
        changes.append(build_relationship_change(
            action_type=ProposalAction.DELETE,
            relationship_id=relationship.id,
            target_name=relationship.label,
            before_snapshot=relationship_before,
            after_snapshot=world_relationship_snapshot(relationship),
            relationship_version_id=relationship_version.id,
        ))

    entity.is_deleted = True
    entity.updated_by_id = current_user.id
    entity.current_version_no += 1
    deleted_version = EntityVersion(
        entity_id=entity.id,
        version_no=entity.current_version_no,
        snapshot_json=entity_snapshot(entity),
        action_type=ProposalAction.DELETE,
        commit_source=CommitSource.DIRECT,
        saved_by_id=current_user.id,
    )
    db.add(deleted_version)
    db.flush()
    changes.insert(0, build_entity_change(
        action_type=ProposalAction.DELETE,
        entity_id=entity_id,
        target_name=target_name,
        before_snapshot=before_snapshot,
        after_snapshot=world_entity_snapshot(entity),
        entity_version_id=deleted_version.id,
    ))
    create_world_version(
        db,
        world_id=world_id,
        title=f"Deleted entity {target_name}",
        commit_source=CommitSource.DIRECT,
        submitted_by_id=current_user.id,
        approved_by_id=current_user.id,
        committed_by_id=current_user.id,
        changes=changes,
    )
    db.commit()
    return None
