#!/usr/bin/env bash
# Prints a psql script that applies every db/migrations file not recorded in schema_migrations.
# `yarn migrate` can't be used during a restore: it commits each statement separately, so a failed
# migration would leave the live site on a half-migrated database.
set -euo pipefail
export LC_ALL=C

# Must match the checksum in scripts/runMigrations.ts, so that `yarn migrate` accepts these rows.
migration_checksum() {
  node -e '
    const text = require("fs").readFileSync(process.argv[1], "utf8").trim();
    if (text) console.log(require("crypto").createHash("sha256").update(text, "utf8").digest("hex"));
  ' "$1"
}

cd "$(dirname "$0")/../../db/migrations"

# A COMMIT inside a migration would end the restore's transaction early, so a later failure couldn't
# be rolled back.
if grep -niE '(^|;)[[:space:]]*(begin|start transaction|commit|end|rollback|abort)([[:space:]]+(work|transaction))?[[:space:]]*;' ./*.sql >&2; then
  echo "::error::The migrations above control their own transaction, so they can't run inside a restore. The database is unchanged." >&2
  exit 1
fi

echo "SET search_path = public;"

for file in *.sql; do
  checksum=$(migration_checksum "$file")
  if [ -z "$checksum" ]; then continue; fi

  cat <<SQL
SELECT NOT EXISTS (SELECT FROM schema_migrations WHERE filename = '${file}') AS pending,
  EXISTS (SELECT FROM schema_migrations WHERE filename = '${file}' AND checksum <> '${checksum}') AS changed \gset
\if :changed
\warn '::warning::${file} has changed since it was applied to this backup; leaving it as applied'
\endif
\if :pending
\warn 'Applying migration ${file}'
SQL
  # CREATE INDEX CONCURRENTLY can't run inside the restore's transaction.
  sed -E 's/(INDEX) +CONCURRENTLY/\1/I' "$file"
  cat <<SQL

;
INSERT INTO schema_migrations (filename, checksum) VALUES ('${file}', '${checksum}');
\endif
SQL
done
