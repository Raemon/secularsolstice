-- "Archived" now has one meaning for a song's files: hidden by default, shown under "Show Archived", and still
-- loaded wherever it is asked for by id (programs that use it, its history, its comments).
-- song_versions.archived used to mean "deleted" and list_archived meant "hidden in the list"; archived takes over the
-- second meaning. A file is archived when its newest version is, and archiving saves a new version.
-- Deploy the code that reads `archived` this way before running this: older code treats archived rows as gone.
UPDATE song_versions SET archived = true WHERE list_archived = true;

-- list_archived is no longer read or written. It stays for now so that code deployed before this migration keeps working.
COMMENT ON COLUMN song_versions.list_archived IS 'Unused since migration 060 (merged into archived). Safe to drop.';

-- Songs have no versions of their own, so changes to a song's title, tags, archived and draft flags are recorded
-- here. Rows are only ever added.
CREATE TABLE song_changes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  song_id uuid NOT NULL REFERENCES songs(id),
  field text NOT NULL,
  old_value jsonb,
  new_value jsonb,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX song_changes_song_id_idx ON song_changes (song_id, created_at DESC);
