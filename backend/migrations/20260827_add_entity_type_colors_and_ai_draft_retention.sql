-- Add visual-only entity-type colours and support retaining the latest three
-- AI drafts per requester, world, entity target, and generation type, plus the
-- latest three saved versions per entity.

ALTER TABLE entity_type_templates
    ADD COLUMN IF NOT EXISTS color VARCHAR(32);

ALTER TABLE world_entity_types
    ADD COLUMN IF NOT EXISTS color VARCHAR(32);

UPDATE entity_type_templates
SET color = CASE key
    WHEN 'character' THEN '#7C3AED'
    WHEN 'location' THEN '#2E8B57'
    WHEN 'faction' THEN '#D97706'
    WHEN 'item' THEN '#2563EB'
    WHEN 'organisation' THEN '#DC2626'
    WHEN 'event' THEN '#DB2777'
    ELSE '#64748B'
END;

ALTER TABLE entity_type_templates
    ALTER COLUMN color SET DEFAULT '#64748B',
    ALTER COLUMN color SET NOT NULL;

COMMENT ON COLUMN entity_type_templates.color IS
    'System-defined visual colour for a predefined entity type. It does not affect entity semantics.';

COMMENT ON COLUMN world_entity_types.color IS
    'Optional visual colour for a custom entity type. NULL uses the system fallback colour.';

CREATE INDEX IF NOT EXISTS ix_ai_generations_draft_retention
    ON ai_generations (
        requested_by,
        world_id,
        entity_id,
        generation_type,
        created_at,
        id
    )
    WHERE status = 'DRAFT'::ai_generation_status;

WITH ranked_drafts AS (
    SELECT
        id,
        row_number() OVER (
            PARTITION BY requested_by, world_id, entity_id, generation_type
            ORDER BY created_at DESC, id DESC
        ) AS draft_rank
    FROM ai_generations
    WHERE status = 'DRAFT'::ai_generation_status
)
DELETE FROM ai_generations AS generation
USING ranked_drafts
WHERE generation.id = ranked_drafts.id
  AND ranked_drafts.draft_rank > 3;

WITH ranked_entity_versions AS (
    SELECT
        id,
        row_number() OVER (
            PARTITION BY entity_id
            ORDER BY version_no DESC, saved_at DESC, id DESC
        ) AS version_rank
    FROM entity_versions
)
DELETE FROM entity_versions AS version
USING ranked_entity_versions
WHERE version.id = ranked_entity_versions.id
  AND ranked_entity_versions.version_rank > 3;
