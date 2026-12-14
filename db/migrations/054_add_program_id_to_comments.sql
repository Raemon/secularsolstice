ALTER TABLE comments ADD COLUMN program_id uuid REFERENCES programs(id) ON DELETE SET NULL;
CREATE INDEX comments_program_id_idx ON comments USING btree (program_id);

-- Backfill: file each existing comment under the latest (non-archived, top-level)
-- program containing its version that existed when the comment was written,
-- or the earliest such program if none existed yet.
WITH latest_versions AS (
  SELECT DISTINCT ON (program_id) *
  FROM program_versions
  ORDER BY program_id, created_at DESC
),
live_programs AS (
  SELECT p.id, p.created_at, lv.element_ids, lv.program_ids, lv.is_subprogram
  FROM programs p
  JOIN latest_versions lv ON lv.program_id = p.id
  WHERE lv.archived = false
),
program_elements AS (
  SELECT lp.id AS program_id, lp.created_at, unnest(lp.element_ids) AS version_id
  FROM live_programs lp
  WHERE lp.is_subprogram = false
  UNION
  SELECT parent.id, parent.created_at, unnest(sub.element_ids)
  FROM live_programs parent
  JOIN live_programs sub ON sub.is_subprogram = true AND sub.id = ANY(parent.program_ids)
  WHERE parent.is_subprogram = false
)
UPDATE comments c
SET program_id = (
  SELECT pe.program_id
  FROM program_elements pe
  WHERE pe.version_id = c.version_id
  ORDER BY (pe.created_at <= c.created_at) DESC,
           CASE WHEN pe.created_at <= c.created_at THEN pe.created_at END DESC,
           pe.created_at ASC
  LIMIT 1
)
WHERE c.program_id IS NULL;
