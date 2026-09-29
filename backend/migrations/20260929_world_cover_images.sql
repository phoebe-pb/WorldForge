-- Uploaded world cover images, replacing the free-text cover URL in the UI.
-- cover_image_updated_at is NULL when there is no cover and doubles as a cache key.

ALTER TABLE worlds
    ADD COLUMN IF NOT EXISTS cover_image_bytes BYTEA,
    ADD COLUMN IF NOT EXISTS cover_image_mime_type VARCHAR(50),
    ADD COLUMN IF NOT EXISTS cover_image_updated_at TIMESTAMP WITH TIME ZONE;
