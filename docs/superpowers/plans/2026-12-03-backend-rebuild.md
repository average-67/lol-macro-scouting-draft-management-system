# Backend rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new backend that serves the tested draft-prep answers (board, Fearless ledger, opponent report, strength line, macro, win gate, benchmark) as pure walk-forward functions over Parquet tables, plus a hosted bundle with a licence scanner.

**Architecture:** `ingest` reads GRID CSVs and feeds into four Parquet tables. `engine` holds pure functions `f(tables, …, as_of)` that see only games started before `as_of`, and returns Pydantic models. `api` is a thin FastAPI layer; `cli` runs ingest, replay, bundle, scan and the contract export.

**Tech Stack:** Python 3.14, Polars, FastAPI, Pydantic, uvicorn, pytest. `compression.zstd` for feeds. No DuckDB, no SQLAlchemy.

**Spec:** `docs/superpowers/specs/2026-12-03-backend-rebuild-design.md`

## Global Constraints

- Only `title = lol` and `session_valid = True` games; IDs are strings.
- Every number in a response is a `Rate {x, n, unit, label}` or carries one; `label = f"{x}/{n} {unit}"`.
- `Tables.before(as_of)` keeps games with `started_at < as_of`; no engine function reads `Tables` any other way.
- Windows are patches, splits, tournaments (events) and seasons, never day counts.
- No win probability, Elo, per-champion or duo win rate, per-team G4/G5 cell, "safe" wording.
- Tests build GRID-shaped data in code under `tmp_path`; they never read `STL_DATA_DIR`.
- Hosted responses and bundle: no GRID game or series IDs, no box scores, no raw event fields.
- Placeholder players: `name` matches `(?i)test`; excluded from player outputs, their team drafts kept.
- Commits `type(scope): summary` with trailer `Assisted-by: Claude Code`; never on `main`.
- Commands from repo root: `uv run pytest`, `uv run ruff format`, `uv run ruff check --fix`, `uv run ty check`, `uv run prek run --all-files`.

## Review Focus

1. A team with no games before `as_of` (new season, new team): every builder returns empty sections with a reason, never a crash or a 0/0 shown as 0%. Test in Tasks 6, 7, 10, 12, 13.
1. A draft with a missed ban (champion null) or a remake: the 20-step alignment keeps step numbers right and nulls never count as a champion. Test in Tasks 3 and 8.
1. Board input that breaks the rules (a locked champion picked again, wrong team at a step, 6th game): HTTP 422 with the rule named. Test in Tasks 8 and 16.
1. Unknown team slug or a season with no data: 404, not an empty 200. Test in Task 16.
1. Leakage: changing games after `as_of` changes nothing in board, report, ledger, strength or macro output. Test in Task 15.

______________________________________________________________________

## File structure

```
backend/
  AGENTS.md                      rewritten for this layout (Task 1)
  pyproject.toml                 deps: fastapi, polars, uvicorn[standard], pydantic
  src/lol_draft/
    cli.py                       lol-draft ingest|replay|bundle|scan|serve|openapi
    ingest/meta.py               CSVs -> frames
    ingest/feed.py               one feed -> per-game rows
    ingest/align.py              20-step draft alignment
    ingest/roles.py              Maymin rule + per-event vote
    ingest/build.py              writes .cache/tables/*.parquet
    ingest/bundle.py             hosted bundle
    ingest/scan.py               licence scanner
    engine/tables.py             Tables, before(), slugs
    engine/evidence.py           Rate, wilson, is_habit, shrink, Line, templates
    engine/models.py             Pydantic response models
    engine/window.py             board window, likely counts, presence
    engine/strength.py
    engine/roster.py
    engine/rules.py              draft order, series state, First Selection
    engine/board.py
    engine/ledger.py
    engine/counters.py           lane counters by gold at 15
    engine/report.py
    engine/macro.py
    engine/gate.py
    engine/replay.py
    api/app.py                   create_app(tables)
    api/routes.py
  tests/support/grid.py          FakeGrid: writes CSVs + feeds; make_tables()
  tests/...                      one test file per module
docs/benchmark.md                replay tables (Task 15)
```

______________________________________________________________________

### Task 1: Branch, scaffold, evidence core

**Files:**

- Create: `backend/src/lol_draft/engine/evidence.py`, `backend/tests/engine/test_evidence.py`
- Modify: `backend/pyproject.toml`, `backend/AGENTS.md`, `uv.lock`

**Interfaces:**

- Produces: `Rate(x: int, n: int, unit: str)` (Pydantic, computed `label: str`, `share: float | None`), `wilson(x: int, n: int) -> tuple[float, float]` (95%), `is_habit(x: int, n: int) -> bool` (n ≥ 5 and Wilson low ≥ 0.5), `shrink(x: float, n: int, prior: float, k: float) -> float` = `(x + k*prior)/(n + k)` for rates, `shrink_mean(mean: float, n: int, prior: float, k: float) -> float`, `Line` model `{text, rate, baseline: Rate | None, lift: float | None, kind: Literal["habit","meta","description"], held: Literal["repeats","new","faded"] | None}`, `habit_line(text_for, rate, baseline) -> Line` applying the 0.15 gate.

- [ ] **Step 1:** After the user merges PR #3: `git switch main && git pull && git switch -c feat/backend-v2`. Remove old placeholder packages `schemas/`, `services/`, `dao/` and their `.gitkeep` test folders. Set deps to `fastapi`, `polars`, `pydantic`, `uvicorn[standard]`; `uv sync`.

- [ ] **Step 2: Write failing tests**

```python
def test_rate_label(): assert Rate(x=9, n=14, unit="games").label == "9/14 games"
def test_rate_zero_n(): assert Rate(x=0, n=0, unit="games").share is None
def test_wilson_70pct_at_10(): lo, hi = wilson(7, 10); assert round(lo, 2) == 0.40 and round(hi, 2) == 0.89
def test_is_habit(): assert is_habit(5, 5) and not is_habit(4, 4) and not is_habit(5, 9)
def test_shrink(): assert shrink(10, 20, 0.5, 20) == 0.5
def test_habit_line_gate():
    line = habit_line("they ban X", Rate(x=8, n=10, unit="games"), Rate(x=70, n=100, unit="games"))
    assert line.kind == "meta" and line.text.endswith("the league does this too (70%)")
    assert habit_line("t", Rate(x=9, n=10, unit="games"), Rate(x=50, n=100, unit="games")).kind == "habit"
```

- [ ] **Step 3:** Run `uv run pytest backend/tests/engine/test_evidence.py`; expect import failure.
- [ ] **Step 4:** Implement `evidence.py`. Lift = `rate.share - baseline.share`; `kind = "habit"` iff `is_habit(x, n)` and lift ≥ 0.15; `"meta"` when `is_habit` but lift < 0.15 (suffix `" — the league does this too (L%)"`); otherwise `"description"`.
- [ ] **Step 5:** Rewrite `backend/AGENTS.md`: the layout above, `engine` pure and `as_of`-only, models in `engine/models.py`, no dao, tests via `tests/support/grid.py`.
- [ ] **Step 6:** Tests pass; `uv run prek run --all-files` clean; commit `feat(core): evidence primitives and new backend layout`.

### Task 2: Fake GRID data and metadata loader

**Files:**

- Create: `backend/tests/support/grid.py`, `backend/src/lol_draft/ingest/meta.py`, `backend/tests/ingest/test_meta.py`

**Interfaces:**

- Produces: `FakeGrid(root: Path)` with `.series(event: str, stage: str, start: datetime, teams: tuple[str, str], games: list[FakeGame]) -> str` and `.write()`; `FakeGame(patch, winner, blue, red, draft: list[tuple[str, str, str | None]], players: dict[str, list[FakePlayer]], valid=True)`. It writes `meta/games.csv`, `meta/rosters.csv`, `meta/teams.csv`, `meta/players.csv`, `lol/series.csv` and one `.jsonl.zst` feed per series with draft events, a final full state, positions at 95 s and per-player `unitKills`/`netWorth` snapshots.

- Produces: `Meta.load(data_dir: Path) -> Meta` with frames `games` (valid LoL only; columns `game, series, game_number, event, league, split, season, stage, patch, started_at, blue, red, winner`), `rosters`, `series`, `teams`. `league` = text before `" - "` in the event; `split` = event name; `season` = year in the event name.

- [ ] **Step 1: Failing tests:** a VALORANT row and a `session_valid=False` row are dropped; `league("LEC - Spring 2026") == "LEC"`; IDs are `pl.String`; `"Loki "` becomes `"Loki"`.

- [ ] **Step 2:** Implement; tests pass; commit `feat(ingest): metadata loader and fake GRID data`.

### Task 3: Feed parser and draft alignment

**Files:**

- Create: `backend/src/lol_draft/ingest/feed.py`, `ingest/align.py`, `backend/tests/ingest/test_feed.py`

**Interfaces:**

- Produces: `parse_feed(path: Path) -> list[GameFeed]`; `GameFeed(game: str, duration_s: int | None, draft: list[DraftStep], players: list[PlayerFeed], teams: list[TeamFeed])`; `DraftStep(seq, kind, team, champion | None)`; `PlayerFeed(player, team, champion, net_worth, gold_15, vision_score, wards_cleared, minions_early, neutral_early, centre_share, support_near_share, jungle_pos_95: tuple[float, float] | None)`; `TeamFeed(team, side, dragons, first_tower, first_herald, first_dragon, first_blood, first_grubs)` (booleans).

- Produces: `align(actions: list[tuple[str, str | None, str | None]]) -> list[tuple[...]]` (port of old `DraftAligner`: missed bans become champion-less steps).

- [ ] **Step 1: Failing tests:** (a) 19 actions with one missed ban align to 20 steps with a null champion at the right seq; (b) a partial state after a full one keeps fields the partial omits; (c) `team-picked-character` then `team-!picked-character` leaves no pick; (d) `gold_15` is the last net worth at clock ≤ 900 and `None` if that sample is before 840 s; (e) `wards_cleared` is the last full state's `unitKills` `ward` count.

- [ ] **Step 2:** Implement with `compression.zstd.open(path, "rt")`, merging partial states by ID (reuse the old `_merge` logic). Early-window minion counts interpolate `unitKills` linearly between full states over the level-2 to level-7 window; `centre_share` = share of 5 s samples within 3,000 units of (7435, 7435); `support_near_share` is filled in Task 4.

- [ ] **Step 3:** Tests pass; commit `feat(ingest): feed parser with partial-state merge and draft alignment`.

### Task 4: Roles

**Files:**

- Create: `backend/src/lol_draft/ingest/roles.py`, `backend/tests/ingest/test_roles.py`

**Interfaces:**

- Produces: `game_roles(team_players: list[PlayerFeed], positions: dict[str, list[tuple[int, float, float]]]) -> dict[str, str]` (player → `top|jungle|mid|bot|support`); `vote(players: pl.DataFrame) -> pl.DataFrame` adding `role` = the player's most common `game_role` within the event, ties to the latest game.

- [ ] **Step 1: Failing tests:** a team where the ADC sits next to the support in the top half for the first 10 minutes still gets `bot` for the ADC (Maymin rule); jungler = most `neutral_early`; support = fewest early minions of the rest; a player with 4 `mid` games and 1 `support` game in one event gets `mid` in all 5.

- [ ] **Step 2:** Implement Maymin's order: jungler, support, mid (early minions × `centre_share`), ADC (larger share of 0-600 s samples within 1,487 units of the support), top.

- [ ] **Step 3:** Tests pass; commit `feat(ingest): Maymin role rule with per-event vote`.

### Task 5: Tables, build and CLI ingest

**Files:**

- Create: `ingest/build.py`, `engine/tables.py`, `cli.py`, `backend/tests/ingest/test_build.py`, `backend/tests/engine/test_tables.py`

**Interfaces:**

- Produces: `build_tables(data_dir: Path, out_dir: Path, workers: int | None = None) -> dict[str, int]` writing `games`, `draft`, `players`, `teams` Parquet (columns as in the spec, plus `draft.phase` (1 or 2, from the 20-step order: bans at seq 1-6 are phase 1, bans at 13-16 phase 2), `draft.role` from the picker's role, `games.first_pick_team`, `teams.jungle_top_start` = jungler's 95 s position has y > x, `players.placeholder`).

- Produces: `Tables(games, draft, players, teams)` frozen dataclass; `Tables.load(dir: Path) -> Tables`; `Tables.before(as_of: datetime) -> Tables`; `slug(name: str) -> str`; `Tables.team_by_slug(slug) -> str` raising `KeyError`.

- Produces: CLI `lol-draft ingest [--data DIR] [--out DIR]`, default data `STL_DATA_DIR` or `../stl-hackathon-2026-grid-starter`, out `.cache/tables`.

- [ ] **Step 1: Failing tests:** build on a FakeGrid with 2 series, 3 games → 3 `games` rows, 60 `draft` rows, 30 `players` rows, 6 `teams` rows; `before()` at the second game's start keeps exactly the first game in all four tables.

- [ ] **Step 2:** Implement; parse feeds in a `ProcessPoolExecutor`.

- [ ] **Step 3:** Run `uv run lol-draft ingest` on the real data; expect 1,697 games, about 16,970 player rows. Record counts in the commit message. Commit `feat(ingest): parquet tables and ingest command`.

### Task 6: Strength line

**Files:** Create `engine/strength.py`, `engine/models.py` (start), `tests/engine/test_strength.py`

**Interfaces:**

- Produces: `strength_line(t: Tables, team: str, opponent: str, as_of: datetime) -> StrengthLine`; `StrengthLine {word: Literal["close","clear_edge"] | None, reason: Literal["too_few_games","no_shared_league"] | None, favourite: str | None, records: dict[str, Rate], word_held: Rate | None, text: str}`. Constants `CUTOFF_POINTS = 15`, `MIN_SEASON_GAMES = 10`.

- [ ] **Step 1: Failing tests:** 12-0 vs 6-6 → `clear_edge`, favourite the 12-0 team, text `"Clear edge: A 12/12 games, B 6/12 games this season"`; 7-5 vs 6-6 → `close`; 9 games → `reason="too_few_games"`, `word=None`; teams in different leagues all season → `no_shared_league`; `word_held` counts only games before `as_of`.

- [ ] **Step 2:** Implement; season = `games.season`; `word_held` replays the same rule over earlier games of the season set (all seasons before `as_of`), equal records skipped.

- [ ] **Step 3:** Pass; commit `feat(strength): season-record strength line`.

### Task 7: Roster

**Files:** Create `engine/roster.py`, `tests/engine/test_roster.py`

**Interfaces:**

- Produces: `current_roster(t: Tables, team: str, as_of: datetime, lineup: list[str] | None = None) -> Roster`; `Roster {players: list[RosterPlayer], kept: int | None, split_start_note: str | None}`; `RosterPlayer {name, role, games: int, thin: bool, pool: list[PoolEntry]}`; `PoolEntry {champion, rate: Rate}` (games on it out of the player's season games); `also_played(t, team, as_of, window_games=5) -> list[RosterPlayer]`; `roster_kept(t, team, as_of) -> int | None`.

- [ ] **Step 1: Failing tests:** per role the latest game's player wins over a player with more games; a `LECTest1` placeholder in the latest game is skipped and the role falls back to the latest non-placeholder; `thin` iff games < 10; `kept` = 3 when two of the previous event's top-5-by-games players are gone; `None` when there is no previous event.

- [ ] **Step 2:** Implement. Pools use the season before `as_of`.

- [ ] **Step 3:** Pass; commit `feat(roster): latest-game roster, thin pools, roster kept`.

### Task 8: Draft rules and series state

**Files:** Create `engine/rules.py`, `tests/engine/test_rules.py`

**Interfaces:**

- Produces: `ORDER: tuple[Step, ...]` (20 steps, `Step(seq, kind, slot: Literal["A","B"], phase)`; A = first-pick team); `SeriesIn {teams: tuple[str, str], best_of: Literal[1,3,5], game1_holder: str | None, games: list[GameIn]}`; `GameIn {blue, red, first_pick, actions: list[ActionIn], winner: str | None}`; `ActionIn {kind, team, champion: str | None}`; `series_state(s: SeriesIn) -> SeriesState {locked: list[str], banned_now: list[str], picked_now: dict[str, list[str]], next: Step | None, next_team: str | None, holder: str | None, game_number: int}`; `RuleError(code: str, message: str)`; `suggest_game1_holder(t, teams, event, stage, as_of) -> str | None`.

- [ ] **Step 1: Failing tests:** a champion picked in game 1 is locked in game 2 for both teams; a champion banned in game 1 is open in game 2; game 2's holder = game 1's loser; picking a locked champion raises `RuleError("locked")`; the wrong team at step 7 raises `RuleError("out_of_turn")`; game 4 of a best-of-3 raises `RuleError("series_over")`; a null ban is accepted; `suggest_game1_holder` for stage `"Playoffs"` returns the team with the better regular-season record in the event, and `None` for `"Regular Season"`.

- [ ] **Step 2:** Implement; pick order and side are separate fields of `GameIn`.

- [ ] **Step 3:** Pass; commit `feat(rules): hard Fearless series state and First Selection`.

### Task 9: Window, likely list, presence

**Files:** Create `engine/window.py`, `tests/engine/test_window.py`

**Interfaces:**

- Produces: `board_window(t: Tables, as_of: datetime) -> Window {patches: list[str], leagues: list[str], games: int, thin: bool}` (latest patch before `as_of` across all leagues plus the previous patch in patch order; `thin = games < 15`); `likely_counts(t, w: Window) -> dict[str, dict[str, int]]` (role → champion → picks); `presence(t, w) -> tuple[dict[str, int], int]` (champion → games picked or banned, games); `ban_rates(t, w, phase1: bool = False) -> tuple[dict[str, int], int]`; `likely_label(x, n, w) -> str` = `f"{x}/{n} games on patches {w.patches[0]}-{w.patches[-1]}, all leagues"`.

- [ ] **Step 1: Failing tests:** patches sort numerically (`"16.9" < "16.10"`); games on the `as_of` start are excluded; leagues pooled (an LCK game counts for an LEC board); 14 games → `thin`.

- [ ] **Step 2:** Implement; pass; commit `feat(window): pooled two-patch window and likely list`.

### Task 10: Draft board

**Files:** Create `engine/board.py`, `engine/counters.py` (counter-pick answers only; gold counters come in Task 11), `tests/engine/test_board.py`

**Interfaces:**

- Consumes: Tasks 7-9.

- Produces: `build_board(t: Tables, s: SeriesIn, as_of: datetime, pick_order: Literal["weighted","borda"] = "borda") -> Board {state: SeriesState, window: Window, rosters: dict[str, Roster], likely: dict[str, list[ChampionRate]], options: list[Option], cold_start: bool, hit_rate: Rate | None}`; `Option {champion, tags: list[str], reasons: list[str], player: str | None, presence: Rate | None}`; `answers(t, as_of) -> dict[str, list[tuple[str, int, int]]]` (champion → (answer, k, n)); constants `WEIGHTS = {"pick": {"comfort": 0.1, "deny": 0, "meta": 10, "counter": 40, "habit": 4, "likely": 300}, "ban": {"deny": 0.25, "meta": 10, "protect": 10, "habit": 10, "likely": 100}}`, `TOP = 6`, `BORDA_DEPTH = 12`, `COMFORT_GAMES = 3`, `COUNTER_MIN = 3`, `META_CHAMPIONS = 15`, `HABIT_CHAMPIONS = 15`.

- Tag values: comfort/deny = player games on the champion (top 3 comfort per open slot); meta = presence share; counter/protect = k/n; habit = team picks or bans / team games in the window; likely = champion's likely count / sum of counts over the open roles (picks: our open roles; bans: theirs). Picks keep only champions whose roles (≥ 10% of its picks this season) include an open role.

- [ ] **Step 1: Failing tests:** the top option never contains a locked or already drafted champion; with only `likely` signal the order follows likely counts; Borda: champion ranked 1st in one list and missing in the other scores 13 and ties break to the weighted list; a ban option's `likely` uses the enemy's open roles; a team with 4 earlier season games → `cold_start`; likely labels read `"3/20 games on patches 16.1-16.2, all leagues"`.

- [ ] **Step 2:** Implement; `hit_rate` comes from the replay tables when present (Task 15), else `None`.

- [ ] **Step 3:** Pass; commit `feat(board): tag-weighted options with likely tag and Borda pick order`.

### Task 11: Fearless ledger

**Files:** Create `engine/ledger.py`, extend `engine/counters.py`, `tests/engine/test_ledger.py`

**Interfaces:**

- Produces: `build_ledger(t: Tables, s: SeriesIn, as_of: datetime) -> Ledger {burned: list[str], comfort_left: dict[str, list[ComfortLeft]], coverage: dict[str, Coverage], streak_ended: list[StreakEnded], new_on_stage: list[StageSummary], answers_left: list[AnswersLeft], note_games2: str | None}`; `ComfortLeft {player, left: int, band: Rate}`; `cover(pools: dict[str, set[str]], games_left: int) -> Coverage {filled: int, total: int, short: list[str]}` (Kuhn maximum matching of player × remaining-game slots to open comfort champions, each champion used once); `lane_counters(t, as_of, role, champion) -> list[Counter]` with `Counter {champion, behind: Rate, edge_gold: int}` (+250 gold mean edge shrunk with 5 pseudo-games at 0, 3+ meetings in role, series before `as_of`).

- Fixed copy: games-2+ sentence `"In games 2+, the side with fewer uncovered slots won 277/458 (60%), about 4 points more than form predicts."`; streak baseline `"80% of 728 vs 67% for champions this contested; the extra is picks by either team"`; comfort bands from 11 F5 (0 left 190/446, 1 left 176/569, 5+ left 122/1,059) as constants with their source line.

- [ ] **Step 1: Failing tests:** `cover({"A": {"x","y"}, "B": {"x"}}, 2)` → filled 3 of 4, short `["B"]`; a champion banned by team A in games 1 and 2 and open in game 3 is in `streak_ended`; comfort counts only champions with 3+ games in the same league-season from series before this one; `note_games2` is `None` in game 1 and for games 3+; a lane counter needs 3 meetings; no output string contains `"safe"`.

- [ ] **Step 2:** Implement; pass; commit `feat(ledger): Fearless ledger with coverage, streaks and answers left`.

### Task 12: Opponent report

**Files:** Create `engine/report.py`, `tests/engine/test_report.py`

**Interfaces:**

- Produces: `build_report(t: Tables, team: str, as_of: datetime, opponent: str | None = None) -> Report {roster: Roster, also_played, game1: Game1Sheet | None, habits: list[Line], buckets: list[BucketRow], first_selection: list[str], target_bans: list[Line], identity: list[Line], blind: list[Line]}`; `Game1Sheet {bans: list[RankedChampion] (10, top5 marked), picks: dict[str, list[ChampionRate]] (3 per player), first_picks: list[ChampionRate] (3)}`; `BucketRow {champion, team_g12: Rate, team_g3: Rate, league_g12: Rate, league_g3: Rate}`; constant `K_HABIT = 150`.

- Ban score = pooled league ban rate (phase-1 rate for steps 1-6) + 0.2 × opponent ban rate this split + 0.3 × summed share of our five players' games on the champion (only when `opponent` given).

- Habit lines use the event window; baseline = league "when available" rate for the same kind (pick slot, ban phase) and champion; `held` = `repeats` when the same line had lift ≥ 0.05 with 3+ chances in the team's previous event with 5+ games, `new` otherwise, `faded` for last event's lines that fail now; all `held` set to `None` and ban lines suffixed `"roster changed: may not carry over"` when `kept ≤ 3`.

- [ ] **Step 1: Failing tests:** a team banning Orianna in 8/10 games while the league bans it in 75% gets a `meta` line, not `habit`; 9/10 vs league 50% → `habit`; with `kept = 3` no line has `held`; identity and blind lines are always `kind="description"`; G4/G5 never appear as separate buckets; First Selection text reads `"As previous loser, A ended on red 3/4, with first pick 2/4"`.

- [ ] **Step 2:** Implement; pass; commit `feat(report): opponent report with league baselines and game-1 sheet`.

### Task 13: Macro

**Files:** Create `engine/macro.py`, `tests/engine/test_macro.py`

**Interfaces:**

- Produces: `build_macro(t: Tables, team: str, as_of: datetime) -> Macro {start_side: StartSide, dragon_share: MacroLine, gd15: MacroLine, vision: MacroLine, wards_cleared: MacroLine, firsts: list[FirstFact], side: list[FirstFact]}`; `MacroLine {team: float, league: float, shrunk: float, games: Rate, word: str | None}`; `StartSide {league: Rate, jungler: Rate, word: str | None}`; constants `K = {"dragon": 20, "gd15": 12, "vision": 22, "wards": 19}`, `GD15_WORD_GOLD = 500`, `GD15_WORD_GAMES = 10`, `START_SIDE_MIN = 15`.

- [ ] **Step 1: Failing tests:** season-to-date resets at a new season; games under 10 minutes are dropped; GD@15 word only when |shrunk gap| > 500 with 10+ games; start-side league rate is per league × split on the team's map side; wards text contains `"ward placement is not in the data"`.

- [ ] **Step 2:** Implement; start-side word via BH over the jungler-league-season cells before `as_of` (q < 0.05, 15+ games); pass; commit `feat(macro): shrunk macro lines and start side`.

### Task 14: Win gate

**Files:** Create `engine/gate.py`, `tests/engine/test_gate.py`

**Interfaces:**

- Produces: `win_gate(t: Tables) -> list[GateRow]`; `GateRow {season, record_only: Rate, record_plus_draft: Rate, verdict: str}`. Draft term = sum over picks of the champion's shrunk win rate from earlier games (k 67), team minus opponent; combined by a logistic fitted on the previous season (numpy-free: 1-D Newton on two features); verdict `"the draft adds nothing measurable"` unless the gain's Wilson intervals do not overlap.

- [ ] **Step 1: Failing tests:** no game IDs in any field; a season with no previous season reports `record_only` only.

- [ ] **Step 2:** Implement; pass; commit `feat(gate): public win gate without game ids`.

### Task 15: Replay, leakage test, benchmark

**Files:** Create `engine/replay.py`, `tests/engine/test_replay.py`, `tests/engine/test_leakage.py`, `docs/benchmark.md`

**Interfaces:**

- Produces: `replay(t: Tables, season: int, pick_order: str) -> list[HitRow]`; `HitRow {list_name, kind, bucket: Literal["G1-2","G3+","all"], pick_number: int | None, hits: Rate, low: float, high: float}`; CLI `lol-draft replay --season 2026 --out .cache/replay.json`.

- [ ] **Step 1: Leakage test:** build a FakeGrid season; compute board, ledger, report, strength and macro at `as_of`; rewrite every later game's champions and winners; recompute; assert equal model dumps.

- [ ] **Step 2: Replay test:** on a fake season where every team picks the likely list's top champion, the likely list hits 100%.

- [ ] **Step 3:** Implement; pass.

- [ ] **Step 4:** Run on real data for 2025 and 2026 with `weighted`, `borda` and the likely list alone. Expected near 14-borda: 2026 picks Borda about 2,387/4,440, weighted with likely about 2,446/4,440, bans about 2,371/4,439. Ship the pick order that wins on 2025; set the `build_board` default accordingly; write `docs/benchmark.md` (aggregates only).

- [ ] **Step 5:** Commit `feat(replay): walk-forward replay, leakage test and benchmark`.

### Task 16: API and contract

**Files:** Create `api/app.py`, `api/routes.py`, `tests/api/test_routes.py`; Modify `contract/openapi.json`, `cli.py`

**Interfaces:**

- Produces: `create_app(tables: Tables, now: datetime | None = None) -> FastAPI` with the spec's routes; `now` defaults to the latest game start + 1 s. `GET /api/series?team=` returns `{key: "2026-06-07-g2-esports-karmine-corp", date, opponent, games: [{number, blue, red, winner, picks, bans}]}`. CLI `lol-draft serve`, `lol-draft openapi [--check]`.

- [ ] **Step 1: Failing tests:** unknown team slug → 404; `RuleError` → 422 with `code`; every route answers 200 on FakeGrid tables; a recursive walk of every response finds no key named `game`, `series`, `game_id`, `series_id` and no FakeGrid ID string.

- [ ] **Step 2:** Implement; regenerate the contract; `lol-draft openapi --check` passes; commit `feat(api): routes and contract`.

### Task 17: Hosted bundle and licence scanner

**Files:** Create `ingest/bundle.py`, `ingest/scan.py`, `tests/ingest/test_bundle.py`

**Interfaces:**

- Produces: `write_bundle(t: Tables, out: Path) -> None` (games with opaque keys, draft, players without box-score columns, precomputed macro and lane-counter aggregates); `Tables.load_bundle(dir) -> Tables`; `scan(paths: list[Path], meta_dir: Path) -> list[Finding]`; CLI `lol-draft bundle`, `lol-draft scan` exiting 1 on any finding. App loads the bundle when `LOL_DRAFT_BUNDLE` is set.

- [ ] **Step 1: Failing tests:** a bundle built from FakeGrid contains none of its game or series IDs; the scanner flags a planted ID in a JSON file and a key named `net_worth`; the app on the bundle answers the board, report and macro routes.

- [ ] **Step 2:** Implement; pass; run `lol-draft bundle && lol-draft scan` on real data; commit `feat(bundle): hosted bundle and licence scanner`.

### Task 18: Docs and pull request

**Files:** Modify `docs/tasks.md`, `docs/jetbrains.md`, `docs/plan.md` (key choices that changed), `.gitignore` (`.cache/`)

- [ ] **Step 1:** Tick the tasks this branch covers; add the rebuild tasks; log the session in `docs/jetbrains.md`.
- [ ] **Step 2:** `uv run prek run --all-files`, `uv run pytest`, `uv run ty check` all clean.
- [ ] **Step 3:** Push and open the pull request with the template's tool boxes ticked; wait for green CI.

______________________________________________________________________

Next, separate plan after the user names its location: the viewer app (draft board, opponent report, Fearless ledger, strength line), plain original visuals, Riot legal notice if icons are shown.
