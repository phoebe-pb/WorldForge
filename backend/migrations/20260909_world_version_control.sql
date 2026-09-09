-- Add world-level version control. Entity and relationship versions remain as
-- object-level snapshots; world_versions records the owner/co-owner timeline
-- and stores whole-world snapshots for rollback.

ALTER TYPE commit_source ADD VALUE IF NOT EXISTS 'ROLLBACK';
ALTER TYPE proposal_status ADD VALUE IF NOT EXISTS 'STALE';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'world_version_change_level') THEN
        CREATE TYPE world_version_change_level AS ENUM ('STRUCTURE', 'OBJECT', 'FIELD', 'ROLLBACK');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS world_versions (
    id UUID PRIMARY KEY,
    world_id UUID NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
    version_major INTEGER NOT NULL DEFAULT 1,
    version_minor INTEGER NOT NULL DEFAULT 0,
    version_patch INTEGER NOT NULL DEFAULT 0,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    change_level world_version_change_level NOT NULL,
    commit_source commit_source NOT NULL,
    snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    submitted_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID NOT NULL REFERENCES users(id),
    committed_by UUID NOT NULL REFERENCES users(id),
    committed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    rollback_target_version_id UUID REFERENCES world_versions(id),
    CONSTRAINT uq_world_versions_world_semver UNIQUE (world_id, version_major, version_minor, version_patch)
);

CREATE INDEX IF NOT EXISTS ix_world_versions_world_id_committed_at
    ON world_versions (world_id, committed_at);
CREATE INDEX IF NOT EXISTS ix_world_versions_committed_by
    ON world_versions (committed_by);
CREATE INDEX IF NOT EXISTS ix_world_versions_approved_by
    ON world_versions (approved_by);

CREATE TABLE IF NOT EXISTS world_version_changes (
    id UUID PRIMARY KEY,
    world_version_id UUID NOT NULL REFERENCES world_versions(id) ON DELETE CASCADE,
    target_type VARCHAR(50) NOT NULL,
    target_id UUID NOT NULL,
    target_name VARCHAR(255) NOT NULL DEFAULT '',
    action_type proposal_action NOT NULL,
    change_level world_version_change_level NOT NULL,
    field_path VARCHAR(255),
    before_snapshot_json JSONB,
    after_snapshot_json JSONB,
    entity_version_id UUID REFERENCES entity_versions(id) ON DELETE SET NULL,
    relationship_version_id UUID REFERENCES relationship_versions(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_world_version_changes_world_version_id
    ON world_version_changes (world_version_id);
CREATE INDEX IF NOT EXISTS ix_world_version_changes_target
    ON world_version_changes (target_type, target_id);
CREATE INDEX IF NOT EXISTS ix_world_version_changes_entity_version_id
    ON world_version_changes (entity_version_id);
CREATE INDEX IF NOT EXISTS ix_world_version_changes_relationship_version_id
    ON world_version_changes (relationship_version_id);
