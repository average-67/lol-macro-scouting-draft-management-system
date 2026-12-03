# Backend rebuild: design

Date: 2026-12-03. Owner: bury7. Status: draft for approval.

## Intent

Rebuild the backend from scratch on the rules the research tested (`docs/knowledge/11-feature-tests.md`, `_staging/14-*.md`, `_staging/15-*.md`). The old backend (`feat/backend-mvp`) is a reference for reading the GRID data only. Coaches get a few strong answers, every number with `x/n`, every prediction walk-forward. A small, separate viewer app follows the backend so the team can look at the output.

## Goals

1. Answers a coach needs before and during a series: the opponent's likely draft (bans, picks by role, first picks), player pools and depth, G1-2 against G3+, the Fearless state after each game, live options at each draft step, a strength line, and a short macro line set.
1. Every number carries `x/n` and its window. Habits are shown against the league rate.
1. Walk-forward only: every function takes `as_of` and reads only games that started before it. A leakage test proves it.
1. An honest replay: the board's hit rates on 2025 and 2026, served as aggregate tables.
1. A hosted build that serves aggregates only: no GRID IDs, no box scores, no raw event fields. A licence scanner fails the build on any ID.

## Non-goals

- No win probability, no draft win %, no Elo, no per-champion or duo win rates, no "ban X and their win rate drops".
- No per-team G4/G5 cells, no per-team G3+ shift verdict.
- No LLM in the product. No Open Access source in this rebuild.
- No ward maps, proximity, first recall, enemy-jungle share, GD@10 or any other untested macro field.
- No changes to `frontend/` (zdtexus owns it).

## Anti-goals

- A habit line that is just the meta, shown as the team's trait.
- A number without its sample, or a rate computed with games after the date it claims to describe.
- "Safe blind", "answers are down, pick it", or any win claim from Fearless coverage.

## Constraints

- GRID data from `STL_DATA_DIR` only; derived tables and the hosted bundle are never committed.
- Python 3.14, FastAPI, Polars. `compression.zstd` for feeds. No DuckDB, no SQLAlchemy.
- IDs are strings. Only `session_valid = True` LoL games count.
- Windows are splits, tournaments, patches and seasons, never day counts.
- English, Riot legal notice wherever champion icons are shown (viewer only).
- Hosting target: Vercel (Python function for the API, static files for the viewer). GitHub Pages cannot run the API, so it can host only the viewer. Cold start must stay short: small bundle, Polars and FastAPI only, tables loaded once per process.

## Approaches

|  | Approach | Trade-off |
| -- | -- | -- |
| **A (chosen)** | Ingest writes a few Parquet tables. Every answer is a pure function of the tables and `as_of`. FastAPI is a thin layer. The replay, the benchmark and the leakage test call the same functions. | Least code; walk-forward by construction; one code path for API and replay. Drops the dao layer and rewrites `backend/AGENTS.md`. |
| B | DuckDB + SQLAlchemy repository, as before. | Fits the old conventions, but `as_of` goes into every query, and a 17,000-step replay through SQL is slow and duplicates logic. |
| C | Precompute everything to static JSON. | Cheapest to host, but the board must answer any draft state. Dropped. |

The user picked A on 2026-12-03 and asked to build everything in one go rather than over 22 days.

## Design

### Package layout (`backend/src/lol_draft/`)

- `ingest/`: `meta.py` (CSVs), `feed.py` (stream one feed, merge partial states into the last full one, apply `!` reversals, output per-game rows), `roles.py` (Maymin rule and per-event vote), `build.py` (writes `.cache/tables/*.parquet`), `bundle.py` (writes the hosted bundle).
- `engine/`: pure functions over a `Tables` object. `tables.py`, `evidence.py`, `window.py`, `strength.py`, `roster.py`, `rules.py` (draft order, Fearless, First Selection), `board.py`, `ledger.py` (Fearless series state), `report.py` (opponent report and habits), `macro.py`, `replay.py`.
- `api/`: `app.py`, `routes.py`, `models.py` (Pydantic contract).
- `cli.py`: `lol-draft ingest | bundle | replay | serve | openapi [--check] | scan`.

Imports point one way: `engine` never imports `api`; `ingest` never imports `engine`.

### Tables (Parquet, written by ingest)

| Table | One row per | Columns (key ones) |
| -- | -- | -- |
| `games` | valid game | game, series, game_number, event, league, split, season, stage, patch, started_at, blue, red, winner, minutes, first_pick_team |
| `draft` | draft step (20 per game, aligned) | game, seq, kind (pick/ban), team, champion (null for a missed ban), phase, role (picks) |
| `players` | player × game | game, team, player, name (trimmed), champion, role, placeholder, net_worth, gold_15, vision_score, wards_cleared |
| `teams` | team × game | game, team, side, dragons, dragons_total, gold_15, jungle_top_start, first_tower, first_herald, first_dragon, first_blood, first_grubs |

Everything the engine reads comes from these four tables plus `meta/teams.csv` names. The hosted bundle replaces `players` box-score columns and the per-game `teams` macro columns with precomputed season aggregates (see Hosted build).

### Ingest rules

- Feeds: `seriesState` is complete only when `includesFullState`; merge partial states by ID; a missing field is not a deletion; `!` reverses an earlier event.
- Draft: `draftActions` of the final state, else the draft events; aligned to the 20-step order, a missed ban becomes a champion-less step (reuse the old `DraftAligner` logic).
- Roles: Maymin's per-game rule (07 item 9; 15-roles-maymin): jungler = most early neutral monsters, support = fewest early minions of the rest, mid = most early minions × time near the map centre, ADC = most time within 1/10 map width of the support in the first 10 minutes, top = the last. Early window = level 2 to level 7, with `unitKills` interpolated between full states. Then a per-player vote per event. Test: the vote reproduces itself; on the real data the agreement figures in 15-roles-maymin are a manual check, not a unit test.
- Placeholder: `placeholder = name matches (?i)test`. Placeholders are dropped from player-level outputs (rosters, pools, report players); their team drafts stay. `LECTest1` is not mapped to anyone.
- Names are trimmed (`"Loki "` → `"Loki"`).
- Jungle start side: jungler position nearest 95 s within 75-115 s; top half = y > x.
- Gold at 15: last net worth at clock ≤ 900 s; dropped when that value is before 14:00.
- Wards cleared: team `unitKills` `ward` count at the last full state; minutes from the game clock; games under 10:00 dropped from macro.

### Shared objects

- `Rate {x, n, label}` where `label = "x/n <unit>"`. Every number in the contract is a `Rate` or carries one.
- `Window {patches, leagues, games, up_to}`: the board window is the current and previous patch over all leagues, games strictly before `as_of`. Thin warning when `games < 15`.
- `Line {text, rate, baseline: Rate | None, lift, kind: habit | meta | description, held: repeats | new | faded | None}`: verdict text comes from templates in the backend, so wording is unit-tested.
- `Tables.before(as_of)`: the only way the engine sees games. Leakage test: change every game after `as_of` (champions, winners) and assert the output is unchanged.

### Strength line (S1, 14-strength)

Season win records from games before `as_of`. Both teams need 10+ season games, else `too_few_games`. No shared league that season → `no_shared_league`. Gap < 15 points → "close", ≥ 15 → "clear edge". Show both records as `x/n` and the word's track record, computed walk-forward from earlier games with the same rule (reference values 398/677 and 431/578). No probability, no rating, no rank.

### Roster (R1-R5, 14-continuity)

- Current roster: per role, the player in the team's latest game (placeholders excluded). Optional lineup override.
- Pool: the player's season games; thin when < 10 games ("pool from n games; most of their picks will be outside it").
- Report lists substitutes as "also played (n games)".
- `kept k/5`: core five of the previous tournament (most games) against the current core five. With `k ≤ 3`: drop the "repeats" label and mark last tournament's ban habits "roster changed: may not carry over".
- Split-start note when the latest game is from an earlier split than the window.

### Draft rules and First Selection (02 §6, M7)

- 20-step order; hard Fearless: a champion picked in any earlier game of the series is locked for both teams; bans do not carry over; no game-5 reset.
- First Selection: games 2+ = loser of the previous game. Game 1 holder is an input. Prefill: for playoffs, the Final and the Promotion tournament, suggest the higher seed, taken as the better regular-season record in the event (marked "suggested", the coach can change it). Never inferred from GRID team order.
- The holder chooses side or pick order; the other team takes the other choice. Side and first pick are two fields.

### Draft board (B1-B4, 14-borda, 14-banmeta)

Input: two teams, the series so far (earlier games' drafts and winners), the current game's steps, game-1 holder and choices. Output: series state (locks, open champions, next step), pools per player with remaining comfort, likely picks per open role, and options for the next step.

- Likely list: pick counts by role, current and previous patch, all leagues, games strictly before `as_of`. Label `"x/n games on patches A-B, all leagues"`.
- Ban meta and meta presence: the same pooled window.
- Options: tag-weighted candidates. Tags as in the old board: comfort (own open-role pool, 3+ games), deny (enemy open-role comfort), meta (pooled presence share, top 15), counter (lane answers to their picks, 3+ times), protect (bans: answers to our picks), habit (the team's own picks or bans, last two patches), likely (share of the likely counts over the open roles: ours for picks, theirs for bans). Weights fitted on 2025: picks `comfort 0.1, deny 0, meta 10, counter 40, habit 4, likely 300`; bans `deny 0.25, meta 10, protect 10, habit 10, likely 100`.
- Pick order: Borda merge of the weighted list and the likely list (each top 12, missing rank = 12, ties to the weighted list). The replay checks this combination against the weighted list alone and plain Borda on 2025 before it ships; the order that wins on 2025 ships, and the doc records all three on 2025 and 2026.
- Tags stay as reasons. Cold-start flag when the team has < 5 earlier season games.
- Honest hit rate from the replay, shown with the options.

### Fearless ledger (F1-F5, 14-shortage, 15-answers-left)

Per series after each completed game, and during a game:

- Burned champions, open champions, ban streak ended (banned by the team in each of the last 2 games, not locked, not banned now) with its baseline: "80% of 728 vs 67% for champions this contested".
- Comfort picks left per player (comfort = 3+ games in the same league-season before the series), with the league band ("0 left: 42.6% of picks new on stage") and the forecast-error line.
- Coverage: Kuhn matching of players × remaining games to open comfort champions; slots filled of total, who is short. At most one games-2+ sentence ("In games 2+, the side with fewer uncovered slots won 277/458 (60%), about 4 points more than form predicts"). No win claim for games 3+.
- Answers left (draft state only): lane counters by gold at 15 (+250 gold shrunk with 5 pseudo-games, 3+ meetings, walk-forward), gone and open, each with its own `x/n`. "No known counter (too few games)" otherwise. Never "safe".
- New on stage summary for completed games ("4 of 5 expected"), beside the league rate by game number.

### Opponent report (H1-H5, G1-G7, 14-identity, 14-continuity)

- Game-1 sheet: bans ranked by pooled league ban rate (phase-1 rate for steps 1-6) + 0.2 × opponent ban rate this split + 0.3 × summed share of our five players' games on the champion; 10 rows, top 5 marked. Picks: 3 per opponent player by role meta share, with the player's own `x/n`. First picks: 3 by league first-pick share, ties by the team's own.
- Habits: lead with the meta. A team habit needs `is_habit(x, n)` (n ≥ 5, Wilson low ≥ 0.5) and lift ≥ 0.15 over the same-window league "when available" rate; others get "the league does this too (L%)". Any expected value = league + n/(n+k)·lift with fixed k = 150. Identity and blind lines are descriptions only. No "avoids" line.
- `held_up` as a label only: repeats / new / faded; dropped when `kept ≤ 3`.
- G1-2 vs G3+ presence from all games with when-open denominators, beside the league's bucket values.
- First Selection habits in games 2+: "As previous loser, [team] ended on red x/n, with first pick y/n", with the league reference.
- Target bans head-to-head: history only.

### Macro (M1-M8, 14-wards)

Season to date, reset at the off-season, each shrunk toward the league × split mean:

- Jungle start side: league × split top-half rate on the team's map side, plus the jungler's season `x/n`; a verdict word only with BH q < 0.05 and 15+ games.
- Dragon share (k 20), GD@15 (k 12; word only when the shrunk gap > 500 gold with 10+ games), vision per minute excess (k 22), wards cleared per minute (k 19, against the league × event mean; "ward placement is not in the data").
- Objective firsts as league context per league × season with `x/n` ("first grubs no longer tracks winning in 2026").
- Side facts per league × season; one pooled blue fact.

### Win gate

`/api/draft/win-gate` stays public, without game IDs: walk-forward accuracy of the season-record favourite against season record plus a draft term, by season, as `x/n`. It is the honest answer to "live win %".

### Replay and benchmark (B3-B5)

`lol-draft replay --season 2025|2026` replays every pick and ban step with `as_of` = the game's start, and writes aggregate tables (top-k hit rates by list, season, game bucket and pick number, with `x/n` and Wilson intervals). No IDs in the output. `/api/benchmark` serves the latest tables; `docs/benchmark.md` holds the same table.

### API (contract regenerated into `contract/openapi.json`)

| Route | Answer |
| -- | -- |
| `GET /api/health` | data loaded, counts, data window |
| `GET /api/teams` | teams per season and event |
| `GET /api/champions` | names and icon keys |
| `GET /api/strength?team&opponent` | strength line |
| `GET /api/report/{team}?opponent` | opponent report and game-1 sheet |
| `GET /api/macro/{team}` | macro lines |
| `POST /api/draft/board` | board for a draft state |
| `POST /api/series/ledger` | Fearless ledger for a series state |
| `GET /api/series?team` | past series labelled by date, opponent and game number, keyed without GRID IDs |
| `GET /api/draft/win-gate` | gate report |
| `GET /api/benchmark` | replay tables |

Teams and players are addressed by name slug, never by GRID ID. Past series by `date-teamA-teamB` keys.

### Hosted build

`lol-draft bundle` writes a slim Parquet bundle: `games` without GRID IDs (opaque keys), `draft`, `players` with names, roles and champions only, and precomputed season aggregates for macro and lane counters. `lol-draft scan` checks the bundle and a set of recorded API responses against every GRID game and series ID in `meta/`, plus UUID shapes and key names, and fails on any hit. The app loads the bundle when `LOL_DRAFT_BUNDLE` is set. Deployment itself (Vercel project, secrets, password gate) is out of this plan.

### Docs and process

- One branch `feat/backend-v2` from `main` (after PR #3 is merged), commits grouped by phase, one pull request kept green on CI at each phase end; commit messages `type(scope): summary` with `Assisted-by: Claude Code` trailers.
- `backend/AGENTS.md` rewritten for the new layout in the first pull request.
- `docs/tasks.md` and `docs/jetbrains.md` kept current; `docs/knowledge/` stays uncommitted unless the user says otherwise.

## Left to the builder

Exact Pydantic field names, template wording within the rules above, module splits inside `engine/`, test fixtures (synthetic GRID-shaped data built in code, never the real data).
