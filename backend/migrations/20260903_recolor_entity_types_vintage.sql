-- Recolour the knowledge-graph entity types onto a vintage seven-hue spectrum
-- so adjacent types never read as "the same colour" (previously Character and a
-- custom Item type both rendered blue).
--
-- Predefined types are driven by entity_type_templates.color. Custom types keep
-- their own world_entity_types.color; here we only recolour custom rows that
-- still carry one of the earlier *system* defaults, so user-picked colours are
-- left untouched.

BEGIN;

UPDATE entity_type_templates
SET color = CASE key
    WHEN 'character' THEN '#B5432E'      -- brick red
    WHEN 'location' THEN '#4C8C5A'       -- avocado green
    WHEN 'faction' THEN '#D98E3C'        -- amber ochre
    WHEN 'organisation' THEN '#3D7EA6'   -- denim blue
    ELSE color
END
WHERE key IN ('character', 'location', 'faction', 'organisation');

-- Legacy custom types seeded from the old predefined palette.
UPDATE world_entity_types
SET color = CASE lower(name)
    WHEN 'character' THEN '#B5432E'
    WHEN 'location' THEN '#4C8C5A'
    WHEN 'faction' THEN '#D98E3C'
    WHEN 'organisation' THEN '#3D7EA6'
    WHEN 'item' THEN '#8E5BA0'           -- plum purple
    WHEN 'event' THEN '#2C8C8C'          -- retro teal
    WHEN 'spell' THEN '#9C4F6C'          -- mauve wine
    ELSE color
END
WHERE type_kind = 'CUSTOM'::entity_type_kind
  AND lower(name) IN ('character', 'location', 'faction', 'organisation', 'item', 'event', 'spell')
  AND (
      color IS NULL
      OR upper(color) IN (
          '#7C3AED', '#2E8B57', '#D97706', '#2563EB', '#DC2626', '#DB2777', '#64748B',
          '#4F86C6', '#4B9B78', '#C98645', '#8A6FB0', '#6F8F7D'
      )
  );

COMMIT;
