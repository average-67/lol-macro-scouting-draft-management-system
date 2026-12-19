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

Hosting is Railway: a Docker image without data, `app.duckdb` on a Railway volume at `/data`. The size limit is the volume and the RAM of the service, not a bundle limit. Move the data to remote storage only when it outgrows the volume, or when coaches need a data refresh without a redeploy.

## 2. Privacy floor and leak scan

The GRID licence (`LICENSE.md` in the data repo) allows use for the Project only (section 2), forbids redistributing the Data or a derivative that "still contains or allows reconstruction" of it (sections 1 and 3(a)), and allows showing results, statistics and charts to judges and in demos (section 4(b)). The organizers confirmed (forum, 2026-12-11) that aggregate stats, draft records of featured series, single-match counts, replays and match history may be shown in a demo, as long as the GRID files are not committed and the original event data is not republished. So the line is: never commit or upload the GRID files, never republish the raw event data, no GRID IDs. Results, statistics, drafts, single-game counts, replays and match history may be served.

Two things were dropped on 2026-12-14 (export version 28) because they were stricter than the licence: the one-game rule (nothing over one game is hidden any more) and the remainder relations (no total, window or cell is held back or hidden so that a subtraction cannot give one game), plus the 8-spot minimum on map cells and the held-back last-N windows. Section 4 says what that removed and what it measured. Licence 4(b) and the organizers' answers allow single-match counts and match history, so one game is data we may serve.

What stays:

1. **Windows, not dates.** Answers use windows: `all`, a season, an event or a patch range (alone, or inside a season or an event). No date filter, no day counts.
1. **Thin marks.** Every rate is `x/n` with its unit; `thin` is true when n < 8, so a coach sees a small sample as small. One constant (`THIN = 8`) serves every thin mark: the player pool's own cut at 10 games was dropped because a held-out test found no break in the pool curve at 10 (10 was a convention). A count over one game is shown, thin.
1. **Statistical floors.** A range needs 10 games (`MIN_RANGE_GAMES`) and spans at most 3 played patches (`MAX_SPAN`; a cost cap on export time, not a statistical or privacy rule, to be revisited after a size check: the limit is the app database size, not an export time budget); the meta window is the latest 10 games' patches. A counter needs 2 games (`MIN_COUNT`) and a mean over 2 samples (`MIN_MEAN`): a counter or a mean over one game is not a pattern. These are about sample size, not privacy.
1. **Map grid.** Positions are snapped to a 20 x 20 grid and sit at cell centres; the scan fails a finer grid.
1. **No identifiers.** No GRID IDs or UUIDs, no game, series, player or team ID columns. Teams are slugs; players are public handles.

The leak scan (`export/leak/`) is the last step of `export` and a unit test. It fails on a forbidden column or JSON key (`game_id`, `series_id`, `player_id`, `team_id`), a GRID ID, UUID or long number that is not a season or a known handle, and a map grid finer than 20.

## 3. App database shape: answers, manifest, version

Accepted 2026-12-09. Written the same way in the VALORANT app.

- One `answers` table keyed by `ANSWER_KEY = (feature, team, window, opponent, slice)`; `slice` is `game:<n>` or `side:<x>`, `""` where a part does not apply. The filters (per team) and the league-wide reference (empty key) are answers rows too; `AnswerKey` (`dao/answers.py`) is the address; the export builds every key with it, `AnswerDao.read(feature, key)` answers the 404 of a miss (`no_games_in_window`) and `find` returns None.
- Health comes from the `manifest` table (`version`, `data_cut`, `teams`, `games`), not from an answer row.
- `core/rules.py` holds `EXPORT_VERSION`, bumped when an exported table or answer changes. `Catalog` compares it with the manifest on the first read and raises a `RuntimeError` naming `lol-draft export`; `serve` runs that read before it starts and exits 1.
- Each answer is stored as one zstd frame (`Packed` in `dao/app_schema.py`); the other columns keep DuckDB's default compression, and the rows are written in primary key order. Changed 2026-12-13 from `SET force_compression = 'zstd'` (18.6 MB before, 18.1 MB after, measured 2026-12-09): DuckDB's zstd compresses a vector of rows together, so one lookup decompressed thousands of answers. On the full export the API's uncached answers went from a 14.1 ms median and 130 ms at most to 4.5 ms and 66 ms; the file went from 44 MB to 61 MB.
- Nothing stored for a valid key is a 404 `no_games_in_window` (an absent resource), as in the VALORANT app; 422 stays for contradictory input (`game_number` with `side`) and values over their length limit.
- The app database path is anchored to the settings file (`backend/data/app.duckdb` from any directory and in the image).

## 4. One-game rule and remainders (dropped 2026-12-14, export version 28)

Accepted 2026-12-09, dropped 2026-12-14. (Export version 28.) Any `Rate` with n = 1 was hidden (`hidden` true, x = n = 0), and a total minus the parts published under it had to be 0 or at least 2 (seasons over events, windows over side and game slices, a record over blue and red, cells, ranges against every other published window and cut). The writer settled it in passes (`export/privacy/`), the scan re-checked it (`export/leak/remainders.py`).

Why it went: the GRID licence (section 4(b)) allows results, statistics, single-match counts and match history in a demo, and the organizers confirmed it (forum, 2026-12-11). The rule protected nothing the licence protects; the line is GRID files, raw events and GRID IDs. It also cost coaches data: hidden rates showed as nothing, ranges and last-N windows were held back, cells and one-game players were dropped.

What was removed: `Rate.hidden` and its checks, the `one_game`, `keep_group`, `keep_cell` and `without_remainder` helpers, `export/privacy/` (relations, cells, settle), `export/leak/remainders.py`, `Cuts`, the `suppressed` and `window_nesting` tables, `ErrorCode.below_privacy_floor`, the map cell minimum of 8 spots, held-back last-N windows (every team serves last-5, last-10 and last-20 where it has more than N games), `MIN_PATCH_GAMES` in `evaluate` (a one-game patch is scored like any other), and the leak scan's date and per-game-list checks. Filter values over one game are listed. The thin mark (n < 8) is the sample-size signal.

What stayed and why: `MIN_RANGE_GAMES` 10 and `MAX_SPAN` 3 (a range under 10 games is too thin to scout; the span cap bounds export cost only), the meta window of 10 games, the counters floor of 2 games and the mean floor of 2 samples (statistical), the 20 grid, and the ID checks. Ranges still held back are only those under the game floor or over the span cap.

## 5. What repeats, and what is only history

The macro numbers marked "repeats" come from tests on the whole GRID data (1,697 valid games, 3,394 team-games, three rounds in December 2026): a number must repeat within a tournament (split-half reliability), predict the team's value in its next tournament in the same league (rank correlation above 0.3 over up to 91 team pairs), beat the league mean as a forecast, and still predict after removing the team's win rate. A number that only follows win rate describes strength, not style, and the API tags it so. The notes are served by `GET /api/reference`.

- Repeats beyond strength (style): control-ward share in the enemy half (0.52, 0.54 beyond strength), player CS per minute at 15 by role (0.43), plates lost per game (0.42), plates lost in mid (0.41, 0.46 beyond strength), top lane gold difference at 10:00 and 15:00 (0.36 to 0.38).
- Follows strength (0.1 or less after removing win rate): gold lead at 15:00, dragon and baron share. The gold lead at 20:00 repeats but is weak beyond strength (0.19).
- Repeats, weak beyond strength (0.15 to 0.32; hand test, research only: `evaluate` serves outer plates before 14:00 as history, interval +0.00 to +0.12 plain, -0.01 to +0.14 beyond win share): plates before 14:00, game length in wins, first tower time, vision score and wards cleared per minute; teams sit close to the league on the last two.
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
- Players, draft habits, fearless, matchup and sheet default to it; matchup and sheet fall back to the season when the opponent has no answer in the team's meta window. Objectives, economy, jungle and maps keep the latest season in the test above; the code (`team_filters` in `api/deps.py`) now gives every team route the meta window, and the latest season only when the team or the opponent has none.
- The meta window can nest in a season, an event or `all`, or hold one, and no remainder check applies any more (section 4).

## 7. Data checks on every ingest

- Fearless: `check:fearless_repeats` counts a champion picked again later in the same series. In the 2025–26 feeds, this is 0 in 556 multi-game series, so hard Fearless locks hold on every series and the draft tools apply them everywhere.
- Draft source: `draftActions` wins; event order is the fallback. Each game records `draft_check` (`agree`, `differ`, `actions_only`, `events_only`, `none`) and the report counts each status. In the 2025–26 feeds, 1,684 of 1,697 games agree and 13 of 1,697 differ. In every differing game, the events miss actions that `draftActions` holds—most often one step, sometimes the whole draft after the first event—and never the other way, so `draftActions` is the right source.
- Rolled-back games and sessions: the feed parser drops a game whose `series-!started-game` arrives. The real feeds have 1 rollback (series 2877305) and 1 two-session feed (2885343, session 2 never started). Both were already dropped by the `session_valid` ID filter; the parser now agrees on its own. A game ID reused across sessions would still merge; none exists in the data.

The build database keeps the per-team arrays `ward_grid` and `early_grid`: they are written at ingest and no reader uses them (`dao/build_reads.py` skips them; the maps read the spot arrays).

## 9. Exact windows: a season or event with a patch range

Accepted 2026-12-11 (export version 23). Coaches pick the season, the tournament and a patch range from-to, not only the fixed windows.

- **Key.** `all`, `2026` and an event slug are as before. A patch range is `patches-<first>-<last>` (every season, as the meta window already was) or `<scope>~patches-<first>-<last>` with the scope a season year or an event slug, e.g. `2026~patches-16.12-16.15`, `lcs-split-1-2026~patches-16.14-16.15`. `~` is URL-safe and never in a slug. A tournament belongs to one season, so season plus tournament is the tournament. The window key limit is 100 characters (an event slug is up to about 50).
- **Collided event slugs.** Two events with one slug get `-2`, `-3` before the trailing season year (`lec-spring-2-2026`), so the relations that read the season from the key's last part still find it (export 27).
- **Which ranges are stored.** First and last patch are patches the team played in that scope. A range is served when it has at least 10 games (`MIN_RANGE_GAMES`, the meta window's size; a range under 10 games is too thin to scout) and is at most 3 of the team's played patches long (`MAX_SPAN`). The cap and the measured export cost are in the table at the end of this section.
- **Same games, one answer.** A range whose league games equal an earlier window's (a season range with the same games as the event, a range that is the whole season) is not stored twice: its `/filters` entry carries the earlier window's key. Seasons and events take their turn before `all`, so a range inside one season keeps the season's key.
- (Dropped in export version 28: Remainder rule on ranges.; see section 4.)
- (Dropped in export version 28: Answers are compared with nested windows only.; see section 4.)
- (Dropped in export version 28: A range without draft answers is not served.; see section 4.)
- **`/filters` shape, the same as in the VALORANT app.** `windows` lists every valid key as `{value, games, kind}` (`kind`: `all`, `season`, `event`, `meta`, `range`, `season_range`, `event_range`), `seasons`, `events` and `meta` are such entries, `patches` is `[{patch, games}]` oldest first, and `unavailable` is `[{value, games, kind}]` for the ranges between two played patches that are not served (under 10 games, over the span cap, or answers withheld).
- **What differs from the VALORANT app.** There the team's patches are cut into blocks and a range may only start and end on block edges, so any two windows differ by whole blocks. Here ranges are tried one by one against the exact game sets and cuts (blue and red side, game of the series, opponent). Window keys are up to 100 characters (VALORANT: 60), because the longest event slug here is 47 characters and the range suffix is up to 20.
- (Dropped in export version 28: A player line over one game; see section 4.)

Cap, measured 2026-12-11 on the real data (1,697 games, 44 teams, shared machine, one export at a time). Before: 364 team windows, 13,906 answers, export 319 s. Candidates without a cap: 8,921 ranges inside a season or event of a team (all patches, 2 or more games); with at least 10 games and at most 3 played patches 1,395, of which about 820 are distinct sets. After, with at most 4 patches: 11 min 07 s (2.1x; there is no time budget now, the limit is the app database size) and the first export failed the leak scan on a one-game player line (fixed, above). After, with at most 3 patches (the cap chosen): 889 windows (catalog_windows), 32,402 answers (2.3x), export 6 min 22 s (1.2x), app database 39.3 MB, 3,025 nesting rows, leak scan clean. Most of the extra answers are matchups and draft habits per opponent, which only exist where two teams share a window. The default meta window of cloud9-kia, `patches-16.17-16.17` with 22 games, now has players and draft habits answers (41 of 41 meta windows have both).

### Last N games (`last-5`, `last-10`, `last-20`)

Accepted 2026-12-12. A coach scouting form asks for "the last 10 games". The keys count games, not days, and take no season, event or patch.

- **Per team.** `last-10` is the team's 10 most recent games (by start, then game number of the series). The services read it as `last-10@<team id>` (`dao/build_reads.py` `last_games`), so the key stays the same for every team in the API and only the export knows the team.
- **League baseline.** The league side of an answer is the other games of the latest season the team's N games fall in, without the team's own games outside the N (so its record is its last N, and the baseline is not its old form). The sheet label is "last 10 games"; the baseline season is the latest season of the team's answer.
- **Team routes only.** Players, draft habits, fearless, objectives, economy, jungle and the maps have last-N answers; the matchup has them too (each team reading its own last N games), so an opponent with a last-N window is served and `last_window` is gone from `OpponentReason`. A team with no more than N games has no such window (it would be `all`). Game 4 and 5 slices are served like the others, with the thin mark (count shown, no verdict word); a game number with a side stays a 422, as the stored slices are one cut at a time.
- (Dropped in export version 28: Remainder rule.; see section 4.)
- **Filters.** `windows` lists the served ones with kind `last` and `games` = N (every team with more than N games has all three).

### Other keys for the same games, patch scopes, and which last-N cuts count (2026-12-12, export version 24)

- **Aliases.** A range with the league games of another window is stored once, under the earlier window's key (section 9). The filters now say which other keys name those games: `windows[].also` (and `meta.also`), e.g. `2026~patches-16.17-16.17` and `lcs-split-3-2026~patches-16.17-16.17` for the bare meta window `patches-16.17-16.17`. The export writes them to `window_aliases` (team, alias, window); `RequestPolicy.filters` resolves an alias key to its window (`Catalog.resolve`) before anything else, so every team route answers an alias like its window. A key that is a window of its own is never an alias. An alias of a withheld window is removed with it.
- **Patch scopes.** `patches[]` entries carry `seasons` and `events`: the keys (season, event slug) of the listed seasons and events with games on that patch.
- (Dropped in export version 28: Why last-N was mostly unavailable, and what was relaxed.; see section 4.)

## 10. Phase-1 ban list terms (2026-12-14, export version 32)

Weights were tuned on 2025 and scored once on 2026, walk-forward. Phase-1 bans add 1.0 x how often other teams banned the champion against the opponent (opponent's last 15 games), 0.5 x this team's earlier bans against this opponent in the season, 0.5 x its bans weighted 0.5 per 5 games back, and the Fearless series ban weight goes from 0.1 to 0.2. Held out 2026: 1693/2658 phase-1 bans in the top 5 against 1405/2658 for the league list (docs/evaluation.md). The weights come from research on 2025 games; the gain over the older list is not recomputed here. The research found the same terms lower phase-2 bans, so phase 2 and all picks are unchanged. A counter over an opponent pair needs 2 meetings (`MIN_COUNT`). The shares of the last games are stored to two decimals, so a reader cannot solve which games a ban was in. The head-to-head season is the season of the game scored, or the latest season in the export; the pair rows are in `team_versus`.

## 11. The team's own recent list as a second baseline (2026-12-14, export version 33)

A list of what the team did in its last 15 games is a harder comparison than the league's list, and the coach's own question ("is this better than what they did lately?"). Held out 2026, the draft lists beat it by +11.9 points [+9.7, +13.9] (phase-1 bans, 1693 vs 1377/2658), +23.8 [+21.0, +26.4] (phase-2 bans), +11.2 [+9.7, +12.9] (phase-1 picks), +7.5 [+5.6, +9.5] (phase-2 picks), +13.3 [+11.5, +15.0] and +4.8 [+3.0, +6.4] (first picks, phases 1 and 2). It is weaker than the league list in every row. Picks use the team's picks in the role over both phases; ties go to the league list. Shown in `docs/evaluation.md` as a column and in `EvalRow.team`.

## 12. Next-game shortlist in the ledger (2026-12-14, export version 34)

Per seat, the 10 open champions by the draft board's own pick rate (`player_rates`: the league's role picks of the last 60 games plus the player's decayed games, half-life 10); one function, `services/draft/next_game.py`, is served by the ledger and scored by `lol-draft evaluate`, so the number is the rule's. It assumes next game's lineup is the previous game's (the team's latest in the data when served; its last game of the series when scored, and a game is scored only when its team's previous game was in the same series). Held out 2026, walk-forward from game 2 of each series: 2014/2410 picks in the shortlist of their role, against 1748/2410 for the player's most-played champions still open: +11.1 points [+8.5, +13.9] over series, so `repeats`. 2025 (not held out, the rule's settings were chosen there): 2571/2877 against 2235/2877. A research run that scored one 10-name list per team, not per role, put 840/2420 in the list; the per-role lists here are an easier test, so the two do not compare. The role of a pick is the inferred role of the data.

## 13. Picks instead of a denied champion (2026-12-14, export version 35)

When a champion of a player's pool (decayed score 1.5 or more) is locked, banned or picked, the ledger names the player's 3 likeliest open champions in his role: the board's pick rate, `open_picks` in `services/draft/next_game.py`, one function for the ledger and `lol-draft evaluate`. No matching is needed (`cover()` is not used): a per-player ranking has no champion shared between players to assign. Scored at each pick of a player with such a champion gone at that step (earlier locks, earlier bans and picks of the game), walk-forward. Held out 2026: 2365/3792 picks (62.4%) in the 3 shown, against 2214/3792 (58.4%) for the league's 3 most picked open champions in the role: +4.0 points [+2.6, +5.2] over series, so `repeats`. 2025: 2720/3990 against 2601/3990. The pool is the player's last 80 games in the test and the stored comfort list when served, which differ only for champions last played over 80 games ago. A research run that counted the player's own most-played open champions against past fallbacks (46.4% against 32.7%, 8,015 picks) used a narrower condition (a named top champion banned) and is not comparable.

## 14. The open comfort count, not a yes/no flag (2026-12-14, export version 36)

`coverage.short` said only whether a player's open pool champions could fill the games left; the count of open pool champions (`comfort_left[].left`) says how many, so the flag is dropped and the count is the one field. It is a plain description with no test and no league band: the band was a table typed in from research, which `lol-draft evaluate` does not recompute, so it is no longer served. A test of the direction (a player with 1 or no open pool champion picks outside his pool) was removed in export version 37: a player with no open pool champion must pick outside it, so it was near a tautology.

## 15. The pre-game win chance (2026-12-14, export version 40)

Elo over game results (step 32, 25% of the distance to 1500 kept into a new season; both fixed, the step set on 2025) read before each game is updated, plus a logistic with a rating-gap scale and a blue-side term refit by Newton on the games before the scored one, never on it (`core/rating.py`; one code for `lol-draft evaluate`, the matchup answer and the board, whose app tables `team_rating` and `rating_fit` the export writes). Served only when both teams have 10 rated games and `lol-draft evaluate` finds the gain over the side-only chance above 0 over series (`SERVED` in `core/rules.py`; the export refuses a database whose test evidence differs). The weight of a draft term (the gap of two drafts' shrunk champion win rates, fitted on 2025) adds nothing in 2026, so the answer says so and no draft win % exists.

## 16. Pipeline speed (2026-12-15)

Measured on the real data, `--workers 1`, one command at a time, 44 teams. Answers identical: the app database tables hash the same before and after (answers unpacked), and the golden test is unchanged.

| Command (LoL) | Before | After |
| -- | -- | -- |
| export, wall | 1088 s | 544 s |
| export, phase teams | 901 s | 408 s |
| export, phase write | 41 s | 8 s |
| export, phase scan | 137 s | 120 s (run before the scan streamed its rows) |
| export, peak memory (scope) | 4307 MB | 4301 MB (scan phase; 2123 MB before it, from 4122 MB) |
| ingest, cold, one feed set | about 8 min | not re-measured end to end; 60 feeds 16.7 s to 14.2 s, same rows |
| evaluate | 153 s, 360 MB | not re-measured |

What changed: each answer is packed to its zstd frame when built (the `shared` dedup is gone); window reads stay cached across teams, only a team's own last-N reads are dropped (`dao/run_cache.py`); the scan reads the app database in chunks; ingest skips `inventory` and `abilities` when merging states.

### After the merge with the winning-features code (2026-12-16)

Same limits (`--workers 1`, `MemoryMax=5G`), 44 teams, 87,431 answers, 142.4 MB. The answers table hashes the same before and after the speed change (sha256 over the sorted rows, packed frames included), and `docs/evaluation.md` is byte for byte the same.

| Command (LoL) | Winning features alone | Pipeline speed alone | Merged, before | Merged, after |
| -- | -- | -- | -- | -- |
| ingest, wall / peak | not re-measured | 318 s / 1.5 GB | 290 s / 1.6 GB | unchanged |
| export with leak scan, wall / peak | about 22 min / 3.7 GB | 465 s / 2.1 GB | 612 s / 3.7 GB | 601 s / 2.3 GB |
| evaluate, wall / peak | not re-measured | 72 s | 71 s / 595 MB | unchanged |

The new features cost almost no time: flags, protect and history are under 1 s of 130 s over six profiled teams; players, matchup, habits, objectives, economy and the maps are the time (SQL reads, `team_games`, the traits table 7 percent). The merged export peaked higher than the speed branch alone because the traits table sat behind `functools.cache` as well as the run cache: every window table, and every team's last-N table, stayed for the whole run. With the run cache alone the peak fell by 1.4 GB. Wall time on the shared box moves with the other jobs running.

### Parallel pipeline (2026-12-16, branch feat/mcp-and-speed)

Same data, same code output: the build tables, the evaluation JSON and the app database tables hash the same before and after (sha256 over every table's sorted rows). The box has 6 cores (12 threads), shared; limit `MemoryMax=6G`, `MemorySwapMax=1G`, one heavy run at a time.

| Command (LoL) | Before: `--workers 1` | After | What changed |
| -- | -- | -- | -- |
| ingest (cold feed cache) | 350 s / 1.4 GB | 70 s / 1.9 GB at 12 workers; 88 s / 1.5 GB at 8 | feeds are parsed in pure Python, so the time is CPU: largest feeds first, one per task |
| evaluate | 71 s | 58 s / 0.9 GB at 5 workers | the macro tests run in parallel; the draft-list walk (55 s, `counter_rows` and `from_rows`) is sequential |
| export, incl. leak scan | 796 s / 2.7 GB (with evaluate) | 233 s / 4.2 GB at 6 workers (298 s at 4) | a worker takes one window for a group of teams instead of one team for all windows, so its read cache is one window, not all |

Export at `--workers 5` with the old per-team tasks hit the 6 GB cap (each worker cached every window, about 2 GB). Past 3 to 4 workers the CPU time per task doubles (6 physical cores), so more workers give little.

Check after rebasing on main b854898 (2026-12-16, cgroup peak under `MemoryMax=6G`): ingest of main's code 386 s / 1.5 GB at 1 worker; export of main's code 1 worker 887 s including evaluate (2.9 GB). Export of this branch at the default 6 workers with a cold evaluation cache: 417 s including evaluate (4.6 GB peak). The ingest tables hash the same with main's and this branch's ingest (sha256 over each table's sorted rows), and all 22 app database tables hash the same, manifest included. Both ran on a shared box, so the wall times include some waiting for the heavy-run lock.

### Measured 2026-12-17 on main cec7e08

Each stage at its default workers, alone under the heavy-run lock, scope limits `MemoryMax=6G` and `MemorySwapMax=1G`, wall time taken after the lock was held, peak from the scope's `memory.peak`. Shared 12-thread box.

| Stage (LoL) | Workers | Wall | Peak | Notes |
| -- | -- | -- | -- | -- |
| ingest | 6 | 68 s | 1.7 GB | cold feed cache (empty `.cache`), 728 series, 1,697 games |
| evaluate | 6 | 56 s | 1.0 GB | cold evaluation cache |
| export, incl. leak scan | 6 | 233 s | 4.1 GB | evaluation cache warm from the step before; leak scan clean; 87,431 answers |

## 17. Media and places, one way for both apps (2026-12-18)

Media. Files we may commit are in git and ship in the Docker image: flags (flag-icons, MIT), the Riot catalog files the app uses, our own logos, favicon and backgrounds in `frontend/public/`, screenshots in `docs/img/`. They change with the code, work locally and in CI, and roll back with it; they are small (VALORANT 4.2 MB, LoL under 1 MB). Each app's Railway volume (`/data`) holds only what git must not: the app database built from the GRID data, and the team logos (no team gave us permission to commit its logo). Railway volumes attach to one service, so there is no drive shared between the apps; object storage would add keys, a bill and manual uploads for no gain at this size. Move media off git only when it grows to hundreds of MB or changes without code changes. Champion images load from the Data Dragon CDN.

Places. Teams and players share one shape in both apps: `country`, the ISO 3166 code in lower case for the flag (Russia and Belarus are never shown), and `region`, where they are from, for filters ("North America", "Brazil", "Latin America", "Europe", "Korea", "Japan", "China", "Southeast Asia", "Oceania", "South Asia", "Middle East", "Asia-Pacific"). A team's region is its home league's region (a Dutch-owned team in the North American league is "North America"); a player's region follows their country, as Liquipedia shows nationality and region. `GET /api/teams` and `GET /api/players` serve them. The facts are snapshots in `backend/src/<package>/data/` (`teams.json`, `players.json`), refetched by hand: team names from Liquipedia (GRID names mapped in `teams.json` `names`), tags from vlr.gg (VALORANT) and Leaguepedia (LoL), player countries matched by handle and team (vlr.gg event stats for VALORANT, Leaguepedia primary nationality for LoL), with the source and licence in each file's `source`.

## 18. The Open Access download: one game per app, own key (2026-12-19)

- **One game per app.** `lol-draft open-access sync` downloads League of Legends only, to `GRID_OA_DIR/lol`; the other app downloads its own. The other app downloads its own game under its own key: GRID's terms allow one account per person (2.5).
- **Outside the repo.** The downloads go to a folder beside the repo (`../grid-open-access`), git-ignored and never read by `export`, the API or a route: GRID's terms (5.2) allow no raw or bulk form to leave the machine.
- **Key from the environment only.** `LOL_DRAFT_KEY` is read in `core/settings.py`, kept out of `repr`, and never written to a log, error or file. Architecture tests fail on any other read of the environment.
- **Tested without the network or a key.** The client takes a fake transport; the tests cover the field selection, resume, closed series, data model versions and the rate-limit wait. A real run is by hand.

## 19. A second source and the per-event build tables (2026-12-19)

- **Open Access as rows of the same tables.** The states have the draft, result and patch of about nine times as many games as the starter data, but no timeline. They are added to `games`, `draft`, `players`, `teams` and `names` with `source = 'open_access'`; the tables that need a timeline get no rows. One schema, one `source` column, instead of a second database: a later change can widen the reads with one setting.
- **Default reads keep `grid` only.** Every read in `dao/build_reads.py` filters on `Sources.chosen` (default `grid`, `LOL_DRAFT_SOURCES`), so the answers, the evaluation and the leak scan's counts do not move when the states are in the file. Tested: the reads and an export over a build with and without states give the same answers.
- **Check against the starter data.** The games both hold are compared on every ingest and the numbers go into the report. On the real data (1,695 games of 727 series in both): sides, winner, first pick, event, stage, patch and length 1,695 of 1,695; draft steps 33,795 of 33,882; champions 16,953 of 16,953.
- **Roles are an estimate** for the Open Access rows (champion and player history, no positions), so they are not read as the inferred roles of the starter data are.
- **Per-event and per-minute tables** (4.3.3 of the backend guide) hold what the feeds give beyond the existing columns, for the build database only: a table per kind of row, not arrays in `teams`, so a later feature reads them with SQL. The existing array columns (`gold_lead`, `objectives`, `towers`, `plates`, the spot lists) stay as they are.
- **Measured 2026-12-19** (`--workers 6`, cold feed cache, shared box, scope limit `MemoryMax=8G`, peak from the scope's `memory.peak`, which counts file cache): ingest of the starter data with the new tables 123 s / 2.2 GB; with the Open Access states 240 s / 6.2 GB (16,430 state games read, 14,735 added; the states are held as parsed JSON until their rows are built). Export 281 s / 4.5 GB; evaluate 68 s / 1.0 GB. After the change the grid rows of `games`, `draft`, `players` and `teams` hash the same as before, `docs/evaluation.md` is unchanged, and all 22 app database tables hash the same as the export of the code before this change.
- **Data checks (2026-12-19).** `level_ups` has 331 player-games at level 19 and 165 at level 20, and no row ever repeats a level (a level is taken once and reversed events are not read). They occur only on the 2026 patches: 331 of 4,440 player-games on 16.x reach level 19 or 20, none of 12,530 on 15.x. So the feeds give them and no ingest rule makes them. Fifteen games had 11 players in `player_checkpoints`: a substitute who is listed but did not play (no champion) got all-zero rows and made the team's `cs` total null at minute 5. Fixed (`ingest/event_rows.py`): such a player has no checkpoint rows and is not summed into the team's.
