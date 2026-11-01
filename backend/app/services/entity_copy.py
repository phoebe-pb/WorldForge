"""Copy resources into a new entity without sharing mutable resource records."""
from fastapi import HTTPException

from app.models import AiImageDraft, Entity, EntityResource
from app.ai_assistant.entity_images import archive_resource, set_display_image


def get_copy_source(db, source_id, world_id):
    source = db.get(Entity, source_id)
    if not source or source.is_deleted or source.world_id != world_id:
        raise HTTPException(404, "Source entity not found in this world")
    return source


def copy_entity_resources(db, source_id, target, user_id):
    source = get_copy_source(db, source_id, target.world_id)
    selected_image = source.display_image
    copied_image = None
    for resource in source.resources:
        copied = EntityResource(
            entity=target, uploaded_by_id=user_id,
            **{key: getattr(resource, key) for key in (
                "resource_url", "title", "caption", "original_filename", "mime_type",
                "file_size", "content_bytes", "is_profile_image", "display_order")},
        )
        db.add(copied)
        db.flush()
        if copied.content_bytes is not None:
            copied.resource_url = f"/entities/{target.id}/resources/{copied.id}/content"
        if selected_image == resource.resource_url:
            copied_image = archive_resource(db, target, copied, user_id)
    # The displayed version may be an archived image rather than a resource URL.
    prefix = f"/entities/{source.id}/images/"
    if selected_image and selected_image.startswith(prefix) and selected_image.endswith("/content"):
        archive = db.get(AiImageDraft, selected_image[len(prefix):-len("/content")])
        if not archive or archive.entity_id != source.id or archive.world_id != source.world_id:
            raise HTTPException(409, "Source image is no longer available")
        metadata = archive.context_snapshot_json["image_archive"]["resource"]
        image = EntityResource(
            entity_id=target.id, uploaded_by_id=user_id, content_bytes=archive.output_bytes,
            **{key: value for key, value in metadata.items() if key != "id"},
        )
        copied_image = archive_resource(db, target, image, user_id)
    set_display_image(target, copied_image)
