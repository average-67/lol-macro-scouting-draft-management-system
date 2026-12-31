#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
from=${1:?"usage: scripts/copy-data.sh <address of a database that has the data>"}
docker compose up --detach --wait postgres
pg_dump --format=custom --no-owner --no-privileges "$from" |
  docker compose exec --no-TTY postgres pg_restore --username lookout --dbname lookout-db \
    --no-owner --clean --if-exists --exit-on-error
docker compose restart backend 2>/dev/null || true
