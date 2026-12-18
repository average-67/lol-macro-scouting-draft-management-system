# LoL frontend refactor: progress

Port Val's new frontend (structure, components, layout, patterns) into LoL. LoL keeps every feature and every color.

## Pinned refs

| What | Ref |
| -- | -- |
| LoL base | `origin/feat/design-system` @ `86118f8`, with `origin/main` @ `d481546` merged in |
| Integration branch | `refactor/lol-frontend`, first commit `62264d5` |
| Val source | `val-tactical-scouting-utility-placement-operator-profiler` `origin/main` @ `7549fe08` (analysed at `47187e2b`; `src/` identical), read from the detached worktree `../wt-val-src` |

## Working rules

- Each code lane: own worktree `../wt-<task>`, branch `refactor/<task>`, PR into `refactor/lol-frontend` (squash merge), Junie Lite review row in `docs/jetbrains.md`.
- `main` is never pushed to or merged into.
- At most 10 tasks at once (agents, servers, e2e, Junie).

## Log

### Phase 0: branch (2026-12-18)

- `main`'s frontend is a 7-file scaffold; LoL's real UI lives on `feat/design-system` (146 commits ahead of main, 14 behind). User chose: base on `feat/design-system` with `main` merged in.
- Merge conflicts in `backend/src/lol_draft/services/draft_habits.py`, `contract/openapi.json`, `pyproject.toml`: backend, contract and pyproject taken from `main` (#35 to #47 reshaped the API to Val's shapes, #41). Kept from design-system: `backend/scripts/fetch_player_countries.py` and its ruff ignore.
- Known follow-up: the frontend was built against the pre-#41 contract, so its generated client and pages must move to main's contract. Main's contract names a schema `Record`, which shadows TypeScript's `Record` in the generated client (design-system had renamed it `TeamRecord` in 824137d).

### Phase 1 and 2: analysis (2026-12-18 to 2026-12-18)

- Seven agents in parallel: Val stack/build/tests, Val structure/routing/state/API, Val design system and colors, the same three for LoL, and the LoL API contract delta. Output: `01-val-analysis.md`, `02a-lol-analysis.md`.
- One more agent built the data for screenshots: `before` app database at export version 25 (from the old build database, served by `86118f8`) and `after` at version 71 (fresh ingest, served by this branch). The v71 export needs a stub for the Unix-only `resource` module on Windows; only a log line uses it.
- `main` moved during the run (#48 to #50: `/api/countries` became `/api/players`, `TeamEntry.tag`). Merged in as `a20da16`. Val moved to `7549fe08` with no `src/` change.
- Color check by script: Val's `[data-game="lol"]` dark and light blocks equal LoL's token for token. Val adds `--badge-1..10`, `--badge-ink`, `--stripe`, `--grain`, `--grain-strength`, and its light `--positive` is `#187a47` where LoL keeps `#1f8a55`.

### Color decisions (user, 2026-12-18)

| Val brings | Decision |
| -- | -- |
| Team badges with brand colours and 10 fallback colours (`--badge-1..10`, `--badge-ink`) | Port as they are |
| Row stripe `--stripe` = LoL `--muted` at 30% | Allowed |
| Grain overlay (`body::before`, 5% dark, 10% light) | Add on top of LoL's background |
| Anything else | LoL tokens only; ask first |
| Card shadow (Val: black offset shadow on every card, no light `--shadow-1`) | Val's shapes, drawn with LoL's `--shadow-ink` (2026-12-18). `--shadow-ink` exists only in light themes, so dark keeps no card shadow, as today |

- Other answers (2026-12-18): first visit goes to Val's `/teams` picker; no new pages for `/flags`, `/history`, `/protect`, `/replay` in this port. Defaults for the remaining open questions: `02-diff.md` section 8.1.

### Phase 2: diff (2026-12-18)

- `02-diff.md` written by one agent from the seven analysis slices; open questions answered in its section 8.1.
- Before screenshots: 48 PNGs (12 pages, dark and light, 375 px and 1440 px) in `screens/before/`, taken from `86118f8` on the v25 data with `screens/capture.mjs` (Playwright, system Chrome, reduced motion, API rate limit raised with `LOL_DRAFT_RATE_LIMIT=100000`).
- Token snapshot of the before build: `screens/tokens.mjs` wrote `screens/before/tokens-{dark,light}.json` (158 custom properties per page on Start and Draft, plus computed colors of sampled elements). Later lanes diff against these; screenshots alone cannot prove colors, since data, URLs and the grain differ.
- After data checked against `a20da16`: still valid at v71 (44 teams, all with `tag`; `/api/players` answers). Windows runs need `PYTHONUTF8=1`.
- Baseline gates on `a20da16` with the old client: lint 0 errors, unit tests 30/30, `tsc -b` clean. CI runs on every pull request, whatever the base.

### Phase 3: plan (2026-12-18)

- `03-plan.md` (one Opus agent): 27 tasks, one PR each. Prep P1, contract T0, spine S1 to S6b plus E1, fan-out L1 to L9 (Match report split L8a/L8b), closing C1 to C5 and V1. Critical path T0, S1, S2, S3, S4, S5a, S5b, S6b, L2, C2, C3, C4, V1. Departures from the brief are listed in its section 3.

### Phase 4: plan review (2026-12-18)

- Four reviewers in parallel: completeness, order and dependencies, risk to LoL-only features, colors.
- Findings: completeness 0 blocker, 3 major, 9 minor; order 2 blocker, 4 major, 3 minor; risk 1 blocker, 3 major, 3 minor; colors 1 blocker, 6 major, 7 minor. Raw reviews in `reviews/phase4-*.md`.
- User decision (2026-12-18): `main` dropped `/habits` slots, phases, pick order, blind, specials and target bans on 2026-12-14 (`docs/features.md`, Removed). Follow main: remap where main names a replacement, remove the rest, list each in T0's "Removed with main's API" table.
- Rule applied without asking: ported Val parts take LoL's state colors (selected, hover, chips, skeleton, bars, focus ring); the brief already says so.
- `03-plan-v2.md` (one Opus agent): 26 tasks, 41 findings applied (3 in part), 1 rejected, each mapped in its "Changes from v1" table.

### Phase 5: deeper analysis (2026-12-18)

- Round 1, four deep dives, two of them dry runs in throwaway worktrees: API contract (regenerated client with the `Record` transformer: 202 tsc errors in 22 files; 3 blocker, 6 major, 6 minor, incl. `control_wards` changing meaning with no compile error), tooling (Val's oxlint 0 errors and 127 warnings on LoL code, oxfmt 86 of 88 files, gates green after the reformat; 4 major), routing and hosting (no auth beyond the hosted Basic password; deep links served through the `404.html` copy; 5 major), shared components (about 34 Val parts mapped with class swaps; 1 blocker, 9 major). Reports in `reviews/phase5-r1-*.md`.
- `03-plan-final.md` round 1: 55 findings, 49 applied, 5 in part, 1 rejected. Defaults applied: LoL's visible text (reasons, scope line, sample sizes) stays where Val hides it; LoL's Riot notice line stays in the footer; Economy's CompareBars and KpiStat stay LoL parts.
- Housekeeping: an orphaned `lol-draft serve` from this worktree held port 8100; stopped. `routeTree.gen.ts` shows as modified after vite runs on Windows: line endings only, `git diff -w` is empty.
- Round 2, three deep dives: T0 (before and after APIs compared over 80 paired requests: 9 silent meaning changes, 4 of them missed by the plan; a lead plus five disjoint workers for T0's one PR), visible-text parts (prototype on Economy: about zero net lines, tsc and 46 tests green; oxlint has no baseline option; six files must split after the reformat), riskiest lanes (report stores nearly identical, old saved drafts load as they are; Draft board series gets a library and unit tests). Reports in `reviews/phase5-r2-*.md`.
- `03-plan-final.md` round 2: 35 findings, 33 applied (2 in part), 2 rejected as moot. Defaults applied: no lint baseline file (size limits stay warnings, lanes list warning counts for touched files); LoL's template behavior kept; the no-opponent report keeps LoL's stand-in team; every v71 enum value gets copy, checked by a unit test.
- Round 3, one dry run of S5b's filter parts and S6b's PageHead on the v71 client: 0 new tsc errors, 41 unit tests green; 0 blocker, 3 major (frozen-test locators for cmdk's `combobox` and Val's `searchbox`, LoL's greyed-`vs` text, Last N chips with an opponent), 5 minor. All 8 applied. No design change, so Phase 5 stops after three rounds. Report in `reviews/phase5-r3-filters.md`.

### Phase 6: Junie review (2026-12-18)

- Junie CLI 26.12.1, Junie Lite, read-only, on `03-plan-final.md` at `4ba44e2`. Four findings: main's removed widgets (stands, user decision; the table now says so), Jungle TeamKpis in the default window (fixed: they send `answer.scope.window`), named CSS colors missed by G3 (fixed), decisions mis-dated 2026-12-19 (fixed to 2026-12-18). Output and verdicts in `04-junie-review.md`; row in `docs/jetbrains.md`.

### Phase 7: implementation (from 2026-12-18)

- Each task agent follows one shared brief: own worktree and branch, the plan's task section, gates, PR into `refactor/lol-frontend`, Junie Lite review with a `docs/jetbrains.md` row, green CI. I squash-merge. e2e runs and Junie reviews share one machine-wide lock.

- P1 started.

- P1 merged as #51 (`134182d`): comparison scripts (tokens-diff, colors, shadows, class-tokens, states) with self-checks, and before snapshots of all 12 pages. Light `.lift` hover keeps the before computed value.

- Base docs formatted with mdformat (`ec68ccd`) after CI's `checks` job failed on them.

- T0: another session had already done most of T0 on a local branch `refactor/t0`. The user chose to adopt it. It is reconciled with the final plan on `refactor/t0-contract` (differences and missing items listed by that session).

- D1 added on the user's request: architecture diagrams in SVG (before, after, URL model, color layers, plan graph, request flow after).
