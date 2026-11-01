"""Preview: python -m app.db.prune_version_history

Apply: python -m app.db.prune_version_history --apply --backup ../.local-backups/versions.json
Backs up all affected history tables before a single atomic cleanup transaction.
Never deletes entities, relationships, worlds, image bytes, resources or proposals.
"""
import argparse
from datetime import date, datetime
from enum import Enum
import json
from pathlib import Path

from sqlalchemy import func, select, text

from app.db.session import SessionLocal
from app.models import WorldVersionChange
from app.services.version_retention import MAX_SAVED_VERSIONS, prune_versions, version_specs


def excess_groups(db, model, field):
    parent = getattr(model, field)
    return db.execute(select(parent, func.count()).group_by(parent)
                      .having(func.count() > MAX_SAVED_VERSIONS).order_by(parent)).all()


def report(db):
    return {model.__tablename__: {
        "objects_over_limit": len(groups),
        "excess_versions": sum(count - MAX_SAVED_VERSIONS for _, count in groups),
    } for model, _, field, _ in version_specs()
       for groups in [excess_groups(db, model, field)]}


def json_value(value):
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return str(value)


def cleanup(db, backup_path):
    postgres = db.bind.dialect.name == "postgresql"
    if postgres:
        # Bound the wait and freeze histories while backing them up. Never run
        # a blocking VACUUM FULL or modify the live object tables.
        db.execute(text("SET LOCAL lock_timeout = '5s'"))
        db.execute(text("LOCK TABLE world_versions, entity_versions, relationship_versions, world_version_changes IN SHARE ROW EXCLUSIVE MODE"))
    before = report(db)
    tables = [model.__table__ for model, *_ in version_specs()] + [WorldVersionChange.__table__]
    backup = {table.name: [dict(row) for row in db.execute(select(table)).mappings()] for table in tables}
    backup_path = Path(backup_path)
    backup_path.parent.mkdir(parents=True, exist_ok=True)
    # Refuse to overwrite a previous recovery copy. Failure aborts the transaction.
    with backup_path.open("x", encoding="utf-8") as stream:
        json.dump({"format": 1, "tables": backup}, stream, default=json_value)
    deleted = {}
    changes_before = db.scalar(select(func.count()).select_from(WorldVersionChange))
    for model, _, field, _ in version_specs():
        deleted[model.__tablename__] = sum(
            prune_versions(db, model, parent_id, lock_parent=not postgres)
            for parent_id, _ in excess_groups(db, model, field)
        )
    deleted[WorldVersionChange.__tablename__] = changes_before - db.scalar(select(func.count()).select_from(WorldVersionChange))
    after = report(db)
    if any(item["excess_versions"] for item in after.values()):
        raise RuntimeError("Retention verification failed; cleanup will be rolled back")
    return {"before": before, "deleted": deleted, "after": after,
            "backup": str(backup_path.resolve())}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--backup", type=Path)
    args = parser.parse_args()
    if args.apply and not args.backup:
        parser.error("--apply requires --backup to save a recovery copy")
    with SessionLocal() as db:
        if args.apply:
            result = cleanup(db, args.backup)
            db.commit()
        else:
            result = report(db)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
