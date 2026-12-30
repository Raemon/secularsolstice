-- Nothing is permanently deleted: songs and programs are archived, votes are retracted, and a guest account that is
-- merged into a real one stays behind, pointing at it.
-- Run this before deploying the code that goes with it: that code reads the new columns on every request, and the
-- older code only loses un-voting and guest sign-in merges (both refused by the trigger) until the deploy.

-- A vote that is taken back keeps its row; voting again clears this.
ALTER TABLE votes ADD COLUMN retracted_at timestamptz;

-- Set when a guest's history is moved into the account they signed in to. A merged account can no longer be used.
ALTER TABLE users ADD COLUMN merged_into uuid REFERENCES users(id) ON DELETE SET NULL;

-- The site never deletes from these tables, so a DELETE or TRUNCATE is a bug or a mistake and is refused.
-- To purge something that must go (spam, a takedown), an admin runs the delete in a transaction that first does
--   SET LOCAL app.allow_delete = 'on';
-- Nothing in the app sets that.
CREATE FUNCTION forbid_delete() RETURNS trigger AS $$
BEGIN
  IF current_setting('app.allow_delete', true) = 'on' THEN
    IF TG_LEVEL = 'ROW' THEN
      RETURN OLD;
    END IF;
    RETURN NULL;
  END IF;
  RAISE EXCEPTION '% on % is refused: rows here are archived or retracted, never deleted', TG_OP, TG_TABLE_NAME
    USING HINT = 'To purge on purpose, run SET LOCAL app.allow_delete = ''on'' in the same transaction.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER forbid_delete BEFORE DELETE ON songs FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_delete BEFORE DELETE ON song_versions FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_delete BEFORE DELETE ON song_changes FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_delete BEFORE DELETE ON programs FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_delete BEFORE DELETE ON program_versions FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_delete BEFORE DELETE ON comments FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_delete BEFORE DELETE ON votes FOR EACH ROW EXECUTE FUNCTION forbid_delete();

CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON songs FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON song_versions FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON song_changes FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON programs FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON program_versions FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON comments FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON votes FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
