# Decisions

## 1. DuckDB storage, one data path

Accepted 2026-12-09. Replaces the Parquet and Polars tables and their two read paths.

The first backend read five Parquet tables through Polars over two read paths: two sets of routes to keep equal, and Polars in the deployed bundle.

- Ingest writes the build database `.cache/build.duckdb` (SQLAlchemy Core, tables in `dao/build_schema.py`). It holds licensed detail and never leaves the machine.
- `lol-draft export` reads it through the services, which take every row from the read layer `dao/build_reads.py` (no SQL outside `dao/`, a unit test), and writes the app database `backend/data/app.duckdb`: aggregates only, under the privacy floor (section 2), then the leak scan fails the export on any finding.
- The API reads only the app database (`dao/catalog.py`, `dao/answers.py`, `dao/counters.py`). `serve` runs the app locally and in the Railway image; `serve` refuses to start without the app database.
- One endpoint per feature, values and codes only (no prose from the API). No Polars, pandas or pyarrow.

Options, measured 2026-12-09 (Linux, Python 3.14), installed runtime dependencies of the API:

| Option | Runtime dependencies | Verdict |
| -- | -- | -- |
| Polars over Parquet | 175 MB | rejected: largest wheel, a second query language |
| DuckDB with SQLAlchemy Core | 66 MB for DuckDB, 97 MB in all | chosen |
| Standard library only (`json`, `gzip`) | 0 MB | rejected: every filter and sum hand-written over files |

Bundle, measured 2026-12-13: 120 MB dependencies (uvicorn with its standard extras is a runtime dependency), 3 MB source, 61 MB `app.duckdb` (answers packed per row, section 3), about 184 MB; the Railway image (API and React app, no data), measured with a local `docker build`, is 459 MB, and the server uses 168 MiB of memory after start.

Move the app data to remote storage when it passes 300 MB, or when coaches need a data refresh without a redeploy.

## 2. Privacy floor and leak scan

The GRID licence (`LICENSE.md` in the data repo) counts as Data any derived dataset that "still contains or allows reconstruction" of the original (section 1), forbids re-hosting it with a third party (section 3(a)) and allows results, statistics and charts (section 4(b)). A hosting provider is a third party, so the app database holds only aggregates that cannot be traced to one game.

Rules (values in `core/floor.py`):

1. **Windows, not dates.** Answers use windows: `all`, a season, an event or a patch range (alone, or inside a season or an event). No date filter, no day counts.
1. **Smallest unit.** A group, rate, mean or curve point is kept only over at least 2 games, at every level, so no level minus another reveals one game.
1. **Map cells.** Positions are snapped to a 20 × 20 grid; a cell is kept with at least 8 spots.
1. **Rates.** Every rate is `x/n` with its unit; a rate the floor removed is reported as hidden, not as zero.
1. **No identifiers.** No GRID IDs or UUIDs. Teams are slugs; players are public handles.
1. **No per-game lists.** No game, series, round or time columns, no lists in game order.

The leak scan (`export/leak/`) is the last step of `export` and a unit test. It fails on a forbidden column or JSON key, a date-shaped value, a GRID ID, UUID or long number that is not a season or a known handle, a rate, group or curve point over one game, a hidden rate that still carries counts, a map grid finer than 20 or a cell under 8 spots, and a one-game remainder (`one_game_remainder`: a total minus the parts published under it, a season over its events, a window over its game-number or side slices, a record's games over blue and red, must not be exactly 1; the export hides the parts or drops the smallest slice instead).

## 3. App database shape: answers, manifest, version

Accepted 2026-12-09. Written the same way in the VALORANT app.

- One `answers` table keyed by `ANSWER_KEY = (feature, team, window, opponent, slice)`; `slice` is `game:<n>` or `side:<x>`, `""` where a part does not apply. The filters (per team) and the league-wide reference (empty key) are answers rows too; `AnswerKey` (`dao/answers.py`) is the address; the export builds every key with it, `AnswerDao.read(feature, key)` answers the 404 of a miss (`below_privacy_floor` when a marker is stored, else `no_games_in_window`) and `find` returns None. A `suppressed` table marks keys the floor removed.
- Health comes from the `manifest` table (`version`, `data_cut`, `teams`, `games`), not from an answer row.
- `core/rules.py` holds `EXPORT_VERSION`, bumped when an exported table or answer changes. `Catalog` compares it with the manifest on the first read and raises a `RuntimeError` naming `lol-draft export`; `serve` runs that read before it starts and exits 1.
- Each answer is stored as one zstd frame (`Packed` in `dao/app_schema.py`); the other columns keep DuckDB's default compression, and the rows are written in primary key order. Changed 2026-12-13 from `SET force_compression = 'zstd'` (18.6 MB before, 18.1 MB after, measured 2026-12-09): DuckDB's zstd compresses a vector of rows together, so one lookup decompressed thousands of answers. On the full export the API's uncached answers went from a 14.1 ms median and 130 ms at most to 4.5 ms and 66 ms; the file went from 44 MB to 61 MB.
- Nothing stored for a valid key is a 404 `no_games_in_window` (an absent resource), as in the VALORANT app; 422 stays for contradictory input (`game_number` with `side`) and values over their length limit.
- The app database path is anchored to the settings file (`backend/data/app.duckdb` from any directory and in the image).

## 4. One-game rule and remainders

Accepted 2026-12-09, the stricter of the two earlier rules. Any published `Rate` with n = 1 is hidden (`hidden` true, x = n = 0), whatever its unit: a count over one event can still be one game. The helper is `one_game(n)` in `core/floor.py`; the export walks every answer and the leak scan fails a one-game rate that got through.

A total minus the parts published under it must be 0 or at least 2, else the subtraction gives one game back (a hidden part counts 0). The relations: a team's `all` window over its seasons and a season over its events (`catalog_windows`); a season's answer over the same answer for each of its events; a whole answer over its blue and red side parts; the matchup totals over their parts; the won record of each side and pick order start (`Combo.won`, `Combo.league_won` in draft habits) over the team's record, over the same start in each game-number slice, and, after a win or a loss, under the window's start with game 1. The writer drops the event answer that would leave the remainder and stores a "too few games" marker in its place; a start's won record that would leave one game is hidden in the game-number slices first, then in the whole window (per team and window; the league's per window, as every team's answer repeats it). The leak scan (`export/leak/`) reads the same relations (`export/privacy/relations.py`) from the stored answers.

The same rule holds per cell: a rate's x or n in a season over the same cell in its events, and in a window over its game and side slices (per-player champion cells, matchup cells), counting a hidden or missing part as 0. A cell that would leave exactly one game hides its smallest shown part (an event, side or game-slice cell), so the season or window cell stays; the parent goes only when no part holds any of it (`hide_cell_leaks` in `export/privacy/settle.py`, repeated until nothing leaks); the scan reads it as `cell_leaks` from `export/privacy/cells.py`. Added 2026-12-10 (export version 18).

## 5. What repeats, and what is only history

The macro numbers marked "repeats" come from tests on the whole GRID data (1,697 valid games, 3,394 team-games, three rounds in December 2026): a number must repeat within a tournament (split-half reliability), predict the team's value in its next tournament in the same league (rank correlation above 0.3 over up to 91 team pairs), beat the league mean as a forecast, and still predict after removing the team's win rate. A number that only follows win rate describes strength, not style, and the API tags it so. The notes are served by `GET /api/reference`.

- Repeats beyond strength (style): control-ward share in the enemy half (0.52, 0.54 beyond strength), player CS per minute at 15 by role (0.43), plates lost per game (0.42), plates lost in mid (0.41, 0.46 beyond strength), top lane gold difference at 10:00 and 15:00 (0.36 to 0.38).
- Follows strength (0.1 or less after removing win rate): gold lead at 15:00, dragon and baron share. The gold lead at 20:00 repeats but is weak beyond strength (0.19).
- Repeats, weak beyond strength (0.15 to 0.32): plates before 14:00, game length in wins, first tower time, vision score and wards cleared per minute; teams sit close to the league on the last two.
- Does not repeat: early jungle numbers (first scuttle, invades, first blood, kills by 10:00, first epic monster; split-half reliability 0.17 or lower), first dragon or grubs time, objective answers within 90 s, deaths before 15:00, lane gold for roles other than top.
- Draft: a team's macro numbers do not predict its picks (every correlation with the tempo or early gold of its champions is 0.26 or weaker, 144 team-tournaments). Macro describes the opponent; the draft lists come from picks and bans only.
- Caveats: there is no role field, so roles are inferred from in-game behaviour; plates are counted by lane over the whole game because 2025 and 2026 label turrets differently; control-ward counts differ by tournament, so only the enemy-half share is used.

`lol-draft evaluate` now runs these as code, in the "What repeats: the macro claims" table of [evaluation.md](evaluation.md): the claim read on a team's earlier half of games with the service's own rule, checked on its later half against the league's later games, with a 95% interval over series. It confirms the table above for most numbers. It differs in these places, all on the coarse side of the test (win share in five bands is a noisy stand-in for strength, so "beyond win share" may keep some strength): the `gd15` ahead or behind word (10 teams flagged) and dragon share still repeat after the adjustment (+415 gold, interval +128 to +711; +2.7 points, +0.8 to +4.7), where the hand test found both follow strength; plates lost per game and first turret follow win share rather than repeat beyond it; and the jungle start verdict was dropped: with its own rule (30+ season games, Benjamini-Hochberg at 5%) it fired for 3 of 72 team-seasons, none with later games to check it on, while the ungated jungle share is not shown to repeat; the jungle answer keeps the share beside the league's, with no verdict. First dragon, first grubs and plates taken are not shown to repeat; the API states no verdict for them, only the team's rate beside the league's.

## 6. Default window: the meta window for the draft

Accepted 2026-12-10. The draft follows the patch, so a team's draft answers read its latest patches, not its whole season.

- Test (scratch script, aggregates only): for each 2026 team-game, the team's earlier games under each candidate window predicted its picks and bans (a top-5 list, Fearless-locked champions left out), 874 team-games, 95% series-bootstrap intervals against the season.
- The team's latest patches until 10 games won: picks in the top 5 791/4370 against 710/4370 for the season (+1.9 points [+0.7, +2.9]), bans 1377/4369 against 1236/4369 (+3.2 [+2.1, +4.3]); it also beat the event (picks +1.8 [+0.7, +2.9], bans +1.5 [+0.4, +2.6]). One patch (picks −5.4) and all history (bans −7.4) lost.
- First dragon, blood, tower and herald: no window beat the league average (Brier 0.2501), so the macro answers keep the season default.
- The filters list the meta window first as `patches-<first>-<last>` with its games; `in_window` (`dao/build_reads.py`) reads it as every team's games on those patches. No meta window under 10 games.
- Players, draft habits, fearless, matchup and sheet default to it; matchup and sheet fall back to the season when the opponent has no answer in the team's meta window. Objectives, economy, jungle and maps keep the latest season.
- The meta window can nest in a season, an event or `all`, or hold one, so the one-game rule (section 4) applies both ways: the filters widen the range by a patch while any cut of it (whole, a side, a game of the series, the games against one opponent) and any published cut of another window, one inside the other, differ by one game (a cut equal to a published one adds nothing), and the export drops a meta answer whose games differ from another window's by one; the leak scan checks the same.

## 7. Data checks on every ingest

- Fearless: `check:fearless_repeats` counts a champion picked again later in the same series. In the 2025–26 feeds, this is 0 in 556 multi-game series, so hard Fearless locks hold on every series and the draft tools apply them everywhere.
- Draft source: `draftActions` wins; event order is the fallback. Each game records `draft_check` (`agree`, `differ`, `actions_only`, `events_only`, `none`) and the report counts each status. In the 2025–26 feeds, 1,684 of 1,697 games agree and 13 of 1,697 differ. In every differing game, the events miss actions that `draftActions` holds—most often one step, sometimes the whole draft after the first event—and never the other way, so `draftActions` is the right source.
- Rolled-back games and sessions: the feed parser drops a game whose `series-!started-game` arrives. The real feeds have 1 rollback (series 2877305) and 1 two-session feed (2885343, session 2 never started). Both were already dropped by the `session_valid` ID filter; the parser now agrees on its own. A game ID reused across sessions would still merge; none exists in the data.

## 9. Exact windows: a season or event with a patch range

Accepted 2026-12-11 (export version 23). Coaches pick the season, the tournament and a patch range from-to, not only the fixed windows.

- **Key.** `all`, `2026` and an event slug are as before. A patch range is `patches-<first>-<last>` (every season, as the meta window already was) or `<scope>~patches-<first>-<last>` with the scope a season year or an event slug, e.g. `2026~patches-16.12-16.15`, `lcs-split-1-2026~patches-16.14-16.15`. `~` is URL-safe and never in a slug. A tournament belongs to one season, so season plus tournament is the tournament. The window key limit is 100 characters (an event slug is up to about 50).
- **Collided event slugs.** Two events with one slug get `-2`, `-3` before the trailing season year (`lec-spring-2-2026`), so the relations that read the season from the key's last part still find it (export 27).
- **Which ranges are stored.** First and last patch are patches the team played in that scope. A range is served when it has at least 10 games (`MIN_RANGE_GAMES`, the meta window's size; the floor is 2, but a range under 10 games is too thin to scout), is at most 4 of the team's played patches long (`MAX_SPAN`) and passes the remainder rule below. The cap and the measured export cost are in the table at the end of this section.
- **Same games, one answer.** A range whose league games equal an earlier window's (a season range with the same games as the event, a range that is the whole season) is not stored twice: its `/filters` entry carries the earlier window's key. Seasons and events take their turn before `all`, so a range inside one season keeps the season's key.
- **Remainder rule on ranges.** No two published windows of a team, nor a cut of one (whole, blue or red side, game 1 to 5 of the series, the games against one opponent) and a cut of the other, may differ by exactly one game when one holds the other. Ranges are tried shortest first, latest patches first, seasons and events before `all`; one that would leave one game against what is already published is held back (`one_game_remainder`) and its count is not listed. This is the nested-window rule of section 4 for every pair, the meta window included. `Cuts` in `export/answers.py` holds the published sets and answers "does this set differ from one by one game" with a hash lookup of each set minus one game.
- **Answers are compared with nested windows only.** The export and the scan compare the same answer's counts across windows only where one window sits in the other (`window_nesting`: pairs of served windows of a team, inner and outer, at least one a range; no counts, no games). The older rule compared the meta window with every window of the team and dropped its answers when any count was one off. That hid `draft-habits` and `players` for a 22-game meta window (cloud9-kia, `patches-16.17-16.17`) because an unrelated 2025 event had 21 games. Unrelated windows now never count.
- **A range without draft answers is not served.** After the answer-level drops, a range whose players or draft habits answer is missing is removed (its `catalog_windows` row, answers and nesting rows); the meta window goes the same way, so the draft default falls back to the season instead of landing on 404 `below_privacy_floor`.
- **`/filters` shape, the same as in the VALORANT app.** `windows` lists every valid key as `{value, games, kind}` (`kind`: `all`, `season`, `event`, `meta`, `range`, `season_range`, `event_range`), `seasons`, `events` and `meta` are such entries, `patches` is `[{patch, games}]` oldest first, and `unavailable` is `[{value, games, kind}]` for the ranges between two played patches that are not served (under 10 games, over 3 patches, held back by the remainder rule, or answers withheld). A range whose count would give one game back beside the other listed counts (the same hash check on whole counts) is left out of `unavailable` altogether, so a listed count never lets a subtraction recover one game.
- **What differs from the VALORANT app.** There the team's patches are cut into blocks and a range may only start and end on block edges, so any two windows differ by whole blocks. Here ranges are tried one by one against the exact game sets and cuts (blue and red side, game of the series, opponent), and the held-back ones are left out; the player cells inside a window are handled by the cell settle as before (`hide_cell_leaks`, repeated until nothing changes). Window keys are up to 100 characters (VALORANT: 60), because the longest event slug here is 47 characters and the range suffix is up to 20.
- **A player line over one game** (`economy` `players[i].games`, an int, so no rate to hide) is left out of the answer by the writer (`one_game_line` in `export/privacy/settle.py`). A side slice of a long range can leave a role's main player one game; the first export of ranges failed the leak scan on it.

Cap, measured 2026-12-11 on the real data (1,697 games, 44 teams, shared machine, one export at a time). Before: 364 team windows, 13,906 answers, export 319 s. Candidates without a cap: 8,921 ranges inside a season or event of a team (all patches, 2 or more games); with at least 10 games and at most 3 played patches 1,395, of which about 820 are distinct sets. After, with at most 4 patches: 11 min 07 s (2.1x, over the limit) and the first export failed the leak scan on a one-game player line (fixed, above). After, with at most 3 patches (the cap chosen): 889 windows (catalog_windows), 32,402 answers (2.3x), export 6 min 22 s (1.2x), app database 39.3 MB, 3,025 nesting rows, leak scan clean. Most of the extra answers are matchups and draft habits per opponent, which only exist where two teams share a window. The default meta window of cloud9-kia, `patches-16.17-16.17` with 22 games, now has players and draft habits answers (41 of 41 meta windows have both).

### Last N games (`last-5`, `last-10`, `last-20`)

Accepted 2026-12-12. A coach scouting form asks for "the last 10 games". The keys count games, not days, and take no season, event or patch.

- **Per team.** `last-10` is the team's 10 most recent games (by start, then game number of the series). The services read it as `last-10@<team id>` (`dao/build_reads.py` `last_games`), so the key stays the same for every team in the API and only the export knows the team.
- **League baseline.** The league side of an answer is the other games of the latest season the team's N games fall in, without the team's own games outside the N (so its record is its last N, and the baseline is not its old form). The sheet label is "last 10 games"; the baseline season is the latest season of the team's answer.
- **Team routes only.** Players, draft habits, fearless, objectives, economy, jungle and the maps have last-N answers; matchup does not, and a request with an opponent and a last-N window is 422 `invalid_opponent` (`RequestPolicy.filters`). A team with no more than N games has no such window (it would be `all`).
- **Remainder rule.** The team's last-N game set and its cuts (side, game of the series, opponent) are checked with the same `Cuts` as the ranges against every published window of the team; a set one game off a published one is listed in `unavailable` (games = N) and not stored. Served ones are in `window_nesting`, so the scan compares them with their nested windows only.
- **Filters.** `windows` lists the served ones with kind `last` and `games` = N; `unavailable` lists the held back.

### Other keys for the same games, patch scopes, and which last-N cuts count (2026-12-12, export version 24)

- **Aliases.** A range with the league games of another window is stored once, under the earlier window's key (section 9). The filters now say which other keys name those games: `windows[].also` (and `meta.also`), e.g. `2026~patches-16.17-16.17` and `lcs-split-3-2026~patches-16.17-16.17` for the bare meta window `patches-16.17-16.17`. The export writes them to `window_aliases` (team, alias, window); `RequestPolicy.filters` resolves an alias key to its window (`Catalog.resolve`) before anything else, so every team route answers an alias like its window. A key that is a window of its own is never an alias. An alias of a withheld window is removed with it.
- **Patch scopes.** `patches[]` entries carry `seasons` and `events`: the keys (season, event slug) of the listed seasons and events with games on that patch.
- **Why last-N was mostly unavailable, and what was relaxed.** Measured on the real data (44 teams; teams with more than N games: 43 for 5, 41 for 10, 38 for 20). The check held a last-N window back when any cut of it (whole, red side, game of the series, opponent) was one game off a published window or cut. Held back before: last-5 26, last-10 28, last-20 35 (cuts involved: red side 17, 14 and 19; game of the series 9, 23, 28; opponent 12, 10, 12; whole 7, 7, 5; several at once are counted in each). Last-N has no matchup or opponent answer, so its opponent cuts are never published: they are left out of its own cuts (`_parts(..., opponents=False)`), while every other window's opponent cut is still compared with its other cuts. After: last-5 19 served and 24 held, last-10 16 and 25, last-20 5 and 33; three last-10 windows are then removed because their players or draft habits answer is withheld (the range is removed from `catalog_windows`). What still holds the rest back is the red-side cut (published as the side slice) and the game-of-the-series cut (published as the game slice), so they are not relaxed. Proof on the exported database (scratch script, not a command): for every team the published (window, slice, opponent) sets rebuilt from the build database, none of the 4,895 distinct sets of the 44 teams differs by exactly one game from another set of a different window involving last-N (0 across windows); the one pair involving last-N is the last-5 game-2 slice against the last-5 red slice inside the same window, the same kind of in-window pair that 131 other published sets already have (a side slice against a game slice is not a partition of the window, see section 4). The leak scan of the export is clean.
