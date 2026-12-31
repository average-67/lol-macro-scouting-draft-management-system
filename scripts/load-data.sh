#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export DATABASE_URL=postgresql://lookout@127.0.0.1:5433/lookout-db
docker compose up --detach --wait postgres
uv run grid-loader load "$@"
uv run lol-draft evaluate --markdown /dev/null
