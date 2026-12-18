-- When a program was (or will be) performed. Either a full date (YYYY-MM-DD) or just a year (YYYY),
-- so it sorts correctly as text.
ALTER TABLE program_versions ADD COLUMN program_date text
  CONSTRAINT program_versions_program_date_format CHECK (program_date ~ '^\d{4}(-\d{2}-\d{2})?$');

-- One-off backfill from titles. Sets every version of a program in place, so it doesn't count as an update.
-- "Bay 2013 - December 7, 2013" / "Jan 8 Berkeley 2026": a month name and day, then a year → full date.
-- "NYC 2024 - Coordination" → just the year.
WITH latest_versions AS (
  SELECT DISTINCT ON (program_id) program_id, title
  FROM program_versions
  ORDER BY program_id, created_at DESC
),
matches AS (
  SELECT program_id,
    regexp_match(title, '\m(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\M.*?\m((?:19|20)\d{2})\M', 'i') AS full_date,
    regexp_match(title, '\m((?:19|20)\d{2})\M') AS year_only
  FROM latest_versions
),
dates AS (
  SELECT program_id,
    CASE
      WHEN full_date IS NOT NULL
        THEN to_char(to_date(full_date[3] || '-' || initcap(full_date[1]) || '-' || full_date[2], 'YYYY-Mon-DD'), 'YYYY-MM-DD')
      ELSE year_only[1]
    END AS program_date
  FROM matches
)
UPDATE program_versions pv
SET program_date = dates.program_date
FROM dates
WHERE pv.program_id = dates.program_id AND dates.program_date IS NOT NULL;
