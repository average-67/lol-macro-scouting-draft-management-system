# Backend guide

How to run the backend: the export, the storage path, the evidence types and the commands. The layout, rules and conventions are in [backend/AGENTS.md](../backend/AGENTS.md); the endpoints are in `contract/openapi.json` (generated, never edited).

- No real team-level number from the GRID data appears here (data licence).
- "Game" means one valid LoL game (`session_valid = True`); "team-game" is one team in one game.

______________________________________________________________________

## 1. Export and the app database

`lol-draft export` writes `backend/data/app.duckdb` from `.cache/build.duckdb` through the services: aggregates only, under the privacy floor (`core/floor.py`), then the leak scan (`export/check.py`) fails the run on any finding. The API reads only that file. Decision and measurements: [decisions.md](decisions.md).

## 2. DuckDB, one data path

Ingest writes the build database `.cache/build.duckdb`; export writes the app database `backend/data/app.duckdb`; the API opens the app database read-only through `dao/catalog.py`, `dao/answers.py` and `dao/counters.py`. Queries are SQLAlchemy Core with an explicit `order_by`. No Parquet, Polars, pandas or pyarrow.

## 3. Evidence types ([evidence.py](../backend/src/lol_draft/core/evidence.py))

- **`Rate(x, n, unit)`**: frozen; computed `label` = `"x/n unit"` and `share` = `x/n` or `null` when `n == 0`. Units used: `games`, `team-games`, `bans`, `meetings`, `times`, `picks new on stage`, `games when open`, `steps`, `names`, `player-games`, ...
- **`wilson(x, n)`**: 95% Wilson score interval (`Z95 = 1.959964`), `(0, 1)` when `n = 0`. Used for series-level blue-side verdicts (macro `_sides`) and the win gate.
- **`shrink_mean(mean, n, prior, k)`** (in `core/stats.py`, with `x_of_n` and `share_of`) = `(mean * n + prior * k) / (n + k)`: `k` games' worth of prior. Used by the macro lines.
- **`Line(text, rate, baseline, lift, kind, held)`**: one finding with the fact, its count and the league rate beside it.
- **Verdict words come from the services** so wording is unit-tested: strength ("Close", "Clear edge", "No strength line (reason)"), gold ("ahead at 15", "behind at 15"), side ("small edge, within chance", "blue/red edge beyond chance"), start side ("starts top/bottom more often than the league"), win gate (two sentences), sureness (`sure`, `open`), lane text, comfort text.

How the "x/n" rule is enforced: by type where a number is a `Rate` (the API model has no bare share for those); by convention for the rest. Bare numbers that remain, each next to a sample size: `MacroLine.team/league/shrunk` with `games: Rate`; `GoldCurve.lead` with `games: list[int]`; `PerGame` (`games: int`); `RoleLane.gd15` and `PlayerLine.cs_min` with `games`; `SidesBaseline.share` with the two `Rate`s; `Option.score` ("never shown"); `CountsWindow`; `LaneMatch.edge_gold` with `met: Rate`. No test fails on a bare float, so this is review discipline.

______________________________________________________________________

## 4. How to use it

### 4.1 Commands

All from the repo root with `uv run lol-draft ...` ([cli.py](../backend/src/lol_draft/cli.py); `ingest`, `evaluate` and `export` run in [jobs.py](../backend/src/lol_draft/jobs.py)):

| Command | What it does |
| -- | -- |
| `ingest [--data DIR] [--out FILE] [--workers N]` | Read the GRID data into the build database `.cache/build.duckdb` (defaults: `STL_DATA_DIR` or `../stl-hackathon-2026-grid-starter`). |
| `evaluate [--build FILE] [--markdown FILE]` | Walk-forward evaluation, writes `docs/evaluation.md`. |
| `export [--build FILE] [--out FILE]` | Write the app database `backend/data/app.duckdb` and leak-scan it; exit 1 on findings. |
| `serve [--data FILE] [--host H] [--port P]` | Serve the API over the app database (defaults 127.0.0.1:8100); refuses to start without the file. The repo `demo/` page is served at `/` unless `VERCEL` is set. |
| `openapi [--out FILE] [--check]` | Write `contract/openapi.json`; `--check` fails if out of date (CI). |

Other repo commands: `uv run pytest` (unit and integration), `uv run pytest -m e2e`, `uv run prek run --all-files`. CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) is one job: prek, `uv run pytest -m unit` and the contract check.

### 4.2 Environment

- `STL_DATA_DIR`: the GRID data repo (ingest only).
- `LOL_DRAFT_APP_DB`: the app database (default `backend/data/app.duckdb`). Paths and settings live in `core/settings.py`.
- `LOL_DRAFT_PASSWORD`: when set, HTTP Basic (any user name) in front of every page and answer.
- `LOL_DRAFT_CORS_ORIGINS`: comma-separated browser origins allowed to call the API. Unset: local pages only.
- `LOL_DRAFT_RATE_LIMIT`: requests per minute per client (default 300, kept in the process, so per instance).

### 4.3 Docker ([Dockerfile](../Dockerfile))

`python:3.14-slim` + `uv`; `uv sync --locked --no-dev --package lol-draft`; `CMD lol-draft serve --data /data/app.duckdb --port 8100`. Mount only the exported app database, never the build database. Vercel: see the README and the ADR.

### 4.4 The `.http` files ([backend/http/](../backend/http/))

`catalog.http`, `team.http` and `draft.http`. Variables `host`, `team`, `opponent` come from the folder's JetBrains HTTP Client environment file.
