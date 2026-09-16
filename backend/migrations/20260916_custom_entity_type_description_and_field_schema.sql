-- Custom entity types previously had no storage for description, layer_order,
-- or field_schema: create_entity_type discarded those payload fields entirely,
-- so every custom entity type silently fell back to a fixed name+summary
-- schema regardless of what the creator submitted.
--
-- This is also applied automatically at app startup by
-- app/db/session.py::ensure_schema_columns() for any database that predates
-- this migration; running it here keeps Neon in sync with that logic.

BEGIN;

ALTER TABLE world_entity_types
    ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS layer_order INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS field_schema JSONB;

COMMIT;
