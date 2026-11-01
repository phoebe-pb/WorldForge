"""Keep the newest three saved snapshots per object, in the writer's transaction.

Current objects, resources and proposals are never deleted. References from kept
audit snapshots are detached before deleting their old version rows.
"""
from sqlalchemy import delete, select, update

from app.models import Entity, EntityRelationship, EntityVersion, RelationshipVersion, World, WorldVersion, WorldVersionChange

MAX_SAVED_VERSIONS = 3


def version_specs():
    return (
        (WorldVersion, World, "world_id", (WorldVersion.version_major.desc(), WorldVersion.version_minor.desc(), WorldVersion.version_patch.desc())),
        (EntityVersion, Entity, "entity_id", (EntityVersion.version_no.desc(),)),
        (RelationshipVersion, EntityRelationship, "relationship_id", (RelationshipVersion.version_no.desc(),)),
    )


def mark_versions_for_retention(db, _context, _instances):
    pending = db.info.setdefault("version_retention", set())
    for row in db.new:
        for model, _parent, field, _order in version_specs():
            if isinstance(row, model):
                pending.add((model.__tablename__, getattr(row, field)))


def prune_versions(db, model, parent_id, *, lock_parent=True):
    _model, parent, field, order = next(spec for spec in version_specs() if spec[0] is model)
    # Serialize pruning for a given parent on PostgreSQL; SQLite ignores FOR UPDATE.
    if lock_parent:
        db.execute(select(parent.id).where(parent.id == parent_id).with_for_update()).all()
    ids = list(db.scalars(select(model.id).where(getattr(model, field) == parent_id)
                          .order_by(*order, model.id).offset(MAX_SAVED_VERSIONS)))
    if not ids:
        return 0
    db.execute(update(model).where(model.rollback_target_version_id.in_(ids))
               .values(rollback_target_version_id=None))
    if model is WorldVersion:
        db.execute(delete(WorldVersionChange).where(WorldVersionChange.world_version_id.in_(ids)))
    else:
        reference = (WorldVersionChange.entity_version_id if model is EntityVersion
                     else WorldVersionChange.relationship_version_id)
        db.execute(update(WorldVersionChange).where(reference.in_(ids)).values({reference.key: None}))
    db.execute(delete(model).where(model.id.in_(ids)))
    return len(ids)


def enforce_version_retention(db):
    # Run after every pending insert has an ID, including deletes, rollbacks,
    # image adoptions, imports and approvals which bypass route-level helpers.
    db.flush()
    pending = db.info.pop("version_retention", set())
    for model, _parent, _field, _order in version_specs():
        for table, parent_id in sorted(pending):
            if table == model.__tablename__ and parent_id is not None:
                prune_versions(db, model, parent_id)


def prune_entity_versions(db, entity_id):
    db.info.setdefault("version_retention", set()).add((EntityVersion.__tablename__, entity_id))


def prune_relationship_versions(db, relationship_id):
    db.info.setdefault("version_retention", set()).add((RelationshipVersion.__tablename__, relationship_id))
