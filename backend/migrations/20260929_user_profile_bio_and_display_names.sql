-- User profile editing: add a bio and let display names repeat.
-- Email remains the unique account identifier.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_username_key;
DROP INDEX IF EXISTS ix_users_username;
CREATE INDEX IF NOT EXISTS ix_users_username ON users (username);
