ALTER TABLE forum_threads
    ADD COLUMN IF NOT EXISTS visibility VARCHAR(10) NOT NULL DEFAULT 'public';

CREATE INDEX IF NOT EXISTS ix_forum_threads_world_visibility
    ON forum_threads (world_id, visibility);
