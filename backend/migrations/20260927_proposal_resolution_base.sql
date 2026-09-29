-- Preserve the exact live object state against which a reviewer resolved conflicts.
-- Approval performs another three-way merge from this snapshot to catch edits
-- made while the conflict resolution screen was open.

ALTER TABLE entity_change_proposals
    ADD COLUMN IF NOT EXISTS resolution_base_snapshot_json JSONB,
    ADD COLUMN IF NOT EXISTS resolved_against_version_no INTEGER;

ALTER TABLE relationship_change_proposals
    ADD COLUMN IF NOT EXISTS resolution_base_snapshot_json JSONB,
    ADD COLUMN IF NOT EXISTS resolved_against_version_no INTEGER;
