ALTER TABLE comments ADD COLUMN program_id uuid REFERENCES programs(id) ON DELETE SET NULL;
CREATE INDEX comments_program_id_idx ON comments USING btree (program_id);

-- Backfill: file each existing comment under the latest live top-level program
-- using its version that existed when the comment was written, or else the
-- earliest such program. Like getProgramsContainingVersion, except a parent
-- must itself be a top-level program.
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
),
candidates AS (
  SELECT c.id AS comment_id, pe.program_id, pe.created_at,
         pe.created_at <= c.created_at AS existed_when_written
  FROM comments c
  JOIN program_elements pe ON pe.version_id = c.version_id
),
latest_existing AS (
  SELECT DISTINCT ON (comment_id) comment_id, program_id
  FROM candidates
  WHERE existed_when_written
  ORDER BY comment_id, created_at DESC
),
earliest_overall AS (
  SELECT DISTINCT ON (comment_id) comment_id, program_id
  FROM candidates
  ORDER BY comment_id, created_at ASC
),
chosen AS (
  SELECT e.comment_id, COALESCE(l.program_id, e.program_id) AS program_id
  FROM earliest_overall e
  LEFT JOIN latest_existing l ON l.comment_id = e.comment_id
)
UPDATE comments c
SET program_id = chosen.program_id
FROM chosen
WHERE chosen.comment_id = c.id AND c.program_id IS NULL;
