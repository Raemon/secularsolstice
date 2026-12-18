-- Every edit says who made it in a way a person can't fake.
-- AI and other automated accounts (users.is_ai) are made by the server, and their names now always end in " [AI]".
-- People's usernames can't contain square brackets, so the ending means what it says.
-- Run this before deploying the code that goes with it, which reads created_by_user_id.

-- Rename the AI accounts that predate the ending, and the edits signed with their names.
UPDATE songs SET created_by = created_by || ' [AI]' WHERE created_by IN (SELECT username FROM users WHERE is_ai AND username NOT LIKE '% [AI]');
UPDATE song_versions SET created_by = created_by || ' [AI]' WHERE created_by IN (SELECT username FROM users WHERE is_ai AND username NOT LIKE '% [AI]');
UPDATE song_changes SET created_by = created_by || ' [AI]' WHERE created_by IN (SELECT username FROM users WHERE is_ai AND username NOT LIKE '% [AI]');
UPDATE programs SET created_by = created_by || ' [AI]' WHERE created_by IN (SELECT username FROM users WHERE is_ai AND username NOT LIKE '% [AI]');
UPDATE program_versions SET created_by = created_by || ' [AI]' WHERE created_by IN (SELECT username FROM users WHERE is_ai AND username NOT LIKE '% [AI]');
UPDATE comments SET created_by = created_by || ' [AI]' WHERE created_by IN (SELECT username FROM users WHERE is_ai AND username NOT LIKE '% [AI]');
UPDATE users SET username = username || ' [AI]' WHERE is_ai AND username NOT LIKE '% [AI]';

-- The account behind created_by, which stays right when that account is renamed. Null where the name is not an
-- account's: imports, and people an admin credited by name. Users are not among the tables that refuse deletes
-- (a test admin is removed after use), so removing one leaves its edits signed by name only.
ALTER TABLE songs ADD COLUMN created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE song_versions ADD COLUMN created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE song_changes ADD COLUMN created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE programs ADD COLUMN created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE program_versions ADD COLUMN created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL;

UPDATE songs t SET created_by_user_id = u.id FROM users u WHERE u.username = t.created_by AND u.merged_into IS NULL;
UPDATE song_versions t SET created_by_user_id = u.id FROM users u WHERE u.username = t.created_by AND u.merged_into IS NULL;
UPDATE song_changes t SET created_by_user_id = u.id FROM users u WHERE u.username = t.created_by AND u.merged_into IS NULL;
UPDATE programs t SET created_by_user_id = u.id FROM users u WHERE u.username = t.created_by AND u.merged_into IS NULL;
UPDATE program_versions t SET created_by_user_id = u.id FROM users u WHERE u.username = t.created_by AND u.merged_into IS NULL;

-- created_by is always chosen by the server (see actorOf in lib/adminAuth.ts), and usernames are unique, so the
-- account is looked up from it here instead of being passed through every insert.
CREATE FUNCTION set_created_by_user_id() RETURNS trigger AS $$
BEGIN
  IF NEW.created_by_user_id IS NULL AND NEW.created_by IS NOT NULL THEN
    SELECT id INTO NEW.created_by_user_id FROM users WHERE username = NEW.created_by AND merged_into IS NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON songs FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON song_versions FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON song_changes FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON programs FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON program_versions FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
