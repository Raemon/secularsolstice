#!/usr/bin/env bash
# Fails unless the file is an intact gzip holding a complete plain-format pg_dump.
# A truncated dump must be caught here: psql treats end-of-file inside COPY data as the end of the
# data, so it would load the partial table without an error.
set -euo pipefail

dump="$1"

gzip -t "$dump"

# Newer pg_dump versions write an \unrestrict line after this trailer.
if ! gzip -dc "$dump" | tail -n 10 | grep -qx -- '-- PostgreSQL database dump complete'; then
  echo "::error::${dump} is not a complete pg_dump file"
  exit 1
fi

echo "Verified: ${dump} is a complete dump"
