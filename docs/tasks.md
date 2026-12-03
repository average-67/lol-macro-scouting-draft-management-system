# Tasks

Tasks follow the five phases in [`plan.md`](plan.md). Each numbered task is scoped to one pull request and has a testable completion condition using synthetic fixtures for tests only; demos, screenshots, and video use real aggregated results, never raw GRID data. Check a task only when its completion condition is met and tested. Each phase ends at a review checkpoint.

## Backend v2: rebuild from the tested rules

The backend was rebuilt from `docs/superpowers/specs/2026-12-03-backend-rebuild-design.md` and its plan. It replaces the backend side of tasks 1.1-1.6, 1.8-1.10, 2.1, 2.5, 3.1, 3.2, 4.3 and 4.4 where their done-conditions name the old design (DuckDB, DAOs, supporting-game links); those stay open until the frontend covers them.

- [x] B.1 Evidence primitives: `x/n` rates, Wilson, shrinkage, habit lines with league baseline and lift gate.
- [x] B.2 Synthetic GRID fixtures (`tests/support/grid.py`) and metadata ingest.
- [x] B.3 Feed parser: partial-state merge, reversals, aligned 20-step drafts, gold at 15, firsts, jungle start.
- [x] B.4 Roles: Maymin's per-game rule and a per-player vote per event.
- [x] B.5 Parquet tables and `lol-draft ingest`.
- [x] B.6 Strength line: season records, fixed 15-point cut-off, 10-game floor.
- [x] B.7 Roster: latest-game rule, roster kept k/5, thin pools.
- [x] B.8 Draft rules: 20-step order, hard Fearless, First Selection, game-1 holder suggestion.
- [x] B.9 Board window: current and previous patch, all leagues; likely list.
- [x] B.10 Draft board: tag-weighted options with the fitted likely tag.
- [x] B.11 Fearless ledger: comfort left, coverage, ban streaks, new on stage, answers left.
- [x] B.12 Opponent report: habits with league baselines, G1-2 vs G3+, First Selection, game-1 sheet.
- [x] B.13 Macro: shrunk dragon share, GD@15, vision, wards cleared, start side, firsts, side facts.
- [x] B.14 Win gate without game IDs.
- [x] B.15 Walk-forward replay, leakage test, [benchmark](benchmark.md).
- [x] B.16 API routes by team slug and the regenerated contract.
- [x] B.17 Hosted bundle and licence scanner.
- [x] B.18 Docs and pull request.

## Phase 1 — Core: dossier and board

### Requirements covered

Plan §1: opponent dossier and self-scout, draft shift and player pools, Fearless Draft board and remaining pools, and rule-based draft suggestions.

- [ ] 1.1 Normalize starter metadata and drafts (backend): done when synthetic CSV fixtures verify string IDs, `session_valid = True` filtering, `game_number` ordering, roster membership, draft-action normalization, and a non-null source column on every row, including games without final-state rows (plan §1).
- [ ] 1.2 Batch-parse series feeds (backend): done when synthetic compressed-feed fixtures verify one-pass streaming, full/partial `seriesState` merging by ID without treating missing fields as deletions, reversal handling, and no on-demand feed reads (plan §1).
- [ ] 1.3 Derive player roles (backend): done when synthetic final-state fixtures verify jungle-CS assignment, early-position lane assignment, and per-player split majority handling of lane swaps; responses identify roles as derived (plan §1).
- [ ] 1.4 Store queryable aggregates (backend): done when a synthetic end-to-end ingest verifies writes occur only during ingestion to the single DuckDB cache, SQL is confined to DAOs, Polars is used between processing stages, raw feeds are not persisted or committed, and fitted values are computed at build time rather than committed (plan §1).
- [ ] 1.5 Expose opponent and self-scout dossier data (backend): done when synthetic games verify pick/ban habits by pick-order slot and ban phase including bans aimed at Cloud9, player champion pools with games/record/recency and distinct-champion pool width against the league, flex use and per-role credibility with games per role, Game 1/Game 2/Game 3+ comfort/top-20/first-time shifts, first-time picks with no prior games and their win rate versus picks with three-or-more prior games, avoided meta champions when available, final-pick role habits flagged when unusual, league baselines beside each figure, opponent-strength context for every record, and supporting-game links in typed responses for opponents and Cloud9 (plan §1; research §2, §4 Draft/Series/Player, §5).
- [ ] 1.6 Calculate availability-aware evidence (backend): done when synthetic drafts verify pick/ban denominators exclude unavailable champions, small samples shrink toward the team or league baseline, below-threshold evidence is hidden or labelled low-evidence, and every rate carries its `x/n games` count (plan §1).
- [ ] 1.7 Build the opponent dossier and self-scout view (frontend): done when synthetic API fixtures let a coach select an opponent or Cloud9 and inspect slot/ban habits, bans aimed at Cloud9, player champions with games/record/recency and pool width, flex credibility with games per role, first-time and game-number shifts, avoided champions, final-pick roles flagged when unusual, league baselines beside each figure, opponent-strength context, `x/n games`, and source-game links (plan §1; research §2, §4 Draft/Series/Player, §5).
- [ ] 1.8 Implement the 20-action draft and choice rules (backend): done when synthetic draft sequences verify the exact 2026 ban/pick order relative to first-pick team, side is separate from first/second pick, the four-way choice assigns the opponent the other dimension, Game 1 holder configuration (including a holder choosing both dimensions where configured), and previous-loser choice from Game 2 (plan §1).
- [ ] 1.9 Enforce series-level Fearless and game edge cases (backend): done when synthetic series verify 10 new champion locks per completed game across both teams while bans reset, missed bans are lost, bans on locked champions are wasted, competition-specific wrong-ban correction is configurable, trades and per-game substitute lineups work, release-patch restricted and manually disabled champions are excluded, and voided remakes release their picks (plan §1).
- [ ] 1.10 Generate explainable draft options (backend): done when synthetic pools produce multiple choices with meta, comfort, deny, or flex reason tags and setup context, distinguish banned from series-locked champions, and never label a draft good/bad or claim why a team drafted it (plan §1; research §5).
- [ ] 1.11 Build the local-state Fearless draft board (frontend): done when synthetic action fixtures verify instant board updates, the 20-action sequence, choice controls and configured decision deadlines (Game 1 by 5:00 pm the prior day, later choices within about 5 minutes after a game, and 12–13 minutes between games), per-game lineups, each player's remaining pools on both teams after every action, three champion states (series-locked, banned this game, open again), usual answers already locked as spent counters, bans no longer needed as freed bans, each role's remaining options against bans still to come, the player forced to blind and safe picks at pick four, multiple suggestions, and visually distinct banned versus locked champions (plan §1; research §4 Series, §5, §6).
- [ ] 1.12 Apply evidence and Riot presentation safeguards (frontend): done when synthetic view tests show `x/n games` and supporting-game links for every numeric coaching result, use coach vocabulary from research Appendix B, display the exact Riot non-endorsement notice and the exact conditional Data Dragon asset notice in the footer, and avoid unapproved Riot/team logos, maps, art, sounds, copied game-client styling, official-affiliation branding, MMR/Elo calculations, displayed ratings, betting, and gambling (plan §1; research Appendix B; requirements §Riot IP, data and assets).
- [ ] 1.13 Show champion square icons (frontend): done when synthetic view fixtures verify Data Dragon champion square icons appear beside champion names, with the conditional asset notice covered by 1.12 (plan §1; requirements §Riot IP, data and assets).
- [ ] 1.14 Share IDE run configurations (backend): done when project run configurations are committed under `.run/` or `.idea/runConfigurations/`, contain no secrets or machine-specific absolute paths, and launch against synthetic data (plan §1).
- [ ] 1.15 Add HTTP Client requests (backend): done when `backend/http/` contains one runnable request per API endpoint plus a shared environment template, and synthetic responses are reproducible without committing credentials or response history (plan §1).
- [ ] 1.16 Add DuckDB query consoles (backend): done when `backend/sql/` contains the analysis queries and documented DuckDB data-source setup, verified against synthetic aggregate tables with no data-source file or absolute path committed (plan §1).
- [ ] 1.17 Capture Junie project evidence (backend): done when committed `.junie/` contains project rules, one useful skill, and one command that runs against synthetic data, with no secrets or licensed data (plan §1).
- [ ] 1.18 Checkpoint — core review (frontend): done when a coach completes opponent scouting or self-scout and a mock Fearless series through the board using synthetic fixtures, with all API tests passing and no licensed data in test or tracked artifacts (plan §1).

## Phase 2 — Macro context

### Requirements covered

Plan §2: team macro table, jungle routes and proximity, early gank zones, inferred control-ward map, and draft-linked macro context.

- [ ] 2.1 Aggregate team macro context (backend): done when synthetic event/state fixtures verify first blood, tower, dragon, herald and baron rates/times, first tower lane, team and lane-opponent gold differences at 10 and 15 minutes, conversion when ahead at 15, whether dragon or grubs come first, completed items per carry at dragon/herald/baron times, and the lane behind in losses, all with valid-game denominators and `x/n games` counts (plan §2; research §4 Objectives/Player, Appendix A).
- [ ] 2.2 Derive jungle routes and proximity (backend): done when synthetic position and level-up fixtures map level-2/3 locations to nearest camps using the Appendix C coordinates, calculate role-pair proximity as the share of 3:00–14:00 within 2,000 units by side and jungle champion, and identify bot carries left isolated without relying on fixed clock windows for jungle-route events (plan §2; research §4 Early game, Appendix C).
- [ ] 2.3 Derive early gank zones and jungle behavior (backend): done when synthetic event/position fixtures verify jungler-involved kills before 8:00 by zone, the jungler's share of 1:30–6:00 spent deep in the enemy half, and each role's first recall after 1:40, with sample sizes and no unsupported player-role claims (plan §2; research §4 Early game).
- [ ] 2.4 Infer control-ward placements (backend): done when synthetic inventory/event fixtures identify Control Ward losses at player positions, label the result as inferred, exclude trinket-ward claims, and provide counts and denominators (plan §2).
- [ ] 2.5 Expose draft-filtered macro summaries (backend): done when synthetic requests verify side and jungle-champion filters and the macro panel's response changes with the board's locked champions across objective/economy, lane, route, proximity, early-game, and inferred-ward summaries, while retaining sample sizes (plan §2; research §4 Early game/Objectives/Player/Vision).
- [ ] 2.6 Show the macro panel and map (frontend): done when synthetic responses render objective rates and first-tower lane, lane gold, objective item counts and loss patterns, route, role proximity/carry isolation, gank zones, enemy-jungle time, first recalls, and inferred control-ward locations beside the dossier on an original self-drawn schematic, filtered by locked picks and labelled with sample sizes (plan §2; research §4 Early game/Objectives/Player/Vision).
- [ ] 2.7 Checkpoint — macro review (frontend): done when synthetic end-to-end tests confirm draft-linked macro views and all inferred metrics are labelled with supporting sample sizes (plan §2).

## Phase 3 — Series plan and insights

### Requirements covered

Plan §3: choice adviser, spend-or-save projections, evidence-graded strategy insights, priority list, lane-trade note, and printable match sheet.

- [ ] 3.1 Advise side and pick order (backend): done when synthetic series verify distinct blue/red versus first/second-pick choices, configured Game 1 choice holders, previous-loser choice rules, the holder's choices after wins and losses by game number, and multiple evidence-labelled options showing what each choice buys with the champions still open rather than a single prescribed answer (plan §3; research §4 Series).
- [ ] 3.2 Project spend-or-save pools (backend): done when synthetic series project each player's remaining legal comfort/options for Games 4 and 5 under hard Fearless and show the champion cost to each team of spending or saving it now (plan §3; research §4 Series).
- [ ] 3.3 Build evidence-graded How to Win cards (backend): done when synthetic data verifies availability-based pick rate, champion record, picks when unavailable, remaining answers and comfort picks, Cloud9 cost, evidence grade, and no causal win-rate-drop claim (plan §3).
- [ ] 3.4 Calculate draft strategy views (backend): done when synthetic drafts verify ban intent where bans remove counters to a champion then picked, telegraph, opposite-team paired bans above chance, spent counters, out-banned roles, champion priority by game number, and remaining bot-lane pairings with a split-the-duo option, from shared aggregate tables with evidence counts (plan §3; research §4 Draft/Series, §5).
- [ ] 3.5 Add the lane-trade note (backend): done when synthetic champion-tag fixtures exercise a clearly labelled heuristic for a lane expected behind at 15 minutes, disclose that attack type comes from Meraki champion data, distinguish the heuristic from match results, and expose no lane counter-pick statistics (plan §3).
- [ ] 3.6 Expose series-planning APIs (backend): done when synthetic requests cover choice advice and history, projected pools, insight cards, strategy views, and lane-trade notes through typed schemas with sample sizes and regenerated OpenAPI contract (plan §3; research §4 Series).
- [ ] 3.7 Build the series-plan view (frontend): done when synthetic API fixtures let a coach compare side/pick-order options, review choice history after wins and losses by game number, and inspect spend-or-save projections for Games 4 and 5 with evidence and pool changes (plan §3; research §4 Series).
- [ ] 3.8 Present insights and strategy options (frontend): done when synthetic fixtures render How to Win cards, ban-intent/telegraph/paired-ban/spent-counter/out-ban views, bot-lane pairings with a split-the-duo option, and game-number priorities as multiple evidence-graded choices with `x/n games` (plan §3; research §4 Draft/Series, Appendix B).
- [ ] 3.9 Print the match sheet (frontend): done when synthetic series data renders as a readable one-page print view containing the series plan, remaining pools, a notes area, evidence and sample sizes, can be removed after the draft, and is suitable as the only on-stage form (plan §3; research §6).
- [ ] 3.10 Persist per-opponent coach notes (backend): done when synthetic API tests create, read, update, and clear free-text notes scoped to an opponent for scrims, comfort, or form as defined in the Coach notes row of `docs/plan.md` Feature catalogue, with no cross-opponent leakage (plan §3; research §5).
- [ ] 3.11 Edit coach notes in the series plan (frontend): done when synthetic API fixtures let a coach enter, revise, and clear opponent-specific notes as defined in the Coach notes row of `docs/plan.md` Feature catalogue, confirm they persist after reload, and keep them distinct from feed-derived facts (plan §3; research §5).
- [ ] 3.12 Checkpoint — series-plan review (frontend): done when synthetic end-to-end tests cover adviser, projected pools, evidence cards, strategy views, coach notes, and print output without adding unsupported outcome claims (plan §3).

## Phase 4 — Optional extensions

### Requirements covered

Plan §4: optional Open Access source, likely-pick hit rates, and a gated win range, in the stated order and only after Phases 1–3 are complete.

- [ ] 4.1 Ingest optional GRID Open Access data (backend): done when synthetic API-response fixtures verify newer-series ingestion into the shared row shape with source identity, API-key configuration outside version control, rate-limit handling, and no raw/bulk export or model fitting/evaluation on this source (plan §4).
- [ ] 4.2 Show Open Access attribution and restrictions (frontend): done when synthetic responses activate the exact `Official Riot Esports Data powered by GRID` attribution with the provided GRID logo form and adjacent exact notice (`[Product] and any product on it are not endorsed or sponsored by Riot Games or GRID.`), and raw or bulk data is never exposed or exported (plan §4; requirements §Riot IP, data and assets).
- [ ] 4.3 Add the legal likely-picks list (backend): done when synthetic recent-draft fixtures calculate and publish a measured hit rate for open roles over the last 45 days, excluding locked, banned, and picked champions and showing `x/n games` (plan §4).
- [ ] 4.4 Gate the optional win range (backend): done when synthetic time-ordered fixtures test walk-forward comparison against team strength plus side and both gate outcomes, the board exposes a range only when the comparison beats that baseline with adequate evidence, and otherwise records a no-go with no fitted model artifact (plan §4).
- [ ] 4.5 Show optional draft extensions (frontend): done when synthetic fixtures display likely picks with their measured hit rates and show or withhold the optional win range according to the tested evidence gate (plan §4).
- [ ] 4.6 Checkpoint — optional-extension review (frontend): done when the Open Access path, attribution/restrictions, likely-pick rates and win-range gate pass synthetic tests, with Phases 1–3 already reviewed (plan §4).

## Phase 5 — Release and submission

### Requirements covered

Plan §5: hosted demo, methodology and tool descriptions, evidence artifacts, demo video, AI workflow story, and availability through 2027-02-03.

- [ ] 5.1 Package the hosted application (backend): done when synthetic aggregate fixtures build and smoke-test one container serving FastAPI and the production frontend, while the hosted demo uses real aggregated results only for LYON (or Karmine Corp if Open Access is available); the data directory is configurable, raw GRID data is absent from the image, and the private image runs on a host that stays awake (plan §5; Presentation).
- [ ] 5.2 Secure and verify the hosted demo (backend): done when synthetic integration tests verify password protection, authenticated coach workflows, aggregate-only responses, and no public database/raw-data download route (plan §5).
- [ ] 5.3 Document setup, data handling, and public source (backend): done when a clean synthetic-data setup follows the documented commands, GRID/Open Access inputs and retention limits are clear, external sources are disclosed, and the root open-source license is present for the public repository (plan §5).
- [ ] 5.4 Prepare methodology and tool descriptions (frontend): done when public feature and methodology descriptions explain the coaching workflow, report all three tests from research §3 including the simple-list next-pick baseline, accurately describe each JetBrains tool's contribution, and are verified against synthetic app behavior and committed evidence paths (plan §5; Presentation; research §3).
- [ ] 5.5 Prepare the AI workflow story (frontend): done when `AI_SHOWCASE.md` covers the problem and team split, tool roles, plan-to-review loop, a feature, a bug, an agent mistake and its correction, metrics, concrete JetBrains feedback, and an index of evidence paths verified against synthetic workflow evidence (plan §5).
- [ ] 5.6 Record agent-session evidence (backend): done when each agent session has a `docs/jetbrains.md` row and stats screenshot under `docs/img/`, with screenshots showing real aggregated results only, never raw GRID data or secrets (plan §5).
- [ ] 5.7 Capture Air review evidence (frontend): done when Air review screenshots under `docs/img/` document the review and show real aggregated results only, never raw GRID data or secrets (plan §5).
- [ ] 5.8 Publish the demo video (frontend): done when a public video under three minutes tells the coach's problem in their own words and follows the day-before LYON dossier, series plan, live Fearless board with shrinking pools, draft-filtered macro panel, and printable match sheet using real aggregated results only, never raw GRID data, and contains no unpermitted third-party trademarks, logos, copyrighted material, or music (plan §5; Presentation; research §5).
- [ ] 5.9 Checkpoint — release review (frontend): done when synthetic-fixture tests pass for the public demo workflow and the public repository, license, methodology, evidence links, protected demo, submission links, and video using real aggregated results only (never raw GRID data) are checked, with demo availability through 2027-02-03 confirmed (plan §5).
