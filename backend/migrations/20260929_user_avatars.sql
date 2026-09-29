-- User avatars: a small resized image stored alongside the account.
-- avatar_updated_at is NULL when the user has no avatar and doubles as a cache key.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS avatar_bytes BYTEA,
    ADD COLUMN IF NOT EXISTS avatar_mime_type VARCHAR(50),
    ADD COLUMN IF NOT EXISTS avatar_updated_at TIMESTAMP WITH TIME ZONE;
