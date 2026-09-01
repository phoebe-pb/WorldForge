-- Store custom graph sizing and entity image resources directly in Neon Postgres.
-- Images are limited to 5 MB by the API and kept as BYTEA so they follow the
-- same access controls and lifecycle as their entity.

BEGIN;

ALTER TABLE world_entity_types
    ADD COLUMN IF NOT EXISTS display_size INTEGER;

ALTER TABLE entity_resources
    ADD COLUMN IF NOT EXISTS original_filename VARCHAR(255),
    ADD COLUMN IF NOT EXISTS mime_type VARCHAR(100),
    ADD COLUMN IF NOT EXISTS file_size INTEGER,
    ADD COLUMN IF NOT EXISTS content_bytes BYTEA,
    ADD COLUMN IF NOT EXISTS is_profile_image BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE world_entity_types
SET display_size = 24
WHERE type_kind = 'CUSTOM'::entity_type_kind
  AND display_size IS NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_world_entity_types_display_size'
          AND conrelid = 'world_entity_types'::regclass
    ) THEN
        ALTER TABLE world_entity_types
            ADD CONSTRAINT ck_world_entity_types_display_size
            CHECK (display_size IS NULL OR display_size BETWEEN 16 AND 48);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_entity_resources_entity_profile
    ON entity_resources (entity_id, is_profile_image);

COMMENT ON COLUMN world_entity_types.display_size IS
    'Custom knowledge-graph node diameter in pixels, constrained to 16-48.';
COMMENT ON COLUMN entity_resources.content_bytes IS
    'Authenticated PNG or JPEG content, limited to 5 MB by the application API.';

COMMIT;
