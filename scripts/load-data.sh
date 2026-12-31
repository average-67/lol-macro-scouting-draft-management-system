#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export DATABASE_URL=postgresql://lookout@127.0.0.1:5433/lookout-db
dump=lookout-db.dump
in_postgres() { docker compose exec --no-TTY postgres "$@"; }

docker compose up --detach --wait postgres
uv run grid-loader migrate
filled=$(in_postgres psql --username lookout --tuples-only --no-align --command 'select exists (select from matches)' lookout-db)
if [ $# -eq 0 ] && [ "$filled" = f ] && [ -f "$dump" ]; then
  in_postgres dropdb --username lookout --maintenance-db postgres --force lookout-db
  in_postgres createdb --username lookout --maintenance-db postgres lookout-db
  in_postgres pg_restore --username lookout --dbname lookout-db --no-owner --single-transaction <"$dump"
  uv run grid-loader migrate
  [ -n "${LOL_DRAFT_KEY:-}" ] || exit 0
elif [ $# -gt 0 ] || [ "$filled" = f ] || [ -z "${LOL_DRAFT_KEY:-}" ]; then
  uv run grid-loader load "$@"
fi
[ -z "${LOL_DRAFT_KEY:-}" ] || uv run grid-loader nightly
uv run lol-draft evaluate --markdown /dev/null
in_postgres pg_dump --username lookout --format=custom --no-owner --no-privileges lookout-db >"new-$dump"
mv "new-$dump" "$dump"
