-- Store field-level proposal metadata so stale non-overlapping edits can be
-- merged while true same-field edits are marked as conflicts.

BEGIN;

ALTER TABLE entity_change_proposals
    ADD COLUMN IF NOT EXISTS changed_fields_json JSONB,
    ADD COLUMN IF NOT EXISTS conflicting_fields_json JSONB;

ALTER TABLE relationship_change_proposals
    ADD COLUMN IF NOT EXISTS changed_fields_json JSONB,
    ADD COLUMN IF NOT EXISTS conflicting_fields_json JSONB;

ALTER TABLE notifications
    ADD COLUMN IF NOT EXISTS entity_proposal_id UUID REFERENCES entity_change_proposals(id),
    ADD COLUMN IF NOT EXISTS relationship_proposal_id UUID REFERENCES relationship_change_proposals(id);

COMMIT;
