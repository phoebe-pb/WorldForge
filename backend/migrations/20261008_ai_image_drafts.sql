-- Optional manual migration; application startup also creates this new table.
-- Independent of ai_generations and its text review lifecycle.
CREATE TABLE IF NOT EXISTS ai_image_drafts (
    id UUID PRIMARY KEY,
    world_id UUID NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
    entity_id UUID REFERENCES entities(id) ON DELETE CASCADE,
    requested_by UUID NOT NULL REFERENCES users(id),
    target_kind VARCHAR(20) NOT NULL,
    target_name VARCHAR(255) NOT NULL,
    prompt TEXT NOT NULL,
    style VARCHAR(40) NOT NULL,
    aspect_ratio VARCHAR(10) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'prepared',
    context_snapshot_json JSONB NOT NULL,
    visual_brief_json JSONB NOT NULL,
    output_bytes BYTEA,
    mime_type VARCHAR(50),
    error_message TEXT,
    adoption_json JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    generation_started_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_ai_image_drafts_world_id ON ai_image_drafts(world_id);
CREATE INDEX IF NOT EXISTS ix_ai_image_drafts_author_world ON ai_image_drafts(requested_by, world_id, created_at);
