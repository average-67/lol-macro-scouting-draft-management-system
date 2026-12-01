# Plan

How we build it, derived from `docs/requirements.md` and the evidence in `docs/research.md`. Changes go through a pull request.

## Product

One workspace for a whole Fearless series. A coach picks the opponent the day before a match and leaves with a plan for every game: what the opponent picks and bans, what each player will have left by Game 4, how they play the map, and what Cloud9 can do about it.

It answers the two questions the judges ask:

- "What pick/ban tendencies repeat most often for this opponent?" The opponent dossier.
- "How does the opponent's draft strategy shift in a Fearless Draft Game 3, 4, or 5 scenario?" The shift view and the remaining-pool board.

Four screens, used in order:

1. **Opponent dossier.** Draft habits by pick-order slot and ban phase, per-player pools, and how Game 1 differs from Game 3 and later, each shown against the league baseline.
1. **Series plan.** The side or pick-order choice, which champions to spend early or save, and projected pools for Games 4 and 5.
1. **Draft board.** The Fearless organizer: tracks a live or mock series, enforces the rules, and shows remaining pools and likely picks. A macro panel follows the champions that are locked.
1. **Match sheet.** The plan on one printable page, the only form allowed on stage.

The same views work with Cloud9 as the target, as a self-scout.

## Key choices

- **Evidence, not prediction.** Every figure is a count with its sample (`x/n games`) and links to the games behind it. Research showed that draft-only win prediction, win-rate-drop claims and a fitted next-pick model do not beat simple baselines on this data, so none of them is a headline feature.
- **Options, not answers.** Suggestions list several choices with reason tags (meta, comfort, deny, flex) and what each sets up. The tool never labels a draft good or bad from its result and never explains why a team drafted something.
- **Pick order is separate from side.** In 2026 first pick is on red in over half the games. Slots are keyed on first-pick and second-pick team; side is its own field.
- **Banned and locked look different.** Coaches confuse them under pressure. A champion banned last game is open again; a picked one is gone for the series.
- **Macro is tied to the draft.** Map habits are split by side and by jungle champion, so the panel changes as picks lock.
- **Stack.** Python 3.15 with uv, FastAPI, one DuckDB file in `.cache/` (no Parquet) and Polars (no pandas); a React frontend that generates its API client from `contract/openapi.json`. One language per side, one dataframe library, and no database server.
- **One batch ingest.** The whole LoL corpus parses in about 30 seconds, so ingestion reads every feed once and writes aggregate tables. There is no on-demand feed parsing.
- **Two sources, one shape.** The GRID starter files give drafts, results and all macro data. GRID Open Access is an optional second source for drafts and results from newer series and other leagues. Every row records its source so either can be removed.
- **Hosted demo.** One container on a host that does not sleep: FastAPI serves the API and the built frontend, with aggregated tables only, never raw GRID data. The demo is password-protected and the image stays private, because the image contains the derived database.
- **Visuals.** Champion square icons from Data Dragon, next to the champion's name, with Riot's legal notice in the footer; coaches say seeing the champions helps them think. No other Riot art: the map is a self-drawn schematic, and the look does not imitate the game client.

## Approach

Ingest starts from `lol/series.csv` and the metadata CSVs. Only games with `session_valid = True` count; IDs stay strings; `game_number` orders a series. Feeds are streamed, partial states are merged into the last full state by ID, and reversal events are applied. Where a valid game has no final state, rosters and pick/ban events fill in.

The data has no roles and no ward events, so three fields are derived and labelled as derived wherever they appear:

- **Role**: most jungle CS is the jungler, lanes come from early position, and a per-player majority vote per split settles lane swaps.
- **Control-ward placement**: a Control Ward leaving a player's inventory, at that player's position. Trinket wards cannot be recovered.
- **Jungle route**: the jungler's position at the level-2 and level-3 events matched to the nearest camp. This is keyed on events, not clock time, because camp timers changed between seasons.

Draft rules follow the 2026 rulebooks: the 20-step order relative to the first-pick team, hard Fearless across the series, bans that do not carry over, the four-way choice (blue, red, first pick, second pick) with a configurable holder per game, empty and wasted bans, per-game lineups, a manual disabled-champion list, and voiding a remade game.

Pick and ban rates use "when available" as the denominator: games where the champion was neither banned nor already locked. Small samples are pulled toward the team's or league's baseline, and anything under a minimum sample is hidden or marked low-evidence. "Likely picks" is the list of what the open roles have picked recently, filtered to what is legal, shown with its measured hit rate.

Database writes happen only in ingestion and SQL lives in the DAO layer; Polars DataFrames pass between processing steps. Services hold analysis and draft rules, Pydantic schemas define responses, and routes expose services. Tests use synthetic GRID-shaped fixtures, never the licensed data. Nothing fitted on the data is committed; any fitted value is computed at build time.

Re-planning between games has about five minutes before the choice is due, so the board must update instantly from local state.

JetBrains evidence is captured as the work happens: shared run configurations, HTTP Client requests per endpoint, SQL consoles for the analysis queries, `.junie/` rules and skills, and a row in `docs/jetbrains.md` for each agent session.

## Phases

### 1. Core: dossier and board

Ingest, derived roles, the opponent dossier with the shift view and player pools, and the Fearless draft board with the full rule set, remaining pools and rule-based suggestions. Self-scout comes with it at no extra cost.

**Requirements covered:** Draft Tendency Analysis & Recommendations; Modular Draft Organizer (Fearless Draft ready); both questions under What Judges Look For.

### 2. Macro context

The team macro table (first objectives, gold difference at 10 and 15, first objective priority), jungle route and proximity by side and jungle champion, early gank zones, and the control-ward map, shown beside the dossier and filtered by the board.

**Requirements covered:** Supporting Macro Context.

### 3. Series plan and insights

The side or pick-order adviser, the spend-or-save view, and "How to Win" cards. A card states what is countable: how often they pick a champion when it is available, their record on it, what they pick when it is gone, how many answers and comfort picks remain, and what it costs Cloud9. Each card carries an evidence grade. Ban-intent, telegraph, paired-ban, spent-counter and out-ban views come from the same tables, as does the priority list per game number. A lane-trade note flags a lane the draft expects to be behind at 15 minutes; research found ranged pairings win lane and melee pairings win later, with no difference in results. The match sheet prints the result.

**Requirements covered:** Data-backed "How to Win" insights; Cloud9-specific draft strategies.

### 4. Optional extensions

In order, each only if the previous phases are done:

1. Open Access ingest for newer series and other leagues. Its terms allow building a product and displaying the data, with conditions: the required attribution and notices, no export or bulk form, counts and aggregates only (no fitting, evaluating or benchmarking a model on it), and no passing its responses to AI tools unless on a qualifying paid plan. See `docs/requirements.md`.
1. Likely-picks list on the board with its published hit rate.
1. A win range on the board, shown only if a walk-forward test beats team strength plus side. Research suggests it will not.

**Requirements covered:** Live draft win-rate impact (item 3), where evidence supports it.

### 5. Release and submission

Package the hosted demo, write the methodology and tool descriptions, record a video under three minutes, and prepare `AI_SHOWCASE.md` from `docs/jetbrains.md`. Keep the demo online through 2027-02-03.

**Requirements covered:** What to Submit; all five Judging Criteria.

## Out of scope

- Language-model chat or generated prose in the product.
- A trained pick-prediction or win-prediction model as a feature.
- Lane counter-pick statistics; the samples are too thin.
- Real-time multi-user editing.
- Displayed rating scores for teams or players.
