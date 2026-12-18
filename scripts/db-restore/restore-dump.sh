#!/usr/bin/env bash
# Replaces the contents of $DATABASE_URL with a dump made by db-backup.yml, then applies any newer
# migrations. Everything runs in one transaction, so a failure leaves the database as it was.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is not set}"
# Neon's pooler shares connections, so the dump's session settings (an empty search_path) would leak
# into the site's queries. The same host without "-pooler" connects directly.
DATABASE_URL="${DATABASE_URL/-pooler./.}"
dump="$1"
scripts="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

"$scripts/verify-dump.sh" "$dump"
gzip -dc "$dump" > "$work/dump.sql"
"$scripts/pending-migrations-sql.sh" > "$work/migrations.sql"

# The lock timeout stops a stuck query elsewhere from blocking the restore, and with it the site.
cat > "$work/clear.sql" <<'SQL'
SET lock_timeout = '60s';
SET statement_timeout = 0;
SELECT nspowner::regrole AS schema_owner FROM pg_namespace WHERE nspname = 'public' \gset
SET client_min_messages = warning;
DROP SCHEMA public CASCADE;
CREATE SCHEMA public AUTHORIZATION :schema_owner;
GRANT USAGE ON SCHEMA public TO PUBLIC;
SQL

cat > "$work/check.sql" <<'SQL'
DO $$
DECLARE
  name text;
  has_rows boolean;
BEGIN
  FOREACH name IN ARRAY ARRAY['songs', 'song_versions', 'programs', 'users'] LOOP
    EXECUTE format('SELECT EXISTS (SELECT FROM public.%I)', name) INTO has_rows;
    IF NOT has_rows THEN
      RAISE EXCEPTION 'the backup has no rows in %', name;
    END IF;
  END LOOP;
END $$;
SQL

# This account's password is in the repo's public history, and older backups bring it back as an admin.
cat > "$work/accounts.sql" <<'SQL'
DELETE FROM public.users WHERE username = 'ai-test-admin';
SQL

# Terse errors keep row contents, such as user details, out of the Actions log.
run_psql=(psql "$DATABASE_URL" --no-psqlrc --quiet
  --set=ON_ERROR_STOP=1 --set=VERBOSITY=terse --set=SHOW_CONTEXT=never)

if ! "${run_psql[@]}" --output=/dev/null --command='SELECT 1'; then
  echo "::error::Could not connect to the database. The database is unchanged."
  exit 1
fi

status=0
"${run_psql[@]}" --single-transaction --output=/dev/null \
  --file="$work/clear.sql" --file="$work/dump.sql" \
  --file="$work/migrations.sql" --file="$work/accounts.sql" --file="$work/check.sql" || status=$?

case "$status" in
  0) ;;
  2) echo "::error::Lost the database connection during the restore. Check the site's data: the restore either fully applied or did nothing."
     exit 1 ;;
  *) echo "::error::Restore failed and was rolled back. The database is unchanged."
     exit 1 ;;
esac

echo "Restore committed. Row counts:"
"${run_psql[@]}" --command="
  SELECT (SELECT count(*) FROM public.songs) AS songs,
    (SELECT count(*) FROM public.song_versions) AS song_versions,
    (SELECT count(*) FROM public.programs) AS programs,
    (SELECT count(*) FROM public.users) AS users,
    (SELECT count(*) FROM public.users WHERE is_admin) AS admins"
echo "Admin rights and passwords are now as they were when the backup was made. Check who is an admin."
