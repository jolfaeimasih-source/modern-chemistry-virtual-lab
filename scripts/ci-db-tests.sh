#!/usr/bin/env bash
set -euo pipefail

# Replay through the Supabase CLI so CI validates schema and migration history.
# The workflow pins Supabase CLI v2 to keep this command contract stable.
mapfile -t migrations < <(find supabase/migrations -maxdepth 1 -type f -name '*.sql' | sort)

if [[ "${#migrations[@]}" -eq 0 ]]; then
  echo "No tracked Supabase migrations were found." >&2
  exit 1
fi

declare -A seen_versions
for migration in "${migrations[@]}"; do
  filename="${migration##*/}"
  version="${filename%%_*}"
  if [[ ! "$version" =~ ^[0-9]{14}$ ]]; then
    echo "Invalid migration filename/version: $filename" >&2
    exit 1
  fi
  if [[ -n "${seen_versions[$version]:-}" ]]; then
    echo "Duplicate migration version $version: ${seen_versions[$version]} and $filename" >&2
    exit 1
  fi
  seen_versions[$version]="$filename"
done

mkdir -p .ci/supabase/migrations .ci/supabase/tests
cp "${migrations[@]}" .ci/supabase/migrations/
cp supabase/tests/*.test.sql .ci/supabase/tests/

# Rebuild only the isolated CI database using the standard migration runner.
supabase --workdir .ci db reset --local
supabase --workdir .ci test db
