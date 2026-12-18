-- Separate from `archived` (which soft-deletes a version): a list-archived file stays visible,
-- but only under "Show Archived" in its song's version list.
ALTER TABLE song_versions ADD COLUMN list_archived boolean NOT NULL DEFAULT false;
