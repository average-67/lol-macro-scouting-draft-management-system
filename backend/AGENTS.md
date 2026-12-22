# AGENTS.md (backend)

FastAPI API over DuckDB (SQLAlchemy Core). How the parts fit together: [docs/architecture.md](../docs/architecture.md); environment variables: [docs/deploy.md](../docs/deploy.md). Design notes, research and reviews are in the research archive outside the repo (`../research/lol/`, never pushed); a comment like `doc 24` or `11 F2` cites a note there.

## Structure

The same layout as the VALORANT app; these files are the same text in both apart from the package name, change both together: `core/evidence.py` (`Share`, `THIN`, `Evidence`), `core/order.py` (`ranked`), `core/errors.py`, `api/cache.py` (`AnswerCache`), `api/errors.py`, `dao/engine.py`, `dao/profiles.py`, `openaccess/` and the rate limit in `api/app.py`. `core/game.py` holds what differs for modules that are otherwise shared (names, port, page leagues, help texts), so `core/settings.py`, `core/evidence.py`, `core/stats.py`, `cli.py`, `mcp/server.py` and `mcp/tool.py` stay free of game text. Code lives in `src/lol_draft/`:

- `ingest/`: reads the GRID data (`meta.py`; the feeds through `stream.py` (events, state merge), `game.py` (`GameState`, one game's reducer) with its records in `rows.py` (`GameRows`, `PlayerFeed`, `TeamFeed`) and `metrics.py` (pure measures); `align.py`, `roles.py`; `event_rows.py` the per-event tables, with `items.py` saying what an item is) and writes the build database `.cache/build.duckdb` (`build.py`: `ingest(data, out, workers)` returns an `IngestReport` from `report.py`, kept as the `ingest_report` table and as `ingest_report.json` beside the database; `dao/build_schema.py`, `dao/build_store.py`, `dao/engine.py`).
- `dao/`: the table definitions and the readers. `build_schema.py` is the build database, `build_reads/` every read of it, module functions over the connection (`sources.py` the kept sources and first day, `units.py` windows, team rows and player rows, `objectives.py` takes, inhibitors, Control Wards and gold leads, `builds.py` items, runes, levels and ultimates, `drafts.py` picks and `seen`, `results.py`, `positions.py` the map spot counts, `kept.py` what the export writes beside the answers; map constants in `core/maps.py`; `tests/unit/test_sql_in_dao.py` fails when a query is built or run, or SQLAlchemy's query names, duckdb or polars are imported, anywhere else, and when `dao/` imports `services` or `export`) and `run_cache.py` the per-run cache (`per_run`, `clear`) the services and the export keep those reads in, `app_schema.py` the app database `backend/data/app.duckdb`; the API reads the app database only, through `catalog.py` (`Catalog`: health from the manifest, the `EXPORT_VERSION` check, teams, windows, filters, champions), `answers.py` (`AnswerKey`, the address of an answer, its fields are `ANSWER_KEY[1:]`; `AnswerDao`: `read(feature, key)` raises the 404 with its cuts, `find(feature, key)` returns None, `of_window(feature, team, window)` lists a window's answers, `manifest`) and `counters.py` (`CounterDao`); `app.py` (`AppDao`: `types()`, `tables()`) reads the written tables for the leak scan.
- `core/part.py`: `Part` (a game number or a side: the `slice` of a key), `WHOLE`, `PARTS`, `SIDE_PARTS`, `GAME_NUMBERS`; `dao` and `services` both read it.
- `services/`: the logic, one module per area. The team features (players, champions, items, draft_habits, fearless, objectives, economy, maps, jungle) each have `build(conn, team, window, ...)` over the build database (`dao/build_reads/` reads a window once per export, `rows.py` shapes it into `TeamGame`, `builds.py` joins each player-game with its items, ultimates and levels; `accuracy.py` builds the accuracy rows) and run only at export time. At run time `sheet.py` composes the sheet, and the board, preview and ledger read `DraftCounts` from the app database (`CounterDao`), and `flags` (`services/flags.py`) and the sheet are composed from stored answers, as in the VALORANT app.
- `schemas/`: the Pydantic models, one module per area, plus `base.py` (`Out`, `In`), `enums.py`.
- `core/`: helpers shared by every layer: `evidence.py` (`Share`, `THIN`, `Evidence`), `order.py` (`ranked`, the same in both), `draft.py` (the 20-step draft order and the draft count maths), `rules.py` (`EXPORT_VERSION`, the lift constants), `stats.py` (`shrink_mean`), `samples.py` (`x_of_n`, `share_of`, `lift`, `mean_of`, `median_of`), `game.py` (what this app is), `floor.py` (the leak scan's ID columns and the 20 grid), `errors.py`, `windows.py` and `settings.py`.
- `api/`: `app.py`'s `create_app(settings)` builds the FastAPI app over the app database (`cache.py` `AnswerCache`, password gate, rate limit, gzip, CORS) and `contract()` the same app without data, for the contract; `routes/` (one module per area, each router with its own prefix; shared parameters in `params.py`, the dependencies that read them in `deps.py`, `GATES` and `problem()` in `responses.py`; `policy.py` checks team, opponent and window once against the `Catalog`). One data path: no local or hosted mode. The app database is `backend/data/app.duckdb` (gitignored, written by `export`); `serve` refuses to start without it.
- `export/`: `build.py` (`run`) writes the app database from the build database, scans it and moves it into place; `exporter.py` (`Exporter`) builds the rows through the services (each answer one zstd frame) and wires the builders to `SHAPES`; `window_jobs.py` spreads the windows over worker processes (`Plan` is what a worker receives); `phase.py` logs a phase's seconds and memory; `layout.py` says where each feature is written (`Shape` flags: windows, opponents, parts, macro; `keys()` yields the `AnswerKey`s of a team through `AnswerKey.of`; `SHAPES` is the one ordered list of features, in row order; `tests/unit/export/test_layout.py` fails when a `Feature` lacks a shape, a read or a route), `answer_rows.py` builds the filters and the health facts, `catalog_rows.py` the catalog rows (teams, champions); the draft counter rows are `services/draft/counter_rows.py` (`drafts.seen(conn, as_of)`, walk-forward), which `evaluate` scores too, `leak/` is the leak scan (`payload.py` the payload rules and `payload()`, public: the e2e test runs it over served JSON, with its table of shape rules `GROUPS`; `scan.py` `scan()` over the app database). It checks ID columns, GRID IDs and UUIDs, grids finer than 20 (`core/floor.py`). The one-game rule, the remainder relations and the map cell minimum were dropped: licence 4(b), [decisions.md](../docs/decisions.md).
- `core/settings.py`: `Settings.from_env()`, the only reader of the environment, and the fixed paths (`REPO`, `APP_DB`, `CONTRACT`, `BUILD_DB`), anchored to the module file (`BACKEND = parents[3]`; `APP_DB = BACKEND/data/app.duckdb`) so every command works from any directory (`data_dir` stays relative to the working directory, like `STL_DATA_DIR`).
- `openaccess/`: `lol-draft open-access sync` and `status`, which download this game's GRID Open Access data outside the repo (`client.py` the GraphQL client, the key from `Settings`, never logged; `sync.py` the catalog, states and resume). A command package like `ingest/`: nothing imports it, and it imports only `core`. Both apps keep the same names; only `core/settings.py` reads the environment (`GRID_OA_DIR`, `LOL_DRAFT_KEY`; a test fails on any other `os.environ` or `getenv`).
- Second source: `ingest/open_access.py` reads the Open Access states in `Settings.open_access_dir` (`ingest --open-access DIR` overrides it) as rows with `source = 'open_access'` (the starter's are `grid`); a series already in the starter data is skipped and compared instead, a missing folder is logged and skipped. The build reads in `dao/build_reads/sources.py` (`Sources.chosen`, applied by `jobs.py`) keep only the sources of `Settings.sources` (`LOL_DRAFT_SOURCES`, default `grid`), so `evaluate` and `export` do not move with the extra rows. Same names in both apps.
- `evaluate/`: `evaluation.py` runs every test (`STAGES`, `run`, `EVALUATION_VERSION`), `markdown.py` writes `docs/evaluation.md`, `bootstrap.py` the statistics (resampling, Spearman, Benjamini-Hochberg), `notes.py` the evidence of a span, `walk.py` which games are history for which (events overlap, games start together). The draft lists: `draft_walk.py` (day by day over the build database), `draft_lists.py` (one game), `plain_lists.py` (the lists ours are measured against), `draft_score.py` (the hits), with `next_game.py`, `instead.py` and `lane_flag.py` scored on the same walk. Every other module is one test; `repeat.py` holds the repeat tests behind the macro claims, `role_accuracy.py` the check of the inferred roles. `export` reads the result through `jobs.py` (the cached `Evaluation` model in `schemas/evaluation.py`).
- `cli.py`: the `lol-draft` commands (`ingest`, `evaluate`, `export`, `serve`, `openapi`); `jobs.py` holds `ingest`, `evaluate` and `export` and loads only when one runs, so `serve` and `openapi` import neither the ingest nor the export code. `serve` reads `Catalog.teams()` first and exits 1 naming `lol-draft export` when the app database is from older code (`EXPORT_VERSION`).
- Imports point one way: `api` imports `services`, which import `dao`, `schemas` and `core`. `schemas` imports only `core`. The four command packages (`ingest`, `export`, `evaluate`, `api`) never import each other, and `core`, `dao`, `schemas` and `services` import none of them; `tests/unit/test_import_rules.py` checks both, with no exception. `jobs.py` is the only place that joins commands. `core` and `schemas.enums`/`schemas.base` are the base layer: `core` imports nothing else from `schemas`, `schemas` imports only `core`, `dao` imports no `services`, `services` import no command (the same test file).

## Commands and shared code

| Command | Package | Reads | Writes |
| -- | -- | -- | -- |
| `ingest` | `ingest/` | GRID files | `.cache/build.duckdb` |
| `export` | `export/` | build database | `backend/data/app.duckdb` |
| `evaluate` | `evaluate/` | build database | `docs/evaluation.md`, the evaluation cache |
| `serve` | `api/` | app database | HTTP |

Shared by all: `core/`, `dao/`, `schemas/`, `services/`; `cli.py` and `jobs.py` start the commands.

## Module map

| Path | Holds | Reads from |
| -- | -- | -- |
| `ingest/` | GRID files to the build database | `STL_DATA_DIR` |
| `dao/` | table definitions, engine, the readers `Catalog`, `AnswerDao`, `CounterDao`, `AppDao`, `build_reads/` (all build database reads), `run_cache.py`, the build writer `build_store.py` | DuckDB |
| `services/` | feature logic (`build(conn, team, window, ...)`), `rows.py` (`TeamGame`, `team_games`), `draft/` count logic | `dao`, `schemas`, `core` |
| `schemas/` | Pydantic models, `enums.py` (every code a `StrEnum`), `base.py` (`Out`, `In`) | `core` |
| `core/` | `game`, `evidence`, `order`, `draft`, `draft_strength`, `rating`, `rules`, `stats`, `samples`, `floor`, `windows`, `settings`, `errors` | nothing above it |
| `export/` | app database writer (`build`, `exporter`, `window_jobs`, `phase`, `layout`, `answer_rows`, `catalog_rows`), leak scan (`leak/`) | build database, `services` |
| `evaluate/` | walk-forward draft-list test, repeat tests, role accuracy (markdown for `docs/evaluation.md`) | build database, `services` |
| `api/` | `create_app`, `contract`, `cache`, `routes/` (`catalog`, `champions`, `draft`, `team`), `deps`, `policy`, `errors` | app database |
| `cli.py`, `jobs.py` | `ingest`, `evaluate`, `export`, `serve`, `openapi` | all of the above |

## Rules

- A share in a response is a `Share` (`count` of `total`); every other number sits beside the games behind it.
- Walk-forward only: no engine function reads a game that started at or after its `as_of`.
- Windows are patches, splits, events and seasons, never day counts.
- The API returns values and codes, never verdict text; the client writes the words.
- No GRID IDs in any response: teams and players by name slug, series by `date-team-team` keys.
- A rate over one game is served like any other, with the thin mark (n < 8); a key with nothing stored answers 404 `no_games_in_window` (params team, window). The leak scan fails ID columns, GRID IDs and UUIDs, finer map grids, raw positions, and cells or centres off their layer's own grid.

## Conventions

- Fix ruff findings instead of adding `noqa`; add a rule to the ignore list only with a reason. No `fmt: skip`, no `type: ignore`.
- Records in frozen dataclasses or Pydantic models; behaviour in small classes or functions.
- Comments: a `#` line, or a short `#` block, only above heavy logic: a statistics rule, a data quirk, a non-obvious join. No docstrings that restate the name. Ruff's docstring rules (`D`) stay off.
- Exception, the API docs: every Pydantic model in `schemas/` and `core/evidence.py` has a one-line class docstring and `Field(description=...)` on every field (unit, numerator and denominator of each `Share`, null meaning, list order, allowed values); computed fields use `@computed_field(description=...)`. Every route in `api/routes/` carries `tags`, `summary`, `description` (first line: the coach decision it serves), `response_description`, its `responses` (404 and 422 `ErrorOut`, `{code, params}`) and `Annotated` parameters with description and examples. `/docs` alone should be enough to build the frontend.
- Queries are SQLAlchemy Core over DuckDB, with an explicit `order_by` wherever row order matters; table definitions live only in `dao/*_schema.py`. No Polars, pandas or pyarrow.
- Tests build GRID-shaped data in code (`tests/support/grid.py`, `tmp_path`) and never read the real data repo. Test folders are namespace packages without `__init__.py`.
- Three tiers, marked by folder (`tests/conftest.py`):
  - `tests/unit`: pure functions and rules over small inputs, no database.
  - `tests/integration`: DAOs, services, ingest and export over fixture build and app databases, and the app in process.
  - `tests/e2e`: `lol-draft serve` in its own process on a free port, over HTTP. It checks that the served contract equals `contract/openapi.json`, that every answer is the same under three `PYTHONHASHSEED` values, that the served JSON passes the leak checks (`payload()`), and the password gate.
  - Support in `tests/support/`: `grid.py` (fake GRID files), `build_db.py`, `drafts.py`, `urls.py` (the routes called), `client.py` (the app in process), `server.py` (the real server), `modules.py`. A session fixture points `LOL_DRAFT_APP_DB` at nothing, so no test reads the real app database.
- `uv run pytest` runs unit and integration locally; `uv run pytest -m e2e` runs end-to-end, locally only. CI stays light: prek; `uv run pytest -m "not e2e"`, the contract check; the frontend job.
- After changing API models or routes, regenerate `contract/openapi.json` (`uv run lol-draft openapi`).

### REST and API contract

- Resource first, plural nouns, ids in the path (`/api/teams/{team}/players`); windows, opponent and filters are query parameters. `/api` prefix, kebab-case segments, snake_case JSON, no version segment: `contract/openapi.json` is the version.
- 200 read, 404 unknown team, opponent or window and nothing stored for the key (`no_games_in_window`), 422 bad or contradictory parameters (`game_number` with `side`, a value over its length limit: team 40, opponent 40, window 100), 405 wrong method, 401 and 429 from the gate and the limit (listed on every operation through `GATES`). Every 4xx body is `ErrorOut {code, params}`; the API sends codes, never prose. No RFC 9457 `problem+json`. Routes give each error with example bodies through `problem()` in `api/responses.py`.
- One endpoint per feature, under the team: `/api/teams/{team}/<feature>` (`filters`, `forecast`, `players`, ...). Computations that are not resources keep one prefix (`/api/draft/board`, `/api/draft/fearless`): POST for a body, GET for a cacheable read.
- `/api/health` returns `status` (`ok` or `no_data`) with the data cut and counts.
- `operation_id` is the function name (`generate_unique_id_function`), `separate_input_output_schemas=False`, every route has one tag, 404 and 422 `ErrorOut`. `tests/unit/test_openapi_conventions.py` checks the spec: every operation has an id, tags and `ErrorOut` responses, and no inline `enum`.
- `contract/openapi.json` is generated (`uv run lol-draft openapi`, sorted keys), never edited; `--check` runs in CI and in the e2e test against the served spec.

### FastAPI and Pydantic

- One `APIRouter` per area in `api/routes/`, shared parameters (`TeamPath`, `Opponent`) in `api/params.py`, dependencies (`TeamFilters`, `MatchupFilters`) in `api/deps.py`; tests use `dependency_overrides`. Domain errors live in `core/errors.py`, one handler maps them to `ErrorOut`.
- Every code is a `StrEnum` in `schemas/enums.py` (a named `$ref` in the contract), never an inline `Literal` in a model. Response models extend `Out` (frozen); request bodies extend `In` (`extra="forbid"`). Nullable fields have an explicit `= None`. No anonymous nested dicts: use a named model.
- Model names are noun plus role suffix and unique across modules; import from the area module, no re-export hub.
- `/docs` and `/openapi.json` stay on; the built frontend (`frontend/dist/`) is mounted at `/` after every API route, when it is there.

### Storage and tools

- One data path: the API reads `backend/data/app.duckdb` only. Never read `.cache/build.duckdb` or GRID files from a route. Why DuckDB: [docs/decisions.md](../docs/decisions.md).
- `core/floor.py` is the only source of the leak scan's ID columns and the 20 grid; `export/leak/` fails on a leak.
- Ruff `select = ["ALL"]` with short reasoned ignores; ty on py314, pinned by `uv.lock`; prek runs format, lint, ty and `uv lock --locked` on commit, pytest on push, and the `type(scope): summary` check on the message.
- Answers are cached in process (`AnswerCache`, LRU, 256 entries): the key is the path and the sorted query pairs the route declares, so a parameter the route ignores makes no new entry. The same class as in the VALORANT app.
- Ports: LoL 8100, VALORANT 8200.

### Railway

- The root `Dockerfile` builds two stages: `node:24-slim` runs `npm ci` and `npm run build` in `frontend/`; `python:3.14-slim` installs the main dependencies only (`uv sync --package lol-draft`, frozen, no dev group) and the source, and copies the built app to `frontend/dist/`, which the API serves at `/` (a deep link gets `index.html` with status 200). The `.dockerignore` is an allowlist and the licence gate: no data file enters the image.
- The app database lives on a Railway volume at `/data` (`LOL_DRAFT_APP_DB=/data/app.duckdb` in the image). The manual script `deploy/railway-data.sh <service>` (never run by CI) uploads it (`railway volume files upload`) and runs `railway redeploy`. The container waits for the file before `serve` starts.
- `.railway/railway.ts` (Railway infrastructure as code; `railway.json` is closed to new services and ends on 2027-01-01): the service, the volume, region, health check `/api/health` (300 s, so a first deploy can wait for the upload), restart on failure, no sleep, resource caps. Applied by hand with `railway config apply`. No GitHub workflow deploys or calls Railway; deploys are manual.
- Measured 2026-12-13 with a local `docker build` and the database on a mounted folder: image 459 MB, the server at 168 MiB of memory after start. One process: the cache, the rate limit and `gc.freeze()` after the warm-up are per replica.
- `LOL_DRAFT_CLIENT_IP_HEADER=x-real-ip` in the image: the rate limit keys on Railway's client address header. Unset (local), it keys on the socket peer and ignores forwarded headers.

## Commands

`uv sync` installs everything serving needs. Paths are anchored to the repo, so commands also work from `backend/`. Settings from the environment: `STL_DATA_DIR`, `LOL_DRAFT_APP_DB`, `LOL_DRAFT_PASSWORD`, `LOL_DRAFT_CORS_ORIGINS`, `LOL_DRAFT_RATE_LIMIT`, `LOL_DRAFT_CLIENT_IP_HEADER` (all read in `core/settings.py`).

Run from the repo root: `uv run pytest` · `uv run ruff format` · `uv run ruff check --fix` · `uv run ty check` · `uv run lol-draft ingest`
