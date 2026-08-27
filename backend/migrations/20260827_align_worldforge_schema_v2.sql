-- Align the live WorldForge schema with the uploaded v2 design while retaining
-- established Neon/application names and legacy-compatible enum values.

ALTER TABLE worlds
    ADD COLUMN IF NOT EXISTS cover_page_image_url TEXT;

ALTER TABLE editor_access_requests
    ADD COLUMN IF NOT EXISTS message TEXT;

ALTER TABLE world_invitations
    ADD COLUMN IF NOT EXISTS message TEXT;

CREATE TABLE IF NOT EXISTS entity_resources (
    id UUID PRIMARY KEY,
    entity_id UUID NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
    resource_url TEXT NOT NULL,
    title VARCHAR(255),
    caption TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    uploaded_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON COLUMN worlds.cover_page_image_url IS
    'Optional world-level cover image URL or object-storage key.';
COMMENT ON TABLE entity_resources IS
    'Ordered image resource bank for an entity. Canonical changes follow the entity version/proposal workflow.';

ALTER TABLE editor_access_requests
    ALTER COLUMN status SET DEFAULT 'PENDING'::editor_access_request_status;
ALTER TABLE world_invitations
    ALTER COLUMN status SET DEFAULT 'PENDING'::invitation_status;
ALTER TABLE entity_type_fields
    ALTER COLUMN required SET DEFAULT false;
ALTER TABLE entities
    ALTER COLUMN current_version_no SET DEFAULT 1,
    ALTER COLUMN is_deleted SET DEFAULT false;
ALTER TABLE entity_relationships
    ALTER COLUMN current_version_no SET DEFAULT 1,
    ALTER COLUMN is_deleted SET DEFAULT false;
ALTER TABLE entity_change_proposals
    ALTER COLUMN status SET DEFAULT 'PENDING'::proposal_status;
ALTER TABLE relationship_change_proposals
    ALTER COLUMN status SET DEFAULT 'PENDING'::proposal_status;
ALTER TABLE ai_generations
    ALTER COLUMN status SET DEFAULT 'DRAFT'::ai_generation_status;

ALTER TABLE entity_versions
    ADD CONSTRAINT entity_versions_approved_proposal_id_fkey
    FOREIGN KEY (approved_proposal_id)
    REFERENCES entity_change_proposals(id)
    NOT VALID;

ALTER TABLE relationship_versions
    ADD CONSTRAINT relationship_versions_approved_proposal_id_fkey
    FOREIGN KEY (approved_proposal_id)
    REFERENCES relationship_change_proposals(id)
    NOT VALID;

ALTER TABLE entity_type_fields
    ADD CONSTRAINT uq_entity_type_fields_template_field_key
    UNIQUE (template_id, field_key);

ALTER TABLE entity_versions
    ADD CONSTRAINT uq_entity_versions_entity_version_no
    UNIQUE (entity_id, version_no);

ALTER TABLE relationship_versions
    ADD CONSTRAINT uq_relationship_versions_relationship_version_no
    UNIQUE (relationship_id, version_no);

ALTER TABLE entity_versions
    VALIDATE CONSTRAINT entity_versions_approved_proposal_id_fkey;
ALTER TABLE relationship_versions
    VALIDATE CONSTRAINT relationship_versions_approved_proposal_id_fkey;

CREATE INDEX IF NOT EXISTS ix_worlds_created_by
    ON worlds (created_by);
CREATE INDEX IF NOT EXISTS ix_worlds_visibility
    ON worlds (visibility);

CREATE INDEX IF NOT EXISTS ix_world_members_user_id
    ON world_members (user_id);
CREATE INDEX IF NOT EXISTS ix_world_members_world_id_role
    ON world_members (world_id, role);

CREATE INDEX IF NOT EXISTS ix_editor_access_requests_status
    ON editor_access_requests (status);
CREATE INDEX IF NOT EXISTS ix_editor_access_requests_world_id_status
    ON editor_access_requests (world_id, status);

CREATE INDEX IF NOT EXISTS ix_world_invitations_invited_by
    ON world_invitations (invited_by);
CREATE INDEX IF NOT EXISTS ix_world_invitations_status
    ON world_invitations (status);

CREATE INDEX IF NOT EXISTS ix_entity_type_fields_template_id_display_order
    ON entity_type_fields (template_id, display_order);

CREATE INDEX IF NOT EXISTS ix_world_entity_types_template_id
    ON world_entity_types (template_id);
CREATE INDEX IF NOT EXISTS ix_world_entity_types_created_by
    ON world_entity_types (created_by);

CREATE INDEX IF NOT EXISTS ix_entities_entity_type_id
    ON entities (entity_type_id);
CREATE INDEX IF NOT EXISTS ix_entities_world_id_entity_type_id
    ON entities (world_id, entity_type_id);
CREATE INDEX IF NOT EXISTS ix_entities_world_id_name
    ON entities (world_id, name);
CREATE INDEX IF NOT EXISTS ix_entities_created_by
    ON entities (created_by);
CREATE INDEX IF NOT EXISTS ix_entities_updated_by
    ON entities (updated_by);

CREATE INDEX IF NOT EXISTS ix_entity_resources_entity_id
    ON entity_resources (entity_id);
CREATE INDEX IF NOT EXISTS ix_entity_resources_entity_id_display_order
    ON entity_resources (entity_id, display_order);
CREATE INDEX IF NOT EXISTS ix_entity_resources_uploaded_by
    ON entity_resources (uploaded_by);

CREATE INDEX IF NOT EXISTS ix_entity_relationships_source_entity_id
    ON entity_relationships (source_entity_id);
CREATE INDEX IF NOT EXISTS ix_entity_relationships_target_entity_id
    ON entity_relationships (target_entity_id);
CREATE INDEX IF NOT EXISTS ix_entity_relationships_source_entity_id_target_entity_id
    ON entity_relationships (source_entity_id, target_entity_id);

CREATE INDEX IF NOT EXISTS ix_entity_change_proposals_entity_id
    ON entity_change_proposals (entity_id);
CREATE INDEX IF NOT EXISTS ix_entity_change_proposals_submitted_by
    ON entity_change_proposals (submitted_by);
CREATE INDEX IF NOT EXISTS ix_entity_change_proposals_reviewed_by
    ON entity_change_proposals (reviewed_by);
CREATE INDEX IF NOT EXISTS ix_entity_change_proposals_status
    ON entity_change_proposals (status);

CREATE INDEX IF NOT EXISTS ix_relationship_change_proposals_relationship_id
    ON relationship_change_proposals (relationship_id);
CREATE INDEX IF NOT EXISTS ix_relationship_change_proposals_submitted_by
    ON relationship_change_proposals (submitted_by);
CREATE INDEX IF NOT EXISTS ix_relationship_change_proposals_reviewed_by
    ON relationship_change_proposals (reviewed_by);
CREATE INDEX IF NOT EXISTS ix_relationship_change_proposals_status
    ON relationship_change_proposals (status);

CREATE INDEX IF NOT EXISTS ix_entity_versions_entity_id_saved_at
    ON entity_versions (entity_id, saved_at);
CREATE INDEX IF NOT EXISTS ix_entity_versions_approved_proposal_id
    ON entity_versions (approved_proposal_id);
CREATE INDEX IF NOT EXISTS ix_entity_versions_saved_by
    ON entity_versions (saved_by);

CREATE INDEX IF NOT EXISTS ix_relationship_versions_relationship_id_saved_at
    ON relationship_versions (relationship_id, saved_at);
CREATE INDEX IF NOT EXISTS ix_relationship_versions_approved_proposal_id
    ON relationship_versions (approved_proposal_id);
CREATE INDEX IF NOT EXISTS ix_relationship_versions_saved_by
    ON relationship_versions (saved_by);

CREATE INDEX IF NOT EXISTS ix_forum_threads_created_by
    ON forum_threads (created_by);
CREATE INDEX IF NOT EXISTS ix_forum_posts_thread_id
    ON forum_posts (thread_id);
CREATE INDEX IF NOT EXISTS ix_forum_posts_author_id
    ON forum_posts (author_id);
CREATE INDEX IF NOT EXISTS ix_forum_posts_parent_post_id
    ON forum_posts (parent_post_id);

CREATE INDEX IF NOT EXISTS ix_ai_generations_entity_id
    ON ai_generations (entity_id);
CREATE INDEX IF NOT EXISTS ix_ai_generations_requested_by
    ON ai_generations (requested_by);
CREATE INDEX IF NOT EXISTS ix_ai_generations_reviewed_by
    ON ai_generations (reviewed_by);
CREATE INDEX IF NOT EXISTS ix_ai_generations_status
    ON ai_generations (status);

INSERT INTO entity_type_templates (id, key, display_name, description)
SELECT
    gen_random_uuid(),
    'organisation',
    'Organisation',
    'Structured organizations, institutions, and formal groups.'
WHERE NOT EXISTS (
    SELECT 1 FROM entity_type_templates WHERE key = 'organisation'
);

INSERT INTO world_entity_types (
    id,
    world_id,
    template_id,
    name,
    type_kind,
    created_by,
    created_at,
    updated_at
)
SELECT
    gen_random_uuid(),
    worlds.id,
    templates.id,
    templates.display_name,
    'PREDEFINED'::entity_type_kind,
    worlds.created_by,
    now(),
    now()
FROM worlds
JOIN entity_type_templates AS templates
    ON templates.key = 'organisation'
ON CONFLICT (world_id, name) DO NOTHING;
