# Tasks

Tasks follow the phases in [`plan.md`](plan.md). Check a task only when its completion condition is met and tested; each phase ends at a review checkpoint.

## Phase 1 — MVP

### Requirements covered

Plan §1: opponent draft tendency analysis, Fearless Draft organization, supporting macro context, and visible sample sizes.

- [ ] 1.1 Implement GRID CSV ingestion (backend): done when teams, series, valid games, rosters, and draft actions are normalized with string IDs and only `session_valid = True` games included; synthetic fixtures cover filtering and series game order (plan §1).
- [ ] 1.2 Implement on-demand macro feed parsing (backend): done when compressed feeds are streamed, partial states merge into the latest full state by ID, reversals are handled, and only supported jungle/objective events are emitted; tests use synthetic feed-shaped fixtures (plan §1).
- [ ] 1.3 Persist queryable aggregate tables (backend): done when ingestion alone writes the DuckDB cache, raw feeds are not persisted or committed, and the DAO reads through the supplied connection (plan §1).
- [ ] 1.4 Expose opponent draft tendencies (backend): done when API results can be filtered by opponent and patch or recent games, report pick/ban patterns and historical outcomes, and include the relevant game count (plan §1).
- [ ] 1.5 Implement Fearless series draft rules (backend): done when draft state records ordered picks/bans by game and prevents champions picked in earlier games of that series from being selected again in later games (plan §1).
- [ ] 1.6 Expose macro context (backend): done when API summaries report supported early jungle and objective patterns from valid games without inferring warding or player roles (plan §1).
- [ ] 1.7 Provide baseline C9-specific draft suggestions (backend): done when an explainable rule ranks ban/priority candidates from opponent pick tendencies and available C9 champion results, includes supporting sample sizes, and makes no unsupported outcome claims (plan §1).
- [ ] 1.8 Build opponent scouting views (frontend): done when a coach can select an opponent and patch/recent-game scope and review draft patterns, historical outcomes, and their game sample sizes (plan §1).
- [ ] 1.9 Build the Fearless Draft organizer (frontend): done when a coach can advance through a multi-game pick/ban sequence and previously picked champions are visibly unavailable in later games (plan §1).
- [ ] 1.10 Show macro context and baseline suggestions (frontend): done when available jungle/objective summaries and the evidence behind draft suggestions are readable alongside opponent patterns, with `x/n games` shown for every statistic (plan §1).
- [ ] 1.11 Apply data and presentation safeguards (frontend): done when every displayed numerical result includes its sample size, the UI uses no unlicensed Riot art, maps, logos, champion icons, sounds or copied game UI, and Riot entity names are used only as factual identifiers rather than project branding (plan §1).
- [ ] 1.12 Checkpoint — MVP review (frontend): done when backend tests pass and a coach can complete the opponent-scouting-to-Fearless-draft workflow using synthetic or properly licensed local data, with no raw GRID data in tracked or hosted artifacts (plan §1).

## Phase 2 — Next-level features

### Requirements covered

Plan §2: data-backed "How to Win" insights and live draft win-rate impact.

- [ ] 2.1 Implement evidence-backed counter-strategy insights (backend): done when each insight explains the observed tendency and supporting comparison, includes sample sizes, and does not present correlation as a causal counterfactual (plan §2).
- [ ] 2.2 Test recommendation evidence and insufficient-data behavior (backend): done when synthetic cases verify supporting counts, ranking, and a clear no-recommendation result when evidence is insufficient (plan §2).
- [ ] 2.3 Build and validate a live draft win-probability estimator (backend): done when estimates use only pre-outcome draft features, are evaluated on held-out historical games, and return no estimate when sample or validation evidence is inadequate (plan §2).
- [ ] 2.4 Expose insights and draft estimates through the API (backend): done when typed response schemas include the estimate or unavailable state, its sample size, and enough explanation for the frontend; the OpenAPI contract is regenerated and checked (plan §2).
- [ ] 2.5 Present actionable coaching insights (frontend): done when each recommendation shows its evidence, relevant game sample, and a clear distinction between observed outcomes and suggested action (plan §2).
- [ ] 2.6 Show live draft impact (frontend): done when the estimate updates as picks and bans change, displays its sample size, and communicates when the model cannot provide a reliable estimate (plan §2).
- [ ] 2.7 Checkpoint — next-level review (frontend): done when recommendation tests and held-out model validation pass and a coach can see how a draft change affects available evidence and the displayed estimate (plan §2).

## Phase 3 — Release and submission readiness

### Requirements covered

Plan §3: working demo, public source and license, methodology and tool descriptions, demo video, and judging readiness.

- [ ] 3.1 Package the hosted runtime (backend): done when one container serves the FastAPI API and built frontend, reads source data from `STL_DATA_DIR`, and exposes only aggregated results in the hosted demo (plan §3).
- [ ] 3.2 Document local setup and data handling (backend): done when repository instructions explain installation, configuration, running the app, and how to provide GRID data without bundling or publishing it (plan §3).
- [ ] 3.3 Verify the public coach workflow (frontend): done when the deployed demo is accessible and the scouting, Fearless Draft, macro, recommendation, and live-impact flows work with no raw GRID data exposed (plan §3).
- [ ] 3.4 Prepare submission materials (frontend): done when the public repository has a visible root open-source license, feature and methodology descriptions, accurate JetBrains-tool evidence, and a public demo video under three minutes with no unpermitted third-party trademarks or copyrighted material/music (plan §3).
- [ ] 3.5 Checkpoint — release review (frontend): done when the deployed demo and submission links are verified, the demo is planned to remain available through judging, and reviewers confirm the requirements and data/license safeguards are met (plan §3).
