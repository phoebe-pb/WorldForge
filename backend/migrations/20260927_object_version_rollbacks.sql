-- Keep object rollback lineage alongside the complete entity and relationship histories.

ALTER TABLE entity_versions
    ADD COLUMN IF NOT EXISTS rollback_target_version_id UUID
    REFERENCES entity_versions(id) ON DELETE SET NULL;

ALTER TABLE relationship_versions
    ADD COLUMN IF NOT EXISTS rollback_target_version_id UUID
    REFERENCES relationship_versions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS ix_entity_versions_rollback_target
    ON entity_versions (rollback_target_version_id);

CREATE INDEX IF NOT EXISTS ix_relationship_versions_rollback_target
    ON relationship_versions (rollback_target_version_id);
