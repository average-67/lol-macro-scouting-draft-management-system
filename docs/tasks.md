# Tasks

Tasks follow the five phases in [`plan.md`](plan.md). Each numbered task is scoped to one pull request and has a testable completion condition using synthetic fixtures for tests only; demos, screenshots, and video use real aggregated results, never raw GRID data. Check a task only when its completion condition is met and tested. Each phase ends at a review checkpoint.

## Phase 1 — Core: dossier and board

### Requirements covered

Plan §1: opponent dossier and self-scout, draft shift and player pools, Fearless Draft board and remaining pools, and rule-based draft suggestions.

- [ ] 1.1 Normalize starter metadata and drafts (backend): done when synthetic CSV fixtures verify string IDs, `session_valid = True` filtering, `game_number` ordering, roster membership, draft-action normalization, and a non-null source column on every row, including games without final-state rows (plan §1).
- [ ] 1.2 Batch-parse series feeds (backend): done when synthetic compressed-feed fixtures verify one-pass streaming, full/partial `seriesState` merging by ID without treating missing fields as deletions, reversal handling, and no on-demand feed reads (plan §1).
- [ ] 1.3 Derive player roles (backend): done when synthetic final-state fixtures verify jungle-CS assignment, early-position lane assignment, and per-player split majority handling of lane swaps; responses identify roles as derived (plan §1).
- [ ] 1.4 Store queryable aggregates (backend): done when a synthetic end-to-end ingest verifies writes occur only during ingestion to the single DuckDB cache, SQL is confined to DAOs, Polars is used between processing stages, raw feeds are not persisted or committed, and fitted values are computed at build time rather than committed (plan §1).
- [ ] 1.5 Expose opponent and self-scout dossier data (backend): done when synthetic games verify pick/ban habits by pick-order slot and ban phase, player champion pools, Game 1 versus Game 3+ shifts, league baselines, and links to supporting games in typed API responses (plan §1).
- [ ] 1.6 Calculate availability-aware evidence (backend): done when synthetic drafts verify pick/ban denominators exclude unavailable champions, small samples shrink toward the team or league baseline, below-threshold evidence is hidden or labelled low-evidence, and every rate carries its `x/n games` count (plan §1).
- [ ] 1.7 Build the opponent dossier and self-scout view (frontend): done when synthetic API fixtures let a coach select an opponent or Cloud9 and inspect slot/ban habits, player pools, Game 1-to-3+ shifts, league comparisons, sample sizes, and source-game links (plan §1).
- [ ] 1.8 Implement the 20-action draft and choice rules (backend): done when synthetic draft sequences verify the exact 2026 ban/pick order relative to first-pick team, side is separate from first/second pick, the four-way choice assigns the opponent the other dimension, Game 1 holder configuration (including a holder choosing both dimensions where configured), and previous-loser choice from Game 2 (plan §1).
- [ ] 1.9 Enforce series-level Fearless and game edge cases (backend): done when synthetic series verify 10 new champion locks per completed game across both teams while bans reset, missed bans are lost, bans on locked champions are wasted, competition-specific wrong-ban correction is configurable, trades and per-game substitute lineups work, release-patch restricted and manually disabled champions are excluded, and voided remakes release their picks (plan §1).
- [ ] 1.10 Generate explainable draft options (backend): done when synthetic pools produce multiple choices with meta, comfort, deny, or flex reason tags and setup context, distinguish banned from series-locked champions, and never label a draft good/bad or claim why a team drafted it (plan §1).
- [ ] 1.11 Build the local-state Fearless draft board (frontend): done when synthetic action fixtures verify instant board updates, the 20-action sequence, choice controls and configured decision deadlines (Game 1 by 5:00 pm the prior day, later choices within about 5 minutes after a game, and 12–13 minutes between games), per-game lineups, remaining pools, multiple suggestions, and visually distinct banned versus locked champions (plan §1).
- [ ] 1.12 Apply evidence and Riot presentation safeguards (frontend): done when synthetic view tests show `x/n games` and supporting-game links for every numeric coaching result, display the exact Riot non-endorsement notice and the exact conditional Data Dragon asset notice in the footer, and avoid unapproved Riot/team logos, maps, art, sounds, copied game-client styling, official-affiliation branding, MMR/Elo calculations, displayed ratings, betting, and gambling (plan §1; requirements §Riot IP, data and assets).
- [ ] 1.13 Show champion square icons (frontend): done when synthetic view fixtures verify Data Dragon champion square icons appear beside champion names, with the conditional asset notice covered by 1.12 (plan §1; requirements §Riot IP, data and assets).
- [ ] 1.14 Share IDE run configurations (backend): done when project run configurations are committed under `.run/` or `.idea/runConfigurations/`, contain no secrets or machine-specific absolute paths, and launch against synthetic data (plan §1).
- [ ] 1.15 Add HTTP Client requests (backend): done when `backend/http/` contains one runnable request per API endpoint plus a shared environment template, and synthetic responses are reproducible without committing credentials or response history (plan §1).
- [ ] 1.16 Add DuckDB query consoles (backend): done when `backend/sql/` contains the analysis queries and documented DuckDB data-source setup, verified against synthetic aggregate tables with no data-source file or absolute path committed (plan §1).
- [ ] 1.17 Capture Junie project evidence (backend): done when committed `.junie/` contains project rules, one useful skill, and one command that runs against synthetic data, with no secrets or licensed data (plan §1).
- [ ] 1.18 Checkpoint — core review (frontend): done when a coach completes opponent scouting or self-scout and a mock Fearless series through the board using synthetic fixtures, with all API tests passing and no licensed data in test or tracked artifacts (plan §1).

## Phase 2 — Macro context

### Requirements covered

Plan §2: team macro table, jungle routes and proximity, early gank zones, inferred control-ward map, and draft-linked macro context.

- [ ] 2.1 Aggregate team macro context (backend): done when synthetic event/state fixtures verify first objectives, gold difference at 10 and 15 minutes, and first-objective priority with valid-game denominators and `x/n games` counts (plan §2).
- [ ] 2.2 Derive jungle routes and proximity (backend): done when synthetic position and level-up fixtures map level-2/3 locations to nearest camps and calculate proximity by side and jungle champion without relying on fixed clock windows (plan §2).
- [ ] 2.3 Derive early gank zones (backend): done when synthetic kill/event positions verify early gank-zone summaries by side and champion with sample sizes and no unsupported player-role claims (plan §2).
- [ ] 2.4 Infer control-ward placements (backend): done when synthetic inventory/event fixtures identify Control Ward losses at player positions, label the result as inferred, exclude trinket-ward claims, and provide counts and denominators (plan §2).
- [ ] 2.5 Expose draft-filtered macro summaries (backend): done when synthetic requests verify side and jungle-champion filters and the macro panel's response changes with the board's locked champions, while retaining sample sizes (plan §2).
- [ ] 2.6 Show the macro panel and map (frontend): done when synthetic responses render objective, gold, route, proximity, gank-zone, and inferred control-ward locations beside the dossier on an original self-drawn schematic, filtered by locked picks (plan §2).
- [ ] 2.7 Checkpoint — macro review (frontend): done when synthetic end-to-end tests confirm draft-linked macro views and all inferred metrics are labelled with supporting sample sizes (plan §2).

## Phase 3 — Series plan and insights

### Requirements covered

Plan §3: choice adviser, spend-or-save projections, evidence-graded strategy insights, priority list, lane-trade note, and printable match sheet.

- [ ] 3.1 Advise side and pick order (backend): done when synthetic series verify distinct blue/red versus first/second-pick choices, configured Game 1 choice holders, previous-loser choice rules, and multiple evidence-labelled options rather than a single prescribed answer (plan §3).
- [ ] 3.2 Project spend-or-save pools (backend): done when synthetic series project each player's remaining legal comfort/options for Games 4 and 5 under hard Fearless and show what spending or saving a champion changes (plan §3).
- [ ] 3.3 Build evidence-graded How to Win cards (backend): done when synthetic data verifies availability-based pick rate, champion record, picks when unavailable, remaining answers and comfort picks, Cloud9 cost, evidence grade, and no causal win-rate-drop claim (plan §3).
- [ ] 3.4 Calculate draft strategy views (backend): done when synthetic drafts verify ban intent, telegraph, paired bans, spent counters, out-banned roles, and champion priority by game number from the shared aggregate tables, with evidence counts (plan §3).
- [ ] 3.5 Add the lane-trade note (backend): done when synthetic champion-tag fixtures exercise a clearly labelled heuristic for a lane expected behind at 15 minutes, disclose that attack type comes from Meraki champion data, distinguish the heuristic from match results, and expose no lane counter-pick statistics (plan §3).
- [ ] 3.6 Expose series-planning APIs (backend): done when synthetic requests cover choice advice, projected pools, insight cards, strategy views, and lane-trade notes through typed schemas with sample sizes and regenerated OpenAPI contract (plan §3).
- [ ] 3.7 Build the series-plan view (frontend): done when synthetic API fixtures let a coach compare side/pick-order options and inspect spend-or-save projections for Games 4 and 5 with evidence and pool changes (plan §3).
- [ ] 3.8 Present insights and strategy options (frontend): done when synthetic fixtures render How to Win cards, ban-intent/telegraph/paired-ban/spent-counter/out-ban views, and game-number priorities as multiple evidence-graded choices with `x/n games` (plan §3).
- [ ] 3.9 Print the match sheet (frontend): done when synthetic series data renders as a readable one-page print view containing the series plan, remaining pools, evidence and sample sizes, can be removed after the draft, and is suitable as the only on-stage form (plan §3).
- [ ] 3.10 Checkpoint — series-plan review (frontend): done when synthetic end-to-end tests cover adviser, projected pools, evidence cards, strategy views and print output without adding unsupported outcome claims (plan §3).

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

- [ ] 5.1 Package the hosted application (backend): done when synthetic aggregate fixtures build and smoke-test one container serving FastAPI and the production frontend, while the hosted demo uses real aggregated results only; the data directory is configurable, raw GRID data is absent from the image, and the private image runs on a host that stays awake (plan §5).
- [ ] 5.2 Secure and verify the hosted demo (backend): done when synthetic integration tests verify password protection, authenticated coach workflows, aggregate-only responses, and no public database/raw-data download route (plan §5).
- [ ] 5.3 Document setup, data handling, and public source (backend): done when a clean synthetic-data setup follows the documented commands, GRID/Open Access inputs and retention limits are clear, external sources are disclosed, and the root open-source license is present for the public repository (plan §5).
- [ ] 5.4 Prepare methodology and tool descriptions (frontend): done when public feature and methodology descriptions explain the coaching workflow and accurately describe each JetBrains tool's contribution, verified against synthetic app behavior and committed evidence paths (plan §5).
- [ ] 5.5 Prepare the AI workflow story (frontend): done when `AI_SHOWCASE.md` covers the problem and team split, tool roles, plan-to-review loop, a feature, a bug, an agent mistake and its correction, metrics, concrete JetBrains feedback, and an index of evidence paths verified against synthetic workflow evidence (plan §5).
- [ ] 5.6 Record agent-session evidence (backend): done when each agent session has a `docs/jetbrains.md` row and stats screenshot under `docs/img/`, with screenshots showing real aggregated results only, never raw GRID data or secrets (plan §5).
- [ ] 5.7 Capture Air review evidence (frontend): done when Air review screenshots under `docs/img/` document the review and show real aggregated results only, never raw GRID data or secrets (plan §5).
- [ ] 5.8 Publish the demo video (frontend): done when a public video under three minutes shows the workflow using real aggregated results only, never raw GRID data, and contains no unpermitted third-party trademarks, logos, copyrighted material, or music (plan §5).
- [ ] 5.9 Checkpoint — release review (frontend): done when synthetic-fixture tests pass for the public demo workflow and the public repository, license, methodology, evidence links, protected demo, submission links, and video using real aggregated results only (never raw GRID data) are checked, with demo availability through 2027-02-03 confirmed (plan §5).
