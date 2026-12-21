# Backend guide

How to run the backend: the export, the storage path, the number types and the commands. Code paths below are relative to `backend/src/lol_draft/`. The layout, rules and conventions are in [backend/AGENTS.md](../backend/AGENTS.md); the endpoints are in `contract/openapi.json` (generated, never edited).

- No real team-level number from the GRID data appears here (data licence).
- Every feature with its evidence code and held-out number, and the removed ones: [features.md](features.md).
- "Game" means one valid LoL game (`session_valid = True`); "team-game" is one team in one game.

______________________________________________________________________

## 1. Export and the app database

By default, `lol-draft export` builds `backend/data/app.duckdb` from `.cache/build.duckdb`: precomputed answers, counters and catalogs, with no raw game tables. `export/plan.py` holds which keys each feature is written at (`Shape`, `keys()`); `export/writer.py` fills them through the services. The leak scan (`export/leak/`: IDs, UUIDs, forbidden keys, map grids finer than 20) checks the result, and any finding fails the run without replacing the app database. The API reads only the app database. Decision and measurements: [decisions.md](decisions.md).

## 2. DuckDB, one data path

By default, ingest writes the build database `.cache/build.duckdb` and export writes the app database `backend/data/app.duckdb`; the API opens the app database read-only through `dao/catalog.py`, `dao/answers.py` and `dao/counters.py`. Queries use SQLAlchemy Core, with ordering where needed. No Parquet, Polars, pandas or pyarrow.

## 3. Number types ([evidence.py](../backend/src/lol_draft/core/evidence.py))

- **`Share(count=..., total=...)`**: frozen, a share as "12 of 20 games". No range, no unit, no thin mark: the client divides and greys a small `total` (under `THIN` = 8). A measure is a plain value in the unit of its field name beside `games`; a count is an `int`.
- **`shrink_mean(mean, n, prior, k)`** (in `core/stats.py`, with `x_of_n` and `share_of`) = `(mean * n + prior * k) / (n + k)`: `k` games' worth of prior. Used by the macro lines and (as `k / (n + prior)`) by the draft lists, so a thin count ranks below a deep one; the raw `count/total` stays shown.
- **Win estimate** (`services/rating.py`, `/matchup` `win` and `/draft/board` `win`): null when either team has under `READY` = 10 rated games (the 2026 hold-out shows no Brier gain there, +0.004 [-0.021, +0.028] over 46 games, against +0.026 [+0.012, +0.039] over 393 games from 10) or when the evaluation did not find it calibrated. It is served as `blue` and `red`, the chance in percent, with both teams' records.
- Two kinds of content: a record (plain counts, no marker) and a flag (a call whose held-out test passed: `/flags`, with its row in `/accuracy`). Answers carry no `evidence` or `test`; `Evidence` is only what `lol-draft evaluate` and the export use to decide the accuracy result. The sentences descriptions share come from `HISTORY_NOTE`.
- Services return values and codes, not verdict prose. For example, macro lines carry team and league values and a game count; strength, gold and side results carry codes. The client writes the words.

Draft habits list the four side and pick order starts (`starts`, and under `after_loss` and `after_win` the games after losing or winning the previous game; since 2026 the loser holds First Selection). Each start carries how often it happened (`rate`, `league`) and how it turned out: `won` (count = wins, total = their games that started this way) and `league_won` (the same over every team-game in the set). They are records, never advice: no verdict code, because no test showed a team's result on a start repeats.

Per-answer diet (export version 76): every field answers a coach question or is gone. A draft list row (`Option`) is `{champion, role, why[], count, total, flex}`: `count` of `total` is the rate of its first counted reason, and the reasons stay as codes. Measure lines are plain (`gold_at_15`, `vision_per_min`, `league_vision_per_min`, each beside its `games` share); `gd15` also carries `ahead_in`. The shrunk means and the gd15 `trend` stay inside the services (`services/objectives.py` `Mean`, `services/economy.py` `trend_of`) for `lol-draft evaluate` and the `gd15` flag; the answers do not serve them.

`Share` carries its own `count` and `total`; other values use separate counts where available. Not every value has its own sample size: for example, a measure line (`vision_per_min`, `league_vision_per_min`) carries its games as one share and the league has no sample of its own. Showing numbers with their samples is client and review discipline, not a guarantee of every response field.

### 3.-1 Windows and patch ranges

A `window` is `all`, a season year, an event slug, or a patch range: `patches-16.12-16.15` (every season) or `<scope>~patches-16.12-16.15` with the scope a season or an event (`2026~patches-16.12-16.15`). The key is the whole contract: a request for a key the export did not store is 404 `window_not_found`, the same as for any unknown window; the length limit is 100. `GET /api/teams/{team}/filters` returns:

- `seasons`, `events`: `[{value, games}]`, newest first; `value` is what `window` takes (a season year, an event slug);
- `patches`: `[{value, games}]` of the patches the team played, oldest first (`patch` of `/history`, or the ends of a patch range);
- `ranges`: every patch-range `window` the routes answer for the team (bare, season- and event-scoped, with their aliases), read off the stored `windows`: a range not listed is 404 `window_not_found`, so the window panel offers only these;
- `opponents`: `[{value, games}]` for one window (`?window=`, else the default), read off the stored matchup answers so a listed team never gives 422: every team `matchup` and `sheet` answer 200 for, `games` against it (0 when never met);
- `window` and `games` (the window counted, the team's games in it).

The export still stores the full window list per team (`schemas/catalog.py` `Filters`: `windows`, `meta`, `unavailable`, `also`) to know which answers to write and which keys alias each other; the API serves only its patch-range keys (`ranges`). The meta window stays the default of every team route, the aliases stay accepted, a patch range is built from two listed patches and must be in `ranges`. Filters come in two kinds: game filters (`window`, `opponent`, `game_number`, `side`, `patch`, `phase`) narrow the games an answer counts, row filters (`player`, `role`, `champion`) narrow its rows. A filter the route does not declare is 422 `invalid_request` with `field` and `reason` `filter_not_applicable` (`api/deps.py`, `only_applicable`), never ignored.

Which ranges are stored, the cap, and why a range is held back: [decisions.md, section 9](decisions.md#9-exact-windows-a-season-or-event-with-a-patch-range). Every team route reads the same default, the meta window (or the latest season when the team or the opponent lacks it), except the in-game detail routes `/objectives`, `/economy` and `/maps/{kind}` (the jungle start is part of `/objectives`), which default to `all` (`detail_filters` in `api/deps.py`) because recent patches are mostly result-only games. Every team answer carries `window` and `games` (`schemas/window.py`, `Windowed`): the window it counted and the team's games in it (side, game number and opponent do not reduce it), so a page labels itself from the answer. A refused opponent is 422 `invalid_opponent` with `team`, `window` and `reason` (`same_team`, `no_games_in_window`); a 404 `no_games_in_window` from `AnswerDao.read` names the cut sent (`side`, `game_number`, `opponent`, `phase`).

______________________________________________________________________

### 3.0 Map layers

Every map layer carries `frame: {image: "ddragon:map11", grid, origin: "top-left"}`: `cell = row * grid + col`, row 0 is the top of the Data Dragon map image, column 0 the left (blue fountain bottom-left); every cell with a spot is kept. `u` and `v` hold each row's cell centre as 0..1 from the top-left of the image (`u` across, `v` down). `ward_grid` and `early_grid` in the build database flip to the same row order on the next ingest.

`GET /api/teams/{team}/maps/{kind}?phase=laning|mid|late` cuts the spots by the game clock (`Spot.t`): laning 0:00-14:00, mid 14:00-25:00, late 25:00 on; no bucket before 3:00, where no ward is placed outside the base. Each phase is a stored answer (`slice` `phase:<phase>`), stored also with no kept cell. Every map answer carries `phases: [{phase, from_s, to_s, spots, cells_kept}]` and `minutes: [{minute, spots}]` (the team's spots per game minute, for a histogram). A minute with no spots is left out, and a phase's `spots` sums the minutes. Named areas for zoom stay in the frontend. A ward map leaves out the games of 2026-01 to 2026-06 (undercounted placements, `WARD_GAP` in `core/maps.py`): `games` and `league_games` count the others, `no_data_games` the team's games left out, and `no_data` is true when none is left.

### 3.0.1 Counters, traits, plan card

`GET /api/champions/presence?league=&patch=` lists every champion's `picked` and `banned` games in one league and patch (either parameter left out: all of them) with `games` once at the top: plain counts, no team, no rate. The export writes table `champion_presence(league, patch, champion, picked, banned, games)` from `dao/build_reads.champion_presence`, which reads every source (GRID and Open Access, not `LOL_DRAFT_SOURCES`; team answers keep that setting); `Catalog.presence` reads it. An unknown league is 404 `league_not_found`, a league and patch with no games 404 `no_games_in_window`. MCP tool `get_presence`.

`GET /api/teams/{team}/flags` (`services/flags.py`, composed at request time from the stored players, habits, objectives and economy answers of the window, nothing counted anew) lists every call whose test held up, as `{kind, subject, side, count, total, league, value, league_value}`: ban lines (share 0.3 or more over 8+ games, `core/counters.py`), protect (the top 3 picks of the last 30 games, `count` = games an opponent banned them of the team's `total`, `league` the same champion's ban count in games without the team), red after a win, gold at 15:00, vision, wards cleared, and a player's traits in the top or bottom three of his role (`TRAIT_EDGE`). `kind` is the `kind` of its row in `GET /api/accuracy` (`services/accuracy.py`: one row per served call `{kind, ours, guess, better, result}`, the `history_only` list; the rows of `lol-draft evaluate` stay computed, the rows only research made come from `data/accuracy_snapshot.json`, counts only). Calls whose test did not hold are in no flag; they are records in the other answers. `/players` lineup players carry `traits` (13 measures, rank among role players with 8+ games) and, for a new_this_split player, `before` (champions with other teams). `/objectives` adds `late_game` (grouped share of snapshots after 20:00) and control wards as purchases per minute. `/draft/fearless` `plan` is one card per team for the next game (built after game 1, none once the series ends): forecast lists, goals (herald, grubs, dragon in the last 10 games, table `team_goals`), pressure point from game 3, stress rows. Map grids: wards 10, kills and deaths 5 (`core/maps.py`).

### 3.0.2 History, replay, MCP

`GET /api/teams/{team}/history` (`services/history.py`, feature `history`, stored per team and window) lists series newest first: `key` (`date-team-team`), `date`, `event`, `opponent`, `score` (count games won of total played in the series), `won`, `replay`, and `games` (number, date, patch, side, result, first pick, picks top to support, bans in order, the opponent's picks and bans). The route cuts the stored window by `opponent`, `champion` (picked or banned by either team) and `patch` and recounts `record` and `series_record`; the window defaults to `all`. With `opponent`, `record` equals `/matchup` `head_to_head.games` in the same window.

`GET /api/teams/{team}/replay/{series}` (`services/replay.py`) reads the steps `lol-draft evaluate` walked (`Evaluation.replay`, kept in the evaluation cache): per game the team's steps with the list the board showed, what it took, `hit` and a running `Share`. Stored once per team in no window (slice `series:<key>`); the series are the `/history` rows with `replay: true`, there is no index route. `tests/integration/evaluate/test_replay.py` checks the sums against `by_step` and `draft_lists`, and that dropping later games leaves every earlier step unchanged.

`lol-draft mcp [--api URL]` (`mcp/`) is a stdio MCP server (JSON-RPC lines, `initialize`, `tools/list`, `tools/call`) over a running `serve`: one tool per read endpoint (`list_teams`, `get_filters`, `get_history`, `get_replay`, `get_matchup`, `get_sheet`, `get_players`, `get_habits`, `get_flags`, `get_objectives`, `get_economy`, `get_accuracy`, `get_presence`), an API error returns as a tool error with its `{code, params}`. No SDK: the protocol part is one file, so no dependency is added; the VALORANT app copies `mcp/` with its own `tools.py` and address. `LOL_DRAFT_API` sets the address, `LOL_DRAFT_PASSWORD` the Basic password.

**Use it from an IDE agent.** Start the API in one terminal: `uv run lol-draft export` once (writes `backend/data/app.duckdb`), then `uv run lol-draft serve` (port 8100; `--port` changes it). The MCP server starts by itself from the project config: `.mcp.json` for Claude Code and `.junie/mcp/mcp.json` for Junie (Settings, Tools, Junie, MCP Settings lists it), both the server `lol-draft` running `uv run lol-draft mcp` from the repository root. They point it at the API with `LOL_DRAFT_API` (default `http://127.0.0.1:8100`; or `lol-draft mcp --api URL`) and, for a password-gated API, `LOL_DRAFT_PASSWORD`. Team tools take `team` and their endpoint filters (`window`, `opponent`, `side`, ...); `get_presence` takes optional `league` and `patch`; `get_filters` lists the teams, windows and champions that have answers. An unreachable API, a non-JSON answer (status and a short text) and an API error (`{code, params}`) return as a tool error.

### 3.1 Head-to-head (`head_to_head` in `GET /api/teams/{team}/matchup?opponent=`)

`player`, `role`, `champion` cut the rows of `players`; `player`, `role` those of `economy` (its team-level fields stay whole). `game_number` (1-5) and `side` are declared by `players` and `habits`; `objectives` and `economy` declare `side` only (their rows are the team's macro games of 10:00 or longer, so the slice is counted over those rows, the league and latest event stay the window's). Each is a stored slice of the answer (`tests/integration/api/test_filters_every_route.py`: the two sides and the game numbers each add up to the whole answer, the league beside a slice is the same slice of the league, a game number with no games is 404 `no_games_in_window`, both together or a bad value is 422). The `fearless` block of `habits` already splits by game number inside its answer (`team` and `league` hold one `Share` per game 1-5), so it takes no slice. The other routes (`maps`, `matchup`, `sheet`, `forecast`) do not declare them and answer the same with them; a slice there needs its own stored answer per team and window, so it waits for a coach question. A side or game slice with no games is 404 `no_games_in_window`.

What happened when the team met the opponent in the window (`services/matchup.py`, `head_to_head`): `games` and `series_won` as `Share`s, `blue` and `red` won records, `first_pick`, and `our_picks` / `their_picks` (top 6, count/total meetings). The bans between the two teams are `our_bans` and `their_bans` of `matchup`, the only place they are served. Null only when the teams never met.

## 4. How to use it

### 4.1 Commands

All from the repo root with `uv run lol-draft ...` ([cli.py](../backend/src/lol_draft/cli.py); `ingest`, `evaluate` and `export` run in [jobs.py](../backend/src/lol_draft/jobs.py)):

| Command | What it does |
| -- | -- |
| `ingest [--data DIR] [--out FILE] [--workers N] [--open-access DIR]` | Read the GRID data into the build database `.cache/build.duckdb`, then add the Open Access states of `--open-access` as a second source when that folder exists (4.3.2); the feeds are read in `N` processes, largest first (default 6; 12 is fastest), and each feed's rows are cached beside the database (defaults: `STL_DATA_DIR` or `../stl-hackathon-2026-grid-starter`). |
| `evaluate [--build FILE] [--markdown FILE] [--workers N]` | Walk-forward evaluation, writes `docs/evaluation.md`: each hit rate with a 95% span from resampling whole series (2000 draws, seed 0, `core/stats.py` `cluster_bootstrap`) and a table of hits per patch with the pooled result. The settings are fixed, not re-chosen per patch; every patch is scored from earlier games only. The span and the patch table are in the markdown only, not in the export. It then appends the repeat tests of the macro claims (`evaluate/repeat.py`, markdown only, not in the export): each team's games in time order, the claim read on the earlier half with the service's own rule (`economy.gd15`, `objectives.line`), checked on the later half against the league's later games (same league, split and side, the team left out), signed so that above 0 means the claim held, with a 95% interval from `cluster_bootstrap` over series and a second column that holds out win share. It also appends the role accuracy check (`evaluate/role_accuracy.py`: the inferred roles against the same player's previous game of the series and the champion's usual role, x/n, no true label). |
| `export [--build FILE] [--out FILE] [--workers N]` | Write the app database (`LOL_DRAFT_APP_DB` or `backend/data/app.duckdb`) and leak-scan it; exit 1 on findings. The answers are built in `N` worker processes (default 6; 1 runs in one process), each with its own read-only build connection. A task is one window for a group of teams (the biggest windows are split by team, heaviest first): the worker reads the window once, keeps it for the group and drops it after, so memory stays flat as `N` grows. The pieces are put back in the one-process order, so the database is the same with any `N`. A worker gets the `Plan` (`export/plan.py`: shapes, ids, windows, filters, lineups, champion rows) once, in its initializer. The leak scan splits every table's rows between `N` processes by rowid while this one checks the column names and the payloads. |
| `serve [--data FILE] [--host H] [--port P]` | Serve the API over the app database (defaults 127.0.0.1:8100); refuses to start without the file. The built frontend in `frontend/dist/`, if present, is served at `/`. |
| `openapi [--out FILE] [--check]` | Write `contract/openapi.json`; `--check` fails if out of date (CI). |

The ingest report includes `check:draft_<status>` counters and `check:fearless_repeats`; see [decisions section 7](decisions.md#7-data-checks-on-every-ingest) for the checks and their real-data results.

Other repo commands: `uv run pytest` (unit and integration), `uv run pytest -m e2e`, `uv run prek run --all-files`. CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) runs prek, `uv run pytest -m "not e2e"` and the contract check, plus frontend checks.

### 4.2 Environment

- `STL_DATA_DIR`: the GRID data repo (ingest only).
- `LOL_DRAFT_APP_DB`: the app database (default `backend/data/app.duckdb`). Paths and settings live in `core/settings.py`.
- `LOL_DRAFT_LOGOS`: the team logo folder (default `logos/` beside the app database), served at `/logos` when it exists. `/api/teams` is `slug, name, games, country, region` (where it is from: North America, Europe, Korea…), `colour` (from `data/teams.json`) and `logo` (`<slug>.<ext>` in that folder); `GET /api/players` serves `data/players.json`: each player's `country` and `region`, the same shape as a team's. Both JSON files are Liquipedia and Leaguepedia snapshots under CC BY-SA 3.0 (`dao/profiles.py`); Russia and Belarus are left out.

Team names: ingest (`ingest/teams.py`) gives each team its Liquipedia name from the `names` map in `data/teams.json` (GRID name to Liquipedia name; a GRID name not in the map stays). GRID IDs whose latest names end up the same are one team, kept under one ID, so a team GRID split over two IDs counts as one; slugs follow the new names.

- `LOL_DRAFT_PASSWORD`: when set, HTTP Basic (any user name) in front of normal page and API requests but `/api/health` (the host's health check); CORS preflights are handled separately.
- `LOL_DRAFT_CORS_ORIGINS`: comma-separated browser origins allowed to call the API. Unset: local pages only.
- `LOL_DRAFT_RATE_LIMIT`: requests per minute per client (default 1200, kept in the process, so per instance).
- `LOL_DRAFT_KEY`: your own GRID Open Access key, for `lol-draft open-access sync` (4.3.1). `GRID_OA_DIR`: the folder Open Access data goes to (default `../grid-open-access`; this app uses its `lol` folder).
- `LOL_DRAFT_SOURCES`: the build-database sources `evaluate` and `export` read, comma-separated (default `grid`). `ingest` adds the states in the `lol` folder of `GRID_OA_DIR` (default `../grid-open-access`) when it exists, else logs a line and skips.
- `LOL_DRAFT_SINCE` (default `2025-01-01`, empty for no limit): games before it are not read by `evaluate` and `export` (`Sources.of` in `dao/build_reads.py` adds it to every read; tables without a start time are read through their game). `LOL_DRAFT_PAGE_LEAGUES` (comma-separated `games.league` names; default the big regions' leagues and the internationals, empty for every team): only teams that played a game of these leagues in the games read, and every team that played Cloud9, get team pages (`page_teams`, applied once in `team_names_by_activity`); league figures, meta tables and the evaluation keep every game. `LOL_DRAFT_QUICK=1` presets both (this year, Cloud9's league and the internationals). The evaluation cache file does not carry the scope: delete it when `since` changes.
- `LOL_DRAFT_CLIENT_IP_HEADER`: the header that names the client behind a proxy (`x-real-ip` in the image, for Railway). Unset: the socket peer, forwarded headers ignored.

### 4.3 Railway ([Dockerfile](../Dockerfile), [.railway/railway.ts](../.railway/railway.ts))

One image from the root `Dockerfile`: the React app and the API on one origin, health check `/api/health`. Deploys are manual: no workflow deploys or calls Railway. The app database, git-ignored and built only where the GRID data is, goes to the service's volume with the manual script `deploy/railway-data.sh <service>` after `lol-draft export`. See the README and [decisions.md](decisions.md).

### 4.3.1 GRID Open Access: download (`lol-draft open-access`, `openaccess/`)

A second, optional GRID source: Riot Games Open Access (Central Data and Series State, no event stream). Each app downloads its own game only: this one League of Legends, into `GRID_OA_DIR/lol`.

- **Key:** each developer registers at `riot.grid.gg/register` (one account per person) and sets `LOL_DRAFT_KEY` in their own shell. It is read in `core/settings.py` only, never from a file; the key never goes into git, a log, a prompt or Railway.
- **Download:** `uv run lol-draft open-access sync [--since 2025-01-01] [--limit N] [--dir DIR]` writes `GRID_OA_DIR/lol` (default `../grid-open-access/lol`), or `DIR`: `catalog.json.zst` (every series Central Data lists), `state/<series>.json.zst` (each series' full state: every field the schema offers for League of Legends, its own and GRID's default types, that the key may read; all titles' types exceed GRID's 15,000-token query limit), `schema/` (both schemas, and the fields the key may read, found once per schema version: Open Access refuses a whole query for one closed field) and `sync.json`. It keeps under GRID's limits (Central Data 15 and Series State 150 requests a minute); a rate-limit answer waits 65 s and retries, as do 429 and 5xx answers.
- **Closed fields:** some fields are closed only on some tournaments' series, and GRID refuses a whole page for one of them. The tool halves the page until that series is alone, finds the fields closed on it, drops them for every series (saved beside the schema) and goes on; a series still refused keeps its id and time with `closed: true`. The catalog is saved every 20 pages; a first run that stopped resumes from its first closed series, else its latest one.
- **Data model versions:** each series state has a data model version, and fields come and go between versions (`headshots` until 1.9, ability `charges` from 3.21). The state fields are found per version (`schema/state-v<version>.*.selection`); a series whose version rejects the current fields is fetched with its own version's fields. A version's field checks go round 30 series of that version: GRID allows 6 requests a minute on one series.
- **Updates:** run `sync` again. It lists the series Central Data changed since the last run (`updatedAt`), and fetches a series that has no state yet, or one that was unfinished and scheduled in the last 30 days. `uv run lol-draft open-access status` prints the counts and the last run.
- **Railway:** the key and the downloads stay on the developer's machine. As with the starter data, the app database is built locally and copied to the volume (4.3).
- **Terms:** no raw or bulk form leaves the machine (5.2): no commit, export, download route or file in the app. AI tools may process the data only under a business or enterprise plan with no training rights (8.2). No model is fitted or evaluated on it without GRID's written approval (8.3). When the app shows it: "Official Riot Esports Data powered by GRID" with GRID's logo and "Draftbook and any product on it are not endorsed or sponsored by Riot Games or GRID." Delete the folder when access ends.

### 4.3.2 GRID Open Access: ingest and the source switch

`lol-draft ingest` adds the Open Access states of 4.3.1 as a second source of the build database; the app reads the starter data only unless told otherwise.

- **Folder:** `Settings.open_access_dir` (`GRID_OA_DIR/lol`, default `../grid-open-access/lol`), or `ingest --open-access DIR`. A missing folder logs `open access folder not found (<dir>): second source skipped` and the ingest goes on with the starter data.
- **Rows:** `ingest/open_access.py` reads each finished, valid series state, one at a time, into `games`, `draft`, `players`, `teams` and `names` (sides, result, first pick, event and stage from the catalog, patch, length, draft actions, champions, final net worth), every row tagged `source = 'open_access'` (the starter's are `grid`). A state has no timeline, so the minute stats, objectives, wards and spots of those rows stay null. Roles are estimated per team (`RolePrior`: the best of the 120 seatings by the champion's and the player's role history in the starter data, a player's own history counting twice; a second pass learns from the states); a team of fewer than five players has no roles.
- **Series already in the starter data** are not added: the log says `open access: N series already in grid skipped`, and their states are compared with the starter rows instead (the report's `open_access:overlap_*` counts: for the games both sources hold, how many agree on sides, winner, first pick, event, stage, patch, length (to the second), each draft step and each player's champion).
- **Source switch:** `LOL_DRAFT_SOURCES` (comma-separated, default `grid`; `Settings.sources`, read in `core/settings.py`) names the sources `evaluate` and `export` read. `dao/build_reads.py` filters every read on `Sources.chosen`; `jobs.py` applies the setting and hands it to the worker processes. With the default, the export and the evaluation give the same output with or without Open Access rows in the file (tested: `tests/integration/dao/test_build_reads_sources.py` and \`tests/integration/ingest/test_open_access.py\`\`). The ID leak scan still knows every ID of every source.
- **Report:** `ingest_report` and `ingest_report.json` carry `open_access:series_added`, `open_access:series_in_starter_data`, the rows added per table and the overlap counts.

### 4.3.3 New build tables

The build database also keeps these tables from the feeds, read by nothing yet. They stay in `.cache/build.duckdb`: the licence (3(a)) does not allow them in the repo, the app database or an export. Positions are in the acting team's map view (own base at 0, 0, enemy base at 1, 1, as the spots of `teams`), minutes are the game clock, `t` is seconds.

| Table | Rows | Holds |
| -- | -- | -- |
| `player_checkpoints` | one per player who played (a listed substitute without a champion has none) at each of 5, 10, 15, 20, 25 and 30 minutes the game reached (a 17 minute game has 5, 10, 15) | `net_worth`, `xp`, `cs` (minions and neutral monsters) at that minute; null where no sample lies near it (net worth: within 60 s before; xp and cs: between two samples at most 6 minutes apart) |
| `team_checkpoints` | the same minutes per team | the players' totals and `gold_lead` (own minus enemy net worth), null when a player's value is |
| `kills` | one per champion kill | `t`, `killer`, `victim`, their teams, `assists` (players), killer and victim positions when the feed has them |
| `level_ups` | one per player and level | the level reached and `t`; a reversed event is not read and a level is taken once. Levels 19 and 20 occur only on the 2026 patches (331 of 4,440 player-games on 16.x, none of 12,530 on 15.x), so they are in the feeds, not duplicates |
| `objective_takes` | one per monster kill, turret and plate | `kind` (`dragon`, `grubs`, `herald`, `baron`, `atakhan`, `scuttle`, `tower`, `plate`), `variant` (dragon type, scuttle river side, turret tier 1 outer to 3 inhibitor), `team`, `player` (null when only the team event was seen), `lane` for towers and plates. Every grub kill is a row; a turret is one row however many events named it. |
| `control_wards` | one per purchase and per placement | `kind` (`bought`, `placed`), `t`, `team`, `player`, the placement's position (the existing `player-lost-item` rule) |

Changing the feed readers (`game.py`, `timeline.py`, `rows.py` and the others in `READERS`) makes the next `ingest` read every feed again.

### 4.4 The `.http` files ([backend/http/](../backend/http/))

`catalog.http`, `team.http`, `draft.http` and `errors.http`. Variables `host`, `team`, `opponent` and `map` come from the folder's JetBrains HTTP Client environment file.

## Diagrams

- [Architecture](img/2026-12-12-architecture.svg): GRID files to the React app, with the leak scan.
- [Request flow](img/2026-12-12-request-flow.svg): a picked team to an answer, an empty state or an error.
- [Frontend before](img/2026-12-18-frontend-before.svg) and [after](img/2026-12-18-frontend-after.svg): the LoL frontend at `c4bc668` and after the port. The same folder holds the [URL model](img/2026-12-18-url-model.svg), [color layers](img/2026-12-18-color-layers.svg), [refactor plan](img/2026-12-18-refactor-plan.svg) and [request flow after](img/2026-12-18-request-flow-after.svg).
