-- Keep only the latest three committed versions for each relationship.

WITH ranked_relationship_versions AS (
    SELECT
        id,
        row_number() OVER (
            PARTITION BY relationship_id
            ORDER BY version_no DESC, saved_at DESC, id DESC
        ) AS version_rank
    FROM relationship_versions
)
DELETE FROM relationship_versions AS version
USING ranked_relationship_versions
WHERE version.id = ranked_relationship_versions.id
  AND ranked_relationship_versions.version_rank > 3;
