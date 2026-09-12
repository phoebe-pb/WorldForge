BEGIN;

-- Older databases may have created this table from the SQLAlchemy model before
-- the world-version migration ran. CREATE TABLE IF NOT EXISTS did not replace
-- those original NO ACTION constraints, so deleting retained object versions
-- failed even though the history row already contains its own snapshots.
ALTER TABLE world_version_changes
    DROP CONSTRAINT IF EXISTS world_version_changes_entity_version_id_fkey,
    DROP CONSTRAINT IF EXISTS world_version_changes_relationship_version_id_fkey;

ALTER TABLE world_version_changes
    ADD CONSTRAINT world_version_changes_entity_version_id_fkey
        FOREIGN KEY (entity_version_id) REFERENCES entity_versions(id) ON DELETE SET NULL,
    ADD CONSTRAINT world_version_changes_relationship_version_id_fkey
        FOREIGN KEY (relationship_version_id) REFERENCES relationship_versions(id) ON DELETE SET NULL;

COMMIT;
