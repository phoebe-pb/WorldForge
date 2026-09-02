-- Repair databases where the earlier settled-type migration converted empty
-- Item/Event templates into visible custom types. The timestamp and original
-- system colours distinguish these seeded rows from user-created custom types.

BEGIN;

DELETE FROM world_entity_types AS world_type
WHERE world_type.template_id IS NULL
  AND world_type.type_kind = 'CUSTOM'::entity_type_kind
  AND world_type.display_size = 24
  AND world_type.created_at < TIMESTAMPTZ '2026-09-01 00:00:00+00'
  AND (
      (lower(world_type.name) = 'item' AND world_type.color = '#2563EB')
      OR
      (lower(world_type.name) = 'event' AND world_type.color = '#DB2777')
  )
  AND NOT EXISTS (
      SELECT 1 FROM entities AS entity
      WHERE entity.entity_type_id = world_type.id
  );

COMMIT;
