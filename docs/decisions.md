# Decisions

## 1. DuckDB storage, one data path

Accepted 2026-12-09. Replaces the Parquet and Polars tables and their two read paths.

The first backend read five Parquet tables through Polars over two read paths: two sets of routes to keep equal, and Polars in the Vercel bundle.

- Ingest writes the build database `.cache/build.duckdb` (SQLAlchemy Core, tables in `dao/build_schema.py`). It holds licensed detail and never leaves the machine.
- `lol-draft export` reads it through the services and writes the app database `backend/data/app.duckdb`: aggregates only, under the privacy floor (section 2), then the leak scan fails the export on any finding.
- The API reads only the app database (`dao/catalog.py`, `dao/answers.py`, `dao/counters.py`). `serve` and Vercel run the same app; `serve` refuses to start without the app database.
- One endpoint per feature, values and codes only (no prose from the API). No Polars, pandas or pyarrow.

Options, measured 2026-12-09 (Linux, Python 3.14), installed runtime dependencies of the API:

| Option | Runtime dependencies | Verdict |
| -- | -- | -- |
| Polars over Parquet | 175 MB | rejected: largest wheel, a second query language |
| DuckDB with SQLAlchemy Core | 66 MB for DuckDB, 97 MB in all | chosen |
| Standard library only (`json`, `gzip`) | 0 MB | rejected: every filter and sum hand-written over files |

Bundle: 97 MB dependencies, 3 MB source, 17.3 MiB `app.duckdb` (zstd, section 3), about 117 MB. Vercel's Python function limit is 500 MB (checked 2026-12-09, https://vercel.com/docs/functions/limitations).

Move the app data to remote storage when it passes 300 MB, or when coaches need a data refresh without a redeploy.

## 2. Privacy floor and leak scan

The GRID licence (`LICENSE.md` in the data repo) counts as Data any derived dataset that "still contains or allows reconstruction" of the original (section 1), forbids re-hosting it with a third party (section 3(a)) and allows results, statistics and charts (section 4(b)). A Vercel server is a third party, so the app database holds only aggregates that cannot be traced to one game.

Rules (values in `core/floor.py`):

1. **Windows, not dates.** Answers use windows: `all`, a season or an event. No date filter, no day counts.
1. **Smallest unit.** A group, rate, mean or curve point is kept only over at least 2 games, at every level, so no level minus another reveals one game.
1. **Map cells.** Positions are snapped to a 20 × 20 grid; a cell is kept with at least 8 spots.
1. **Rates.** Every rate is `x/n` with its unit; a rate the floor removed is reported as hidden, not as zero.
1. **No identifiers.** No GRID IDs or UUIDs. Teams are slugs; players are public handles.
1. **No per-game lists.** No game, series, round or time columns, no lists in game order.

The leak scan (`export/check.py`) is the last step of `export` and a unit test. It fails on a forbidden column or JSON key, a date-shaped value, a GRID ID, UUID or long number that is not a season or a known handle, a rate, group or curve point over one game, a hidden rate that still carries counts, a map grid finer than 20 or a cell under 8 spots, and a one-game remainder (`one_game_remainder`: a total minus the parts published under it, a season over its events, a window over its game-number or side slices, a record's games over blue and red, must not be exactly 1; the export hides the parts or drops the smallest slice instead).

## 3. App database shape: answers, manifest, version

Accepted 2026-12-09. Written the same way in the VALORANT app.

- One `answers` table keyed by `ANSWER_KEY = (feature, team, window, opponent, slice)`; `slice` is `game:<n>` or `side:<x>`, `""` where a part does not apply. The filters (per team) and the league-wide reference (empty key) are answers rows too; `AnswerDao.get(feature, **key)` refuses a key part it does not know. A `suppressed` table marks keys the floor removed.
- Health comes from the `manifest` table (`version`, `data_cut`, `teams`, `games`), not from an answer row.
- `core/rules.py` holds `EXPORT_VERSION`, bumped when an exported table or answer changes. `Catalog` compares it with the manifest on the first read and raises a `RuntimeError` naming `lol-draft export`; `serve` runs that read before it starts and exits 1.
- The app database is written with zstd compression (`SET force_compression = 'zstd'`): 18.6 MB before, 18.1 MB after, measured 2026-12-09.
- Nothing stored for a valid key is a 404 `no_games_in_window` (an absent resource), as in the VALORANT app; 422 stays for contradictory input (`game_number` with `side`) and values over their length limit.
- The app database path is anchored to the settings file (`backend/data/app.duckdb` from any directory, the same file on Vercel, where `backend/` is the project root).

## 4. One-game rule

Accepted 2026-12-09, the stricter of the two earlier rules. Any published `Rate` with n = 1 is hidden (`hidden` true, x = n = 0), whatever its unit: a count over one event can still be one game. The helper is `one_game(n)` in `core/floor.py`; the export walks every answer and the leak scan fails a one-game rate that got through.
