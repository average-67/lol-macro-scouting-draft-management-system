# Backend guide

How to run the backend: the export, the storage path, the evidence types and the commands. Code paths below are relative to `backend/src/lol_draft/`. The layout, rules and conventions are in [backend/AGENTS.md](../backend/AGENTS.md); the endpoints are in `contract/openapi.json` (generated, never edited).

- No real team-level number from the GRID data appears here (data licence).
- Every feature with its evidence code and held-out number, and the removed ones: [features.md](features.md).
- "Game" means one valid LoL game (`session_valid = True`); "team-game" is one team in one game.

______________________________________________________________________

## 1. Export and the app database

By default, `lol-draft export` builds `backend/data/app.duckdb` from `.cache/build.duckdb`: precomputed answers, counters and catalogs, with no raw game tables. `export/plan.py` holds which keys each feature is written at (`Shape`, `keys()`); `export/writer.py` fills them through the services. The writer applies the privacy floor (`core/floor.py`; its relations in `export/privacy/relations.py` and `cells.py`, its repairs in `export/privacy/settle.py`); the leak scan (`export/leak/`) checks the result, and any finding fails the run without replacing the app database. The API reads only the app database. Decision and measurements: [decisions.md](decisions.md).

## 2. DuckDB, one data path

By default, ingest writes the build database `.cache/build.duckdb` and export writes the app database `backend/data/app.duckdb`; the API opens the app database read-only through `dao/catalog.py`, `dao/answers.py` and `dao/counters.py`. Queries use SQLAlchemy Core, with ordering where needed. No Parquet, Polars, pandas or pyarrow.

## 3. Evidence types ([evidence.py](../backend/src/lol_draft/core/evidence.py))

- **`Rate(x=..., n=..., unit=...)`**: frozen; `hidden` marks a count removed by the privacy floor. Computed `low` and `high` are the 95% Wilson bounds, or `null` when `n = 0`; `thin` is true when `n < 8`.
- **`wilson(x, n)`**: 95% Wilson score interval (`Z95 = 1.959964`), `(None, None)` when `n <= 0`. Used for blue-side results, the win gate and draft comparisons.
- **`shrink_mean(mean, n, prior, k)`** (in `core/stats.py`, with `x_of_n` and `share_of`) = `(mean * n + prior * k) / (n + k)`: `k` games' worth of prior. Used by the macro lines and (as `k / (n + prior)`) by the draft lists, so a thin count ranks below a deep one; the raw `x/n` stays shown.
- **Verdicts across several claims**: no answer tests several claims at once. The matchup strength word is one fixed-cutoff call per pair, the blue-side verdict one pooled test, so neither needs a correction. The jungle start verdict was dropped: it fired for 3 of 72 team-seasons and none had later games to test it; the jungle answer gives the team's top-half start share beside its league's.
- Every block that makes a claim carries `evidence` (`repeats`, `history`, `estimated`, `untested`) and `test` (a key of `/api/reference` `tests`, or null), from `core/evidence.py` `Claimed`; the sentences its descriptions share come from `HISTORY_NOTE` there.
- Services return values and codes, not verdict prose. For example, macro lines carry team and league values and a game count; strength, gold and side results carry codes. The client writes the words.

Draft habits list the four side and pick order starts (`starts`, and under `after_loss` and `after_win` the games after losing or winning the previous game; since 2026 the loser holds First Selection). Each start carries how often it happened (`rate`, `league`) and how it turned out: `won` (x = wins, n = their games that started this way) and `league_won` (the same over every team-game in the set). They are records, never advice: no verdict code, because no test showed a team's result on a start repeats. A one-game record is hidden, and one that subtraction would give back is hidden too (decisions.md, section 4).

`Rate` carries its own `x/n` and unit; other values use separate counts where available. Not every value has its own sample size: for example, `GoldCurve.games` counts all games at each minute, not separate win and loss samples, and `MacroLine.league` has no league count in the model. Showing numbers with their samples is client and review discipline, not a guarantee of every response field.

### 3.-1 Windows and patch ranges

A `window` is `all`, a season year, an event slug, or a patch range: `patches-16.12-16.15` (every season) or `<scope>~patches-16.12-16.15` with the scope a season or an event (`2026~patches-16.12-16.15`). The key is the whole contract: a request for a key the export did not store is 404 `window_not_found`, the same as for any unknown window; the length limit is 100. `GET /api/teams/{team}/filters` returns:

- `windows`: every valid `window` value as `{value, games, kind}` (`all`, `season`, `event`, `meta`, `range`, `season_range`, `event_range`): the meta window first, `all`, each season and event, then the served patch ranges, latest first. The same shape as in the VALORANT app;
- `seasons`, `events`: the same entries by kind (an event's `value` is its name, its window key is in `windows`); `patches`: `[{patch, games}]` of the patches the team played with 2 or more games, oldest first;
- `windows[].also` (and `meta.also`): other `window` keys that name exactly the same games (the scoped forms of a bare range, for example); every route accepts them. `patches[]` entries list their `seasons` and `events` keys.
- `meta`: the default window of every team route, the team's latest patches until 10 games;
- `unavailable`: ranges between two patches the team played that are not served, with their games and kind: grey them out. They are not stored (404 `window_not_found`). A range whose count would give one game back is not listed.
- for one window (`?window=`, else the default), read off the stored answers so a listed value never gives 404 or 422: `scope: {window, played, side, game_number, opponent}` (the window counted, the team's games in it, the cut), `opponents: [{team, played}]` (every team `matchup` and `sheet` answer 200 for; `games` against it, 0 under 2; empty for `last-N`), `sides: [{side, played}]` and `game_numbers: [{game_number, played}]` (the slices `players` and `draft-habits` answer), `macro_sides: [{side, played}]` (the sides `objectives` and `economy` answer, over their games of 10:00 or longer).

`last-5`, `last-10` and `last-20` (kind `last`) are the team's latest games, for the routes that take no opponent; with an opponent they are 422 `invalid_opponent`. Which ranges are stored, the cap, and why a range is held back: [decisions.md, section 9](decisions.md#9-exact-windows-a-season-or-event-with-a-patch-range). Every team route reads the same default: the meta window, or the latest season when the team or the opponent lacks it. Every team answer carries `scope: {window, played, side, game_number, opponent}` (`schemas/scope.py`, the same text as in the VALORANT app apart from its unit and cuts): the window it counted, the team's games in it (the cuts do not reduce it) and the side, game number and opponent the answer is cut to, so a page labels itself from the answer. A refused opponent is 422 `invalid_opponent` with `team`, `window` and `reason` (`same_team`, `last_window`, `no_games_in_window`); a 404 `no_games_in_window` or `below_privacy_floor` from `AnswerDao.read` names the cut sent (`side`, `game_number`, `opponent`, `phase`).

______________________________________________________________________

### 3.0 Map layers

Every map layer carries `frame: {image: "ddragon:map11", grid, origin: "top-left"}`: `cell = row * grid + col`, row 0 is the top of the Data Dragon map image, column 0 the left (blue fountain bottom-left); cells of 8+ spots only. `u` and `v` hold each row's cell centre as 0..1 from the top-left of the image (`u` across, `v` down). `ward_grid` and `early_grid` in the build database flip to the same row order on the next ingest.

`GET /api/teams/{team}/maps/{kind}?phase=laning|mid|late` cuts the spots by the game clock (`Spot.t`): laning 0:00-14:00, mid 14:00-25:00, late 25:00 on; no bucket before 3:00, where no ward is placed outside the base. Each phase is a stored answer (`slice` `phase:<phase>`), stored also with no kept cell. Every map answer carries `phases: [{phase, from_s, to_s, spots, cells_kept}]` and `minutes: [{minute, spots}]` (the team's spots per game minute, for a histogram). The floor: a cell keeps 8+ spots in its phase; a whole-game cell minus its kept phase cells must leave 0 or 8+ spots, else the smallest kept phase cell hides; a phase with spots from one game shows no cell; no per-phase game count is published (the window's games minus it could be one game); a minute with spots from one game is left out, and a phase's `spots` sums the kept minutes. Named areas for zoom stay in the frontend.

### 3.1 Head-to-head (`head_to_head` in `GET /api/teams/{team}/matchup?opponent=`)

`player`, `role`, `champion` cut the rows of `players`; `player`, `role` those of `economy` (its team-level fields stay whole). `game_number` (1-5) and `side` are declared by `players` and `habits`; `objectives` and `economy` declare `side` only (their rows are the team's macro games of 10:00 or longer, so the slice is counted over those rows, the league and latest event stay the window's). Each is a stored slice of the answer (`tests/integration/api/test_filters_every_route.py`: the two sides and the game numbers each add up to the whole answer, the league beside a slice is the same slice of the league, a game number with no games is 404 `no_games_in_window`, both together or a bad value is 422). The `fearless` block of `habits` already splits by game number inside its answer (`team` and `league` hold one `Rate` per game 1-5), so it takes no slice. The other routes (`maps`, `matchup`, `sheet`, `forecast`) do not declare them and answer the same with them; a slice there needs its own stored answer per team and window, so it waits for a coach question. Macro side slices follow the same floor as the others: a one-game side is a `suppressed` marker (404 `below_privacy_floor`), and when the whole minus the kept sides would be one game the smallest kept side goes too (`Exporter._dropped(macro=True)`); window x side cells are checked by the same season-over-events and window-over-sides relations (`export/leak/`). `target_bans` is always over the whole window.

What happened when the team met the opponent in the window (`services/matchup.py`, `head_to_head`): `games` and `series_won` as `Rate`s, `blue` and `red` won records, `first_pick`, and `our_picks` / `their_picks` (top 6, x/n meetings). The bans between the two teams are `our_bans` and `their_bans` of `matchup`, the only place they are served. Null under 2 games. Privacy: a series count of 1 and a side of one game are hidden, and the smaller side too when the rest would be one game; the leak scan (`cell_leaks`) also compares the team's record (`draft_habits` `record.games`) with the sum of its head-to-head `games` over all opponents in the same window (a one-game opponent has no block, so the remainder could be that game; the writer hides the smallest block), and compares every cell between a season and its events.

## 4. How to use it

### 4.1 Commands

All from the repo root with `uv run lol-draft ...` ([cli.py](../backend/src/lol_draft/cli.py); `ingest`, `evaluate` and `export` run in [jobs.py](../backend/src/lol_draft/jobs.py)):

| Command | What it does |
| -- | -- |
| `ingest [--data DIR] [--out FILE] [--workers N]` | Read the GRID data into the build database `.cache/build.duckdb` (defaults: `STL_DATA_DIR` or `../stl-hackathon-2026-grid-starter`). |
| `evaluate [--build FILE] [--markdown FILE]` | Walk-forward evaluation, writes `docs/evaluation.md`: each hit rate with a 95% span from resampling whole series (2000 draws, seed 0, `core/stats.py` `cluster_bootstrap`) and a table of hits per patch with the pooled result. The settings are fixed, not re-chosen per patch; every patch is scored from earlier games only. The span and the patch table are in the markdown only, not in the export. It then appends the repeat tests of the macro claims (`evaluate/repeat.py`, markdown only, not in the export): each team's games in time order, the claim read on the earlier half with the service's own rule (`economy.gd15`, `objectives.line`), checked on the later half against the league's later games (same league, split and side, the team left out), signed so that above 0 means the claim held, with a 95% interval from `cluster_bootstrap` over series and a second column that holds out win share. It also appends the role accuracy check (`evaluate/role_accuracy.py`: the inferred roles against the same player's previous game of the series and the champion's usual role, x/n, no true label). |
| `export [--build FILE] [--out FILE] [--workers N]` | Write the app database (`LOL_DRAFT_APP_DB` or `backend/data/app.duckdb`) and leak-scan it; exit 1 on findings. Each team's answers are built in one of `N` worker processes (default 4; 1 runs in one process), each with its own read-only build connection, and put back in the one-process order, so the database is the same with any `N`. A worker gets the `Plan` (`export/plan.py`: shapes, ids, windows, filters, lineups, champion rows) once, in its initializer. The leak scan splits every table's rows between `N` processes by rowid while this one checks the counters and remainders. |
| `serve [--data FILE] [--host H] [--port P]` | Serve the API over the app database (defaults 127.0.0.1:8100); refuses to start without the file. The repo `demo/` page, if present, is served at `/` unless `VERCEL` is set. |
| `openapi [--out FILE] [--check]` | Write `contract/openapi.json`; `--check` fails if out of date (CI). |

The ingest report includes `check:draft_<status>` counters and `check:fearless_repeats`; see [decisions section 7](decisions.md#7-data-checks-on-every-ingest) for the checks and their real-data results.

Other repo commands: `uv run pytest` (unit and integration), `uv run pytest -m e2e`, `uv run prek run --all-files`. CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) runs prek, `uv run pytest -m "not e2e"` and the contract check, plus frontend checks.

### 4.2 Environment

- `STL_DATA_DIR`: the GRID data repo (ingest only).
- `LOL_DRAFT_APP_DB`: the app database (default `backend/data/app.duckdb`). Paths and settings live in `core/settings.py`.
- `LOL_DRAFT_PASSWORD`: when set, HTTP Basic (any user name) in front of normal page and API requests; CORS preflights are handled separately.
- `LOL_DRAFT_CORS_ORIGINS`: comma-separated browser origins allowed to call the API. Unset: local pages only.
- `LOL_DRAFT_RATE_LIMIT`: requests per minute per client (default 300, kept in the process, so per instance).

### 4.3 Vercel ([backend/vercel.json](../backend/vercel.json))

Project root `backend/`, entrypoint `src.lol_draft.api.vercel:app` in `[tool.vercel]`. Deploy with `vercel deploy` from `backend/` after `lol-draft export`: `backend/data/app.duckdb` is git-ignored, so a Git-connected deploy would ship without it. `backend/.vercelignore` lets only `data/app.duckdb` through from `data/`. See the README and [decisions.md](decisions.md).

### 4.4 The `.http` files ([backend/http/](../backend/http/))

`catalog.http`, `team.http`, `draft.http` and `errors.http`. Variables `host`, `team`, `opponent` and `map` come from the folder's JetBrains HTTP Client environment file.

## Diagrams

- [Architecture](img/2026-12-12-architecture.svg): GRID files to the React app, with the privacy floor and leak scan.
- [Request flow](img/2026-12-12-request-flow.svg): a picked team to an answer, an empty state or an error.
