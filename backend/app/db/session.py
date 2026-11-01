from collections.abc import Generator

from sqlalchemy import event, inspect, text
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


is_sqlite = settings.database_url.startswith("sqlite")
connect_args = {"check_same_thread": False} if is_sqlite else {}
engine_kwargs: dict = {"connect_args": connect_args}
if not is_sqlite:
    # Remote Postgres drops idle connections (SSL closed unexpectedly); validate
    # and recycle pooled connections so stale ones are transparently replaced.
    engine_kwargs.update(pool_pre_ping=True, pool_recycle=300)
engine = create_engine(settings.database_url, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


@event.listens_for(Session, "before_flush")
def track_version_retention(db, context, instances):
    from app.services.version_retention import mark_versions_for_retention
    mark_versions_for_retention(db, context, instances)


@event.listens_for(Session, "before_commit")
def retain_latest_versions(db):
    from app.services.version_retention import enforce_version_retention
    enforce_version_retention(db)


@event.listens_for(Session, "after_rollback")
def clear_version_retention(db):
    db.info.pop("version_retention", None)


def init_db() -> None:
    from app.models import seed_entity_type_templates

    Base.metadata.create_all(bind=engine)
    ensure_schema_columns()
    db = SessionLocal()
    try:
        seed_entity_type_templates(db)
    finally:
        db.close()


def ensure_schema_columns() -> None:
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    if "worlds" not in table_names:
        return
    world_columns = {column["name"] for column in inspector.get_columns("worlds")}
    with engine.begin() as connection:
        # Inspect through this transaction. Engine-bound inspection can open and
        # close the same pooled SQLite connection, rolling back data migrations.
        inspector = inspect(connection)
        if engine.dialect.name == "postgresql":
            connection.execute(text("ALTER TYPE commit_source ADD VALUE IF NOT EXISTS 'ROLLBACK'"))

        if "users" in table_names:
            ensure_user_profile_columns(connection, inspector)

        if "visibility" in world_columns:
            connection.execute(
                text("UPDATE worlds SET visibility = 'public_collaborate' WHERE visibility = 'public'")
            )
        else:
            connection.execute(
                text("ALTER TABLE worlds ADD COLUMN visibility VARCHAR(20) NOT NULL DEFAULT 'private'")
            )

        if "cover_page_image_url" not in world_columns:
            connection.execute(text("ALTER TABLE worlds ADD COLUMN cover_page_image_url TEXT"))
        cover_definitions = {
            "cover_image_bytes": "BYTEA" if engine.dialect.name == "postgresql" else "BLOB",
            "cover_image_mime_type": "VARCHAR(50)",
            "cover_image_updated_at": (
                "TIMESTAMP WITH TIME ZONE" if engine.dialect.name == "postgresql" else "DATETIME"
            ),
        }
        for column_name, column_type in cover_definitions.items():
            if column_name not in world_columns:
                connection.execute(text(f"ALTER TABLE worlds ADD COLUMN {column_name} {column_type}"))

        optional_text_columns = (
            ("world_invitations", "message"),
            ("editor_access_requests", "message"),
        )
        for table_name, column_name in optional_text_columns:
            if table_name not in table_names:
                continue
            columns = {column["name"] for column in inspector.get_columns(table_name)}
            if column_name not in columns:
                connection.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} TEXT"))

        if "entity_type_templates" in table_names:
            template_columns = {
                column["name"] for column in inspector.get_columns("entity_type_templates")
            }
            if "color" not in template_columns:
                connection.execute(
                    text("ALTER TABLE entity_type_templates ADD COLUMN color VARCHAR(32)")
                )
            if "display_size" not in template_columns:
                connection.execute(
                    text("ALTER TABLE entity_type_templates ADD COLUMN display_size INTEGER DEFAULT 24")
                )

        if "world_entity_types" in table_names:
            entity_type_columns = {
                column["name"] for column in inspector.get_columns("world_entity_types")
            }
            if "color" not in entity_type_columns:
                connection.execute(
                    text("ALTER TABLE world_entity_types ADD COLUMN color VARCHAR(32)")
                )
            if "display_size" not in entity_type_columns:
                connection.execute(
                    text("ALTER TABLE world_entity_types ADD COLUMN display_size INTEGER")
                )
            if "description" not in entity_type_columns:
                connection.execute(
                    text("ALTER TABLE world_entity_types ADD COLUMN description TEXT NOT NULL DEFAULT ''")
                )
            if "layer_order" not in entity_type_columns:
                connection.execute(
                    text("ALTER TABLE world_entity_types ADD COLUMN layer_order INTEGER NOT NULL DEFAULT 0")
                )
            if "field_schema" not in entity_type_columns:
                json_type = "JSONB" if engine.dialect.name == "postgresql" else "JSON"
                connection.execute(
                    text(f"ALTER TABLE world_entity_types ADD COLUMN field_schema {json_type}")
                )

        if "forum_threads" in table_names:
            forum_thread_columns = {
                column["name"] for column in inspector.get_columns("forum_threads")
            }
            if "category" not in forum_thread_columns:
                connection.execute(
                    text(
                        "ALTER TABLE forum_threads "
                        "ADD COLUMN category VARCHAR(100) NOT NULL DEFAULT 'General'"
                    )
                )
            if "visibility" not in forum_thread_columns:
                connection.execute(
                    text(
                        "ALTER TABLE forum_threads "
                        "ADD COLUMN visibility VARCHAR(10) NOT NULL DEFAULT 'public'"
                    )
                )

        if "entity_resources" in table_names:
            resource_columns = {
                column["name"] for column in inspector.get_columns("entity_resources")
            }
            resource_definitions = {
                "original_filename": "VARCHAR(255)",
                "mime_type": "VARCHAR(100)",
                "file_size": "INTEGER",
                "content_bytes": "BYTEA" if engine.dialect.name == "postgresql" else "BLOB",
                "is_profile_image": "BOOLEAN NOT NULL DEFAULT FALSE",
            }
            for column_name, column_type in resource_definitions.items():
                if column_name not in resource_columns:
                    connection.execute(
                        text(f"ALTER TABLE entity_resources ADD COLUMN {column_name} {column_type}")
                    )

        for proposal_table in ("entity_change_proposals", "relationship_change_proposals"):
            if proposal_table not in table_names:
                continue
            stale_status_filter = (
                "status::text = 'STALE'"
                if engine.dialect.name == "postgresql"
                else "status = 'STALE'"
            )
            connection.execute(
                text(f"UPDATE {proposal_table} SET status = 'REJECTED' WHERE {stale_status_filter}")
            )
            proposal_columns = {
                column["name"] for column in inspector.get_columns(proposal_table)
            }
            json_type = "JSONB" if engine.dialect.name == "postgresql" else "JSON"
            for column_name in (
                "changed_fields_json",
                "conflicting_fields_json",
                "resolution_base_snapshot_json",
            ):
                if column_name not in proposal_columns:
                    connection.execute(
                        text(f"ALTER TABLE {proposal_table} ADD COLUMN {column_name} {json_type}")
                    )
            if "resolved_against_version_no" not in proposal_columns:
                connection.execute(
                    text(f"ALTER TABLE {proposal_table} ADD COLUMN resolved_against_version_no INTEGER")
                )

        for version_table in ("entity_versions", "relationship_versions"):
            if version_table not in table_names:
                continue
            version_columns = {column["name"] for column in inspector.get_columns(version_table)}
            if "rollback_target_version_id" not in version_columns:
                uuid_type = "UUID" if engine.dialect.name == "postgresql" else "VARCHAR(36)"
                connection.execute(
                    text(f"ALTER TABLE {version_table} ADD COLUMN rollback_target_version_id {uuid_type}")
                )

        if "notifications" in table_names:
            notification_columns = {
                column["name"] for column in inspector.get_columns("notifications")
            }
            for column_name in ("entity_proposal_id", "relationship_proposal_id"):
                if column_name not in notification_columns:
                    connection.execute(text(f"ALTER TABLE notifications ADD COLUMN {column_name} VARCHAR(36)"))


def ensure_user_profile_columns(connection, inspector) -> None:
    user_columns = {column["name"] for column in inspector.get_columns("users")}
    if "bio" not in user_columns:
        connection.execute(text("ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT ''"))
    avatar_definitions = {
        "avatar_bytes": "BYTEA" if engine.dialect.name == "postgresql" else "BLOB",
        "avatar_mime_type": "VARCHAR(50)",
        "avatar_updated_at": "TIMESTAMP WITH TIME ZONE" if engine.dialect.name == "postgresql" else "DATETIME",
    }
    for column_name, column_type in avatar_definitions.items():
        if column_name not in user_columns:
            connection.execute(text(f"ALTER TABLE users ADD COLUMN {column_name} {column_type}"))

    # Display names (users.username) may repeat; only email stays unique.
    for constraint in inspector.get_unique_constraints("users"):
        if constraint["column_names"] == ["username"] and constraint.get("name"):
            connection.execute(text(f'ALTER TABLE users DROP CONSTRAINT "{constraint["name"]}"'))
    for index in inspector.get_indexes("users"):
        if (
            index["column_names"] == ["username"]
            and index.get("unique")
            and not index.get("duplicates_constraint")
        ):
            connection.execute(text(f'DROP INDEX IF EXISTS "{index["name"]}"'))
            connection.execute(text(f'CREATE INDEX "{index["name"]}" ON users (username)'))


def get_db() -> Generator:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
