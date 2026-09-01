-- Align Neon with the settled entity-type requirements. All configured fields
-- remain free text; placeholder values are helper text, not select options.

BEGIN;

ALTER TABLE entity_type_templates
    ADD COLUMN IF NOT EXISTS display_size INTEGER NOT NULL DEFAULT 24;

INSERT INTO entity_type_templates (id, key, display_name, description, color, display_size)
VALUES
    (gen_random_uuid(), 'character', 'Character', 'People, creatures, and notable beings in a world.', '#4F86C6', 24),
    (gen_random_uuid(), 'location', 'Location', 'Places, regions, settlements, and landmarks.', '#4B9B78', 36),
    (gen_random_uuid(), 'faction', 'Faction', 'Political, cultural, revolutionary, and other aligned groups.', '#C98645', 32),
    (gen_random_uuid(), 'organisation', 'Organisation', 'Structured institutions and formal groups.', '#8A6FB0', 28)
ON CONFLICT (key) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    description = EXCLUDED.description,
    color = EXCLUDED.color,
    display_size = EXCLUDED.display_size;

-- Empty former predefined types are obsolete and should not be exposed as
-- apparent custom types. Preserve only types that still own entity data.
DELETE FROM world_entity_types AS world_type
USING entity_type_templates AS template
WHERE world_type.template_id = template.id
  AND template.key IN ('item', 'event')
  AND NOT EXISTS (
      SELECT 1 FROM entities AS entity
      WHERE entity.entity_type_id = world_type.id
  );

UPDATE world_entity_types AS world_type
SET
    type_kind = 'CUSTOM'::entity_type_kind,
    color = COALESCE(world_type.color, template.color),
    template_id = NULL
FROM entity_type_templates AS template
WHERE world_type.template_id = template.id
  AND template.key IN ('item', 'event');

DELETE FROM entity_type_fields
WHERE template_id IN (
    SELECT id FROM entity_type_templates WHERE key IN ('item', 'event')
);
DELETE FROM entity_type_templates WHERE key IN ('item', 'event');

DELETE FROM entity_type_fields
WHERE template_id IN (
    SELECT id FROM entity_type_templates
    WHERE key IN ('character', 'location', 'faction', 'organisation')
);

INSERT INTO entity_type_fields
    (id, template_id, field_key, display_name, data_type, required, display_order, options_json)
SELECT gen_random_uuid(), template.id, field.field_key, field.display_name,
       'TEXT'::entity_field_data_type, field.required, field.display_order,
       jsonb_build_object('placeholder', field.placeholder)
FROM entity_type_templates AS template
JOIN (VALUES
    ('character', 'name', 'Name', true, 0, 'Enter character name'),
    ('character', 'age', 'Age', false, 1, 'e.g. 32'),
    ('character', 'gender', 'Gender', false, 2, 'e.g. Woman'),
    ('character', 'species', 'Species', false, 3, 'e.g. Human'),
    ('character', 'occupation_role', 'Occupation / Role', false, 4, 'e.g. Ranger'),
    ('character', 'summary', 'Summary', false, 5, 'Briefly describe this character'),
    ('location', 'name', 'Name', true, 0, 'Enter location name'),
    ('location', 'type', 'Type', false, 1, 'e.g. Country / City / Building / Natural Area'),
    ('location', 'region', 'Region', false, 2, 'e.g. Northern Realm / North / South / East / West'),
    ('location', 'climate', 'Climate', false, 3, 'e.g. Tropical Monsoon / Arctic'),
    ('location', 'terrain', 'Terrain', false, 4, 'e.g. Mountain / Hill / Plain'),
    ('location', 'summary', 'Summary', false, 5, 'Briefly describe this location'),
    ('faction', 'name', 'Name', true, 0, 'Enter faction name'),
    ('faction', 'type', 'Type', false, 1, 'e.g. Political / Cultural / Revolutionary'),
    ('faction', 'ideology_values', 'Ideology / Values', false, 2, 'Describe the faction''s beliefs and values'),
    ('faction', 'goals_agenda', 'Goals / Agenda', false, 3, 'Describe the faction''s goals or agenda'),
    ('faction', 'status', 'Status', false, 4, 'e.g. Active / Inactive / Disbanded / Historical'),
    ('faction', 'summary', 'Summary', false, 5, 'Briefly describe this faction'),
    ('organisation', 'name', 'Name', true, 0, 'Enter organisation name'),
    ('organisation', 'type', 'Type', false, 1, 'e.g. Government / Military / Religious / Academic'),
    ('organisation', 'purpose_function', 'Purpose / Function', false, 2, 'Describe the organisation''s purpose'),
    ('organisation', 'structure', 'Structure', false, 3, 'e.g. Hierarchical / Council-led'),
    ('organisation', 'status', 'Status', false, 4, 'e.g. Active / Inactive / Disbanded / Historical'),
    ('organisation', 'summary', 'Summary', false, 5, 'Briefly describe this organisation')
) AS field(template_key, field_key, display_name, required, display_order, placeholder)
    ON field.template_key = template.key;

INSERT INTO world_entity_types
    (id, world_id, template_id, name, type_kind, created_by, created_at, updated_at)
SELECT
    gen_random_uuid(), world.id, template.id, template.display_name,
    'PREDEFINED'::entity_type_kind, world.created_by, now(), now()
FROM worlds AS world
CROSS JOIN entity_type_templates AS template
WHERE template.key IN ('character', 'location', 'faction', 'organisation')
ON CONFLICT (world_id, name) DO NOTHING;

COMMENT ON COLUMN entity_type_templates.display_size IS
    'Initial knowledge-graph node diameter in pixels; renderers may scale or override it.';

COMMIT;
