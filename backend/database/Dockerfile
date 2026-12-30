# Lookout's nightly GRID Open Access data loading: starts, loads what is new, ends. How to deploy it: docs/deploy.md
FROM ghcr.io/astral-sh/uv:0.13.13-python3.14-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client zstd
WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONPATH=/app/backend/src UV_FROZEN=1 HOME=/app DATABASE_FILES=/tmp/files

COPY pyproject.toml uv.lock .python-version ./
COPY backend/pyproject.toml backend/
RUN uv sync --only-group data-loading && python -c "import duckdb; duckdb.execute('INSTALL icu')"

# only the parts of the app it uses; a new part must also be in the watch paths on Railway
COPY backend/src/lol_draft/__init__.py backend/src/lol_draft/
COPY backend/src/lol_draft/core backend/src/lol_draft/core
COPY backend/src/lol_draft/dao backend/src/lol_draft/dao
COPY backend/src/lol_draft/data backend/src/lol_draft/data
COPY backend/src/lol_draft/ingest backend/src/lol_draft/ingest
COPY backend/src/lol_draft/openaccess backend/src/lol_draft/openaccess
COPY backend/src/lol_draft/schemas backend/src/lol_draft/schemas
COPY backend/database backend/database

USER nobody
CMD ["python", "backend/database/grid_open_access_data_loading.py"]
