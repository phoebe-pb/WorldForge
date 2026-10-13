"""ensure_schema_columns backfills columns on databases that predate them.

Every test-suite database is created fresh via Base.metadata.create_all(),
so it already has every current column and never exercises the "column is
missing, add it" branches below - those only matter for a real deployed
database that existed before a schema change shipped. Each test here builds
a throwaway SQLite engine shaped like such a database and points the module
at it temporarily.

Postgres-only branches (the ALTER TYPE statements, and the pool_pre_ping/
pool_recycle engine options for a non-SQLite URL) are not covered: they run
raw PostgreSQL DDL that a SQLite engine cannot execute even if its dialect
name is spoofed, and no PostgreSQL server is available in this environment.
"""

import pytest
from sqlalchemy import create_engine, inspect, text

from app.db import session as db_session


def legacy_engine():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        connection.execute(text("PRAGMA foreign_keys=ON"))
    return engine


def columns_of(engine, table_name):
    return {column["name"] for column in inspect(engine).get_columns(table_name)}


def test_ensure_schema_columns_is_a_no_op_on_a_database_with_no_worlds_table(monkeypatch):
    empty_engine = create_engine("sqlite://")
    monkeypatch.setattr(db_session, "engine", empty_engine)

    db_session.ensure_schema_columns()  # must not raise


def test_ensure_schema_columns_backfills_every_column_a_legacy_database_lacks(monkeypatch):
    engine = legacy_engine()
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE worlds (id CHAR(32) PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE world_invitations (id CHAR(32) PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE editor_access_requests (id CHAR(32) PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE entity_type_templates (id CHAR(32) PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE world_entity_types (id CHAR(32) PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE forum_threads (id CHAR(32) PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE entity_resources (id CHAR(32) PRIMARY KEY)"))
        # Status predates these migrations. Include it in the legacy fixture,
        # because startup also normalises the retired STALE status.
        connection.execute(text("CREATE TABLE entity_change_proposals (id CHAR(32) PRIMARY KEY, status VARCHAR(20))"))
        connection.execute(text("CREATE TABLE relationship_change_proposals (id CHAR(32) PRIMARY KEY, status VARCHAR(20))"))
        connection.execute(text("CREATE TABLE entity_versions (id CHAR(32) PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE relationship_versions (id CHAR(32) PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE notifications (id CHAR(32) PRIMARY KEY)"))

    monkeypatch.setattr(db_session, "engine", engine)

    db_session.ensure_schema_columns()

    assert {"visibility", "cover_page_image_url"} <= columns_of(engine, "worlds")
    assert "message" in columns_of(engine, "world_invitations")
    assert "message" in columns_of(engine, "editor_access_requests")
    assert {"color", "display_size"} <= columns_of(engine, "entity_type_templates")
    assert {
        "color",
        "display_size",
        "description",
        "layer_order",
        "field_schema",
    } <= columns_of(engine, "world_entity_types")
    assert "category" in columns_of(engine, "forum_threads")
    assert {
        "original_filename",
        "mime_type",
        "file_size",
        "content_bytes",
        "is_profile_image",
    } <= columns_of(engine, "entity_resources")
    for proposal_table in ("entity_change_proposals", "relationship_change_proposals"):
        assert {
            "changed_fields_json",
            "conflicting_fields_json",
            "resolution_base_snapshot_json",
            "resolved_against_version_no",
        } <= columns_of(engine, proposal_table)
    assert "rollback_target_version_id" in columns_of(engine, "entity_versions")
    assert "rollback_target_version_id" in columns_of(engine, "relationship_versions")
    assert {"entity_proposal_id", "relationship_proposal_id"} <= columns_of(engine, "notifications")


@pytest.mark.parametrize("proposal_table", ["entity_change_proposals", "relationship_change_proposals"])
def test_retired_stale_status_is_migrated_once_without_changing_other_decisions(monkeypatch, proposal_table):
    engine = legacy_engine()
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE worlds (id CHAR(32) PRIMARY KEY)"))
        connection.execute(text(f"CREATE TABLE {proposal_table} (id CHAR(32) PRIMARY KEY, status VARCHAR(20))"))
        for value in ("STALE", "PENDING", "APPROVED", "REJECTED"):
            connection.execute(
                text(f"INSERT INTO {proposal_table} (id, status) VALUES (:id, :status)"),
                {"id": value, "status": value},
            )
    monkeypatch.setattr(db_session, "engine", engine)

    # Repeated startup must be safe and must preserve pending/approved decisions.
    db_session.ensure_schema_columns()
    db_session.ensure_schema_columns()

    with engine.connect() as connection:
        statuses = dict(connection.execute(text(f"SELECT id, status FROM {proposal_table}")).all())
    assert statuses == {"STALE": "REJECTED", "PENDING": "PENDING", "APPROVED": "APPROVED", "REJECTED": "REJECTED"}


def test_ensure_schema_columns_updates_the_legacy_public_visibility_value(monkeypatch):
    engine = legacy_engine()
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE worlds (id CHAR(32) PRIMARY KEY, visibility VARCHAR(20))"))
        connection.execute(text("INSERT INTO worlds (id, visibility) VALUES ('a', 'public')"))

    monkeypatch.setattr(db_session, "engine", engine)

    db_session.ensure_schema_columns()

    with engine.connect() as connection:
        assert connection.scalar(text("SELECT visibility FROM worlds WHERE id = 'a'")) == "public_collaborate"


def test_ensure_schema_columns_skips_tables_that_do_not_exist_yet(monkeypatch):
    """world_invitations/forum_threads/etc. may not exist on a very old
    database; the table-existence guards must not raise in that case."""
    engine = legacy_engine()
    with engine.begin() as connection:
        connection.execute(
            text("CREATE TABLE worlds (id CHAR(32) PRIMARY KEY, visibility VARCHAR(20), cover_page_image_url TEXT)")
        )

    monkeypatch.setattr(db_session, "engine", engine)

    db_session.ensure_schema_columns()  # must not raise even though every other table is absent


def test_ensure_schema_columns_adds_bio_and_allows_duplicate_display_names(monkeypatch):
    engine = legacy_engine()
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE worlds (id CHAR(32) PRIMARY KEY)"))
        connection.execute(
            text("CREATE TABLE users (id CHAR(32) PRIMARY KEY, email VARCHAR(255), username VARCHAR(100))")
        )
        connection.execute(text("CREATE UNIQUE INDEX ix_users_username ON users (username)"))

    monkeypatch.setattr(db_session, "engine", engine)

    db_session.ensure_schema_columns()

    assert {"bio", "avatar_bytes", "avatar_mime_type", "avatar_updated_at"} <= columns_of(engine, "users")
    assert {"cover_image_bytes", "cover_image_mime_type", "cover_image_updated_at"} <= columns_of(engine, "worlds")
    username_indexes = [
        index for index in inspect(engine).get_indexes("users") if index["column_names"] == ["username"]
    ]
    assert [index["unique"] for index in username_indexes] == [False]
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO users (id, email, username) VALUES ('a', 'a@test.com', 'Same')"))
        connection.execute(text("INSERT INTO users (id, email, username) VALUES ('b', 'b@test.com', 'Same')"))
