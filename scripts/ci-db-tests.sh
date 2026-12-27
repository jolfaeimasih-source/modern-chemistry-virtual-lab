#!/usr/bin/env bash
set -euo pipefail

# Replay the tracked migration set in lexical/version order, including employee operations and shift scheduling.
mapfile -t migrations < <(find supabase/migrations -maxdepth 1 -type f -name '*.sql' | sort)
if [[ "${#migrations[@]}" -ne 57 ]]; then
  echo "Expected 57 tracked migrations for this CI fixture; found ${#migrations[@]}." >&2
  exit 1
fi

for migration in "${migrations[@]}"; do
  echo "Applying CI fixture SQL: $migration"
  PGPASSWORD=postgres psql --host 127.0.0.1 --port 55432 --username postgres --dbname postgres --set ON_ERROR_STOP=1 --file "$migration"
done

mkdir -p .ci/supabase/tests
cp supabase/tests/*.test.sql .ci/supabase/tests/
supabase --workdir .ci test db
