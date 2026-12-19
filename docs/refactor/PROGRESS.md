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

- D1 merged as #52 (`1fb30bd`): six SVGs in `docs/img/`, linked from `02-diff.md` and `backend-guide.md`.

### T0: every page on the v71 contract (2026-12-18)

- Branch `refactor/t0-contract`. Started from the local refactor/t0 work, reconciled with the final plan. The earlier session's notes (its casualty list and its own baselines) are in the PR body.
- Removed with main's API (user exception, D3). M22 has no row in the plan. M33 and M34 are added from the compiler.

| Row | Widget at `c4bc668` | Source | Action |
| -- | -- | -- | -- |
| M1 | Start "What repeats in their draft", slot by slot | features.md: `slots`, `phases` duplicate ban phase 1 and the first pick; no coach question for the other slots | Remapped: ban phase 1 and the first pick live on in Start's "Banned first" and "Picked first" lists (`routes/index.tsx:153-154`, `first_bans`, `first_picks`). The other slots are removed. The card goes, since the lists already show what is left. |
| M2 | Start "By draft phase" | same row | Remapped: ban phase 1 is "Banned first" (`first_bans`). The other phases are removed, and the section goes. |
| M3 | Start sure card `pick-list`, first-phase picks | same row (picks after the first: no coach question) | Remapped to the `first-pick` card (`first_picks`), which stays. The five-name list card goes. |
| M4 | Start sure card `late-bans`, second ban phase | same row | Removed. The `first-ban` card stays. |
| M5 | Start "What they ban against this opponent", "Target bans" | features.md: bans aimed at a team are `champions[].banned_against` of its `/habits` | Remapped to `champions[].banned_against`. The card shows with or without an opponent. Title and sub say what it counts: bans their opponents aimed at them, x/n of their games. Bans between two given teams stay on Head to head. |
| M6 | Start "Their specials" | contract only | Removed |
| M7 | Start "Which roles do they pick blind?" and "Champions they pick blind" | features.md: no coach question | Removed |
| M8 | Start "When does each role get picked?" | features.md: no coach question | Removed |
| M9 | Start champion table "early ban" tooltip | features.md: no coach question | Removed (the `title` goes) |
| M10 | Head to head "Banned against <team>" | features.md: `champions[].banned_against` | Remapped: reads the team's `/habits` `champions[].banned_against`, called with `window: m.scope.window` |
| M11 | Head to head "<opponent> first picks" | features.md: the opponent's own `/habits` `first_picks` | Remapped: the opponent's `/habits` `first_picks`, called with `window: m.scope.window` |
| M12 | Head to head "<team> banned", "<opponent> banned" | moved in the contract | Remapped to `MatchupOut.our_bans`, `their_bans` (`Suggestion`). `champion` becomes `subject`; `others` becomes `elsewhere`, which can be null, so the "Vs others" column in `champion-lists.tsx` gets an empty state. Both lists are empty under 2 meetings. |
| M13 | Head to head mirror bans | features.md: duplicate of `our_bans`, `their_bans` | Removed |
| M14 | Head to head by game number | features.md: no coach question; `side_by_game` stays | Removed |
| M15 | Head to head "<team> wins their meetings" | features.md: the rating again; the record stays | Removed; the record line stays. `SeasonStrength.word` (line 58) stays. |
| M16 | Jungle "Where does the first scuttle follow?" and the two follow-up KPIs | features.md: does not repeat | Removed |
| M17 | Economy "Do they win or lose turret plates?" and "Turret plates per game" | features.md: one history line, `/economy` `outer_plates` | Remapped to one line, "Outer-turret plates before 14:00, per game": `team` against `league` (1.81 and 1.77 for `cloud9-kia`). It is one number for all lanes with no "lost" side; the old lines were per lane, taken and lost. Its `games` x/n is the sample ("142 of 142 games"), never shown as a plate count. |
| M18 | Filter panel "Not offered: it differs from a longer window by one game" and the "too close to another count" reason | contract only (privacy floor dropped, `docs/decisions.md`) | Replaced: a greyed patch range from `Filters.unavailable` shows its game count, and one line states the contract's rule (under 10 games or over 3 patches). No reason per entry: the contract sends none. |
| M19 | Report "Fearless: top champion by game" row and the "Fearless game N" tendency | contract only | Removed. Tile ids `game:<n>` stay unused (L8b). |
| M20 | Report "Bans to make: their staples" row | contract only | Removed. Tile ids `staple:<role>:<champion>` stay unused (L8b). |
| M21 | Draft board coverage "short: ..." suffix | contract only | Removed |
| M23 | Head to head empty pools band column | contract only | Removed |
| M24 | Start "Head to head" tile, "Ban aimed at them" | features.md: `champions[].banned_against` | Remapped like M10: the top `champions[].banned_against` of the team's `/habits`, called with `window: m.scope.window` once the tile's `/matchup` answers |
| M25 | Objectives "Control wards past the halfway line" | contract only | Changed: the label shows `placed` (x/n wards); `team` and `league` show only as "bought per minute" with `games` x/n |
| M26 | Vision copy that claims the 8-spot floor and the one-game minute cut, the "under 8 spots" league cell | contract only | Changed: the copy says what is counted; a phase is greyed only with no cell. A league cell now exists for any cell with one spot, so "under 8 spots" shows only for a cell the league never had, and reads "no league spots". |
| M27 | Accuracy "What is true across the league?" (four cards, 9 facts) | contract only (no `tests` row carries those facts; `notes` carry no rates) | Removed |
| M28 | Accuracy win-gate card "record only against record plus draft" | features.md "Draft win %" (`win_draft`) | Remapped to the `tests` rows `win_gate`, `win_draft` and `win_estimate` |
| M29 | Opponent field greyed under Last N, and the error reasons `last_window` and `last_with_opponent` | contract only | Removed: the opponent field follows `Filters.opponents` in every window |
| M30 | Draft board "League: x/n" after each game's new picks | contract only | Removed |
| M31 | Vision area shares and their sentences, heat radius, Start's Vision tile | contract only | Changed: map cells are 10 wide (wards) and 5 wide (kills, deaths). `areaOf` moves to `lib/areas.ts` and splits each cell's count by the part of the cell inside each area; the copy names the grid. Owners: E (Vision), A (Start tile). |
| M32 | Start "Which start do they take?" "won x/n" line; `after_win`, `after_loss` `combos[].won` | contract only (privacy floor dropped) | Shown: LoL's own line now draws on every start, as a record with x/n and no verdict word (§10 #30) |
| M33 | Economy CS "Note" column and its above or below league notes | contract only (`PlayerLine.off`) | Removed |
| M34 | Objectives and Economy side counts over games of 10:00 and longer | contract only (`Filters.macro_sides`) | Changed: the side counts read `Filters.sides`, over all games |

- Contract-only rows, in one block: M6, M18, M19, M20, M21, M23, M25 (`ObjectivesOut.control_wards`), M26, M27, M29, M30, M31, M32, M33, M34.
- E0, the full suite on the v71 API, final run on `refactor/t0-contract`: 166 passed, 1 failed, 5 skipped (4 `test.fixme` and one `test.skip`), 172 tests. The red test is `report.spec.ts` "data tiles: copied onto a board row ...": the grip click right after a drop does not move the tile (`report.spec.ts:213`). It failed in 2 of 3 full runs and in 3 of 5 runs alone, and passed 5 of 5 with a 1 s pause before the click. T0 does not touch the editor's drag code, and the test fails 3 of 5 on the before build too, so it is a known flake (plan §8d).
- E0-spec, `npx playwright test --list e2e/spec.spec.ts`: 28 tests, 4 `test.fixme`.

### Spine (2026-12-19)

- T0 merged as #53 (`0c9bef2`), after a second round: heat radius 0.7 cells with squared weights (plan line 548 was wrong that the radius already follows the grid), words for the blank Accuracy notes, plan §8d flake and §10 team tag notes.
- S1 merged as #54 (`32a335d`): 10 unused packages out, cmdk and oxfmt in, Val's lint and format config. Lint 0 errors, 125 warnings. Shared `node_modules` reinstalled.
- S2 merged as #55 (`9e52bc8`): oxfmt format pass and the CI check. 5 built chunks differ by 39 bytes; all of it is text children split differently, the same rendered text.
- S3 started.
- S3 merged as #56 (`31754dd`): 52 files moved into Val's folders, imports only; full e2e 167 passed, 0 failed, 5 skipped.
- Plan fix (`3fd5556`): a light `.lift` tile keeps its idle shadow on hover, as LoL shows today (P1 measured idle equal to hover).
- S4 merged as #57 (`c904763`): Val's styles and shadcn parts in LoL's colors. G2 to G4, G9 and G10 green (chip probe allowed missing until S5b), G5 clean at 375, 768 and 1440 px, full e2e 167 passed. New decision D26: Val's card rule covers content cards; state-edge cards, popovers, picker rows and the map frame keep LoL's borders. §10 #32: design-system text sizes now apply.
- S5a and S6a started in parallel.
- S6a merged as #60 (`bc79455`): Val's shared blocks in LoL's colors; G9 proves each part's classes, full e2e 167 passed. An empty rate keeps LoL's "none in this window".
- S5a merged as #61 (`695084a`): Val's URL model and `/teams/$team/...` routes, every old URL redirects with its search. Full e2e 154 passed, 13 failed (exactly red list A, fixed by E1), 5 skipped.
- S5b started.
- S5b merged as #62 (`5ad3304`) after an independent Opus review (2 major, 4 minor, fixed in a second round): Val's shell, `/teams` picker, team dialog and drawer, filter parts and theme store in LoL's colors. G1 to G5, G9, G10 green; e2e reds exactly lists A and B. During the task an agent deleted part of the shared `node_modules` through a junction; reinstalled, and the brief now forbids removing a worktree over a junction.
- During screenshots (`3bb0172`): 48 shots of the production build after the S5b merge, in `screens/during/`. The dev server first crashed Economy, Report and Accuracy with "Invalid hook call": several Vites shared the junctioned `node_modules/.vite` cache. Each lane now runs Vite with its own cache directory.
- S6b, E1 and L8a started in parallel.
- S6b merged as #64 (`0b733f0`) after an independent review (4 minor, fixed): Val's PageHead and page filters on LoL data; the Filters popover keeps LoL's "All games" row; a 500 on `/teams` now raises the API-down banner (was an empty list since S5b). G1 to G5, G9, G10 green.
- L8a (#63) and E1 in their last rounds. L8a found the cause of the "data tiles" flake: dnd-kit blocks clicks for 50 ms after a drag, so the grip now moves on pointer up.
- E1 merged as #65 (`eb31226`): the suite runs on Val's URLs; full run 190 passed, 0 failed, 5 skipped (195 tests: E0 plus reveal, errors, Back and footer tests). Every red of lists A and B is green again.

### Fan-out (2026-12-19)

- Lanes started in slots: L8a (fix round, rebasing on E1), L2 Draft board, L5 Vision and fights, L1 Start. Order after that: L8b, L7, L3, L4, L6, L9.
- L8a merged as #63 (`e10bf1a`) after a review: two regressions from Val's `Editable` (save while typing lost focus on checklist renames; Escape no longer cancelled) fixed back to LoL's save-on-blur; the §8d flake is fixed at its cause.
- L1 Start merged as #67 (`f2ff5f3`) after a review (3 minor fixed, incl. the shared `BarList` label column at 375 px). Full e2e 191 passed before the last locator fix.
- L5 Vision and fights merged as #68 (`7824d49`) after a review: route split into LoL-only map files, heat look kept, full e2e 196 passed.
- `capture.mjs` (`dc9092f`) turns off `content-visibility` for full-page shots, so cards below the fold are not blank on phones.
- Running: L8b, L2, L7, L3. Next: L4, L6, L9.
- L2 Draft board merged as #66 (shared RateText step) and #69 (`2761d20`) after a review: the head now names the board's own sample apart from the window; "Clear all" keeps the series.
- L7 Head to head merged as #71 (`1acb24b`) after a review: both `/habits` calls carry the matchup's window; `HeatCell` hover titles restored.
- L3 Players merged as #72 (`698cb2b`) after a review: player places from `/api/players`, 7 flags added, a missing flag file hides its image.
- L8b report page merged as #70 (`b7a7a4b`) after a review: sheet ids, keys and saved reports unchanged; three legacy picker files deleted.
- Running: L4, L6, L9. Then C1 to C4 and V1.
- L4 Objectives and Jungle merged as #73 (`6081274`) after a review; it also restored LoL's BarList desktop spacing (11rem labels, `gap-y-2.5`).
- L6 Economy merged as #74 (`26c63b7`) after a review with no findings.
- L9 Accuracy and About merged as #75 (`8412bdd`) after a review; About's places credit now names Leaguepedia; `components/legacy/` is gone.
- All lanes are merged. Running: B1 (BarList bars on phones, found by the L9 review), C1 (unit tests), C2 (final e2e). Then C3, C4, V1.
- C1 unit tests merged as #76 (`2dfd38f`): 254 unit tests, every logic file has a same-path test or a listed reason.
- Clock fix merged as #77 (`8893dfb`): `clock()` rounds before it splits minutes and seconds (a bug from before the port printed `10:60`).
- B1 merged as #78 (`6ddaa44`): BarList keeps a bar of at least 47 px on phones (the L9 review found 0.6 px).
- C2 final e2e merged as #79 (`7846b32`) after a review: Val's generic specs on LoL pages, the D16 pair, `e2e:visual` with 72 baselines; full suite 285 passed, 0 failed. Start's two small links got Val's 44 px tap target.
- Running: C3. Then C4 and V1.
- C3 merged as #80 (`d1b4a0a`): `use-legacy-search.ts`, `shared/icons.tsx` and unused exports deleted, `motion` uninstalled; Tailwind no longer scans `tests/` and `e2e/`, so a test's class string stops adding CSS (it had failed G2). Shared `node_modules` reinstalled.
- C3 merged as #80 (`d1b4a0a`): dead code and `motion` removed; Tailwind skips `tests/` and `e2e/`. C4 merged as #81 (`b6db5e9`): `frontend/AGENTS.md` and the four after diagrams.
- V1 (Phase 7 final gate) at `d1b4a0a`: G1, G3, G4, G5 (72/72), G9 (15/15), G10 (both themes), proof tests (61 frozen rows) and the hosted check pass. G2 passes on dev; the production build differs only by minifier rewrites, the same as before the port. Full suite 286 passed, 0 failed, 5 skipped. 48 after shots in `screens/after/`.
- Phase 8 started: four visual reviewers (A shell, Start, About, terms; B Draft, Head to head, report; C Players, Jungle, Objectives; D Vision and fights, Economy, Accuracy).
- Phase 8: four visual reviewers found no blocker and no colour change; 5 major and 8 minor port regressions and 7 bugs from before the port (`05-visual-review.md`). All fixed in three lanes: F1 shell and page head #84 (`6241bbf`), F2 Draft board and Head to head #82 (`9245e90`), F3 page bodies #83 (`fe626df`). The clock fix #77 and the BarList phone fix #78 came from reviews in Phase 7.
- V1 rerun at `9245e90`: G1 (261 unit tests), G2 (dev, 12 pages, both themes), G3, G4, G5 (72/72), G9 (15/15), G10 (both themes), proof tests (61 frozen rows) and the hosted check pass. Full suite 287 passed, 0 failed, 5 skipped. After shots retaken into `screens/after/` (48, 0 console errors) and shown in `HACKATHON.md`.
- Phase 9: every task branch is merged into `refactor/lol-frontend`; nothing was pushed to or merged into `main`.

### Val style sync (2026-12-19)

- The user asked to bring Val's style changes that landed during the port (`7549fe08..9c639961`, Val PRs #110 to #120) into LoL. Plan: `06-val-style-sync.md`. Lanes: A base styles, then B shell and C filters in parallel.

- Colors (user, 2026-12-19): dark scrollbars darker from LoL's ink scale (`--ink-6` thumb, `--ink-7` hover); the float shadow is black in dark as Val, `--shadow-ink` in light. `wt-lol-frontend` and `wt-val-src` (`7549fe08`) recreated for the gates.

- A merged as #85 (`e94afec`): squircle, 20px radius, float shadow token, button motion, scroll tokens, keyboard-only focus rings; full e2e 287 passed. `gh pr merge --delete-branch` then removed the lane worktree through its `node_modules` junction and emptied most of the shared packages; reinstalled with `npm ci`. Lane junctions are now unlinked before a merge, and merges run without `--delete-branch`.

- User additions (2026-12-19): no team dialog, Val's footer, sidebar and About, `x/n` in the header, a gold favicon (`06-val-style-sync.md` §4b). B, C and E running; D after B.

- E merged as #86 (`451af94`): gold favicon from `logo-lol.png` (Val's recipe), About on Val's layout with LoL's names and credits; `PageHead plain` kept, since Val's About has no scope line. Full e2e 287 passed.

- C merged as #87 (`9d1400a`): the filter row pins (`--pin-top` 57px measured, 12px on desktop), chips and rows wait for the filter load, a changed window chip reading Any looks active; full e2e 287 passed. G10 had one failure from lane A, `chip/selected outlineColor` after a mouse pick; allowed in `states.json` (`6f7fd8b`).

- B merged as #88 (`36daa08`): Val's sidebar (Scouting label, team card links to `/teams`, Draft board as a starred nav item), sliding nav mark, footer links only (Riot notice stays on `/terms` and the sheet), header `x/n`. Full e2e 288 passed; frozen-test changes in `proof-tests.md`.

- D started: the team dialog goes.

- D merged as #89 (`9971d60`): the team dialog is gone. `NeedOpponent` shows Val's inline team list, the Draft board Us and Them fields are filter selects (locked after the first step, with the reason), the Change team buttons are gone. `/teams` rings the saved team, so the G4 and G10 ring probes moved there. Full e2e 287 passed; frozen-test changes in `proof-tests.md`.

- The Val style sync is done: lanes A to E merged.

## Open issues at handover (2026-12-19)

- The frozen "map block: an icon dropped on the minimap…" e2e test always skips on LoL (the report editor has no Map button), so it proves nothing here.
- G10 never finds the tab "unselected" state, on the before build or after, so the state check does not cover it.
- The `e2e:visual` baselines are local only (git ignores them) and were built from the final build: they show the build matches itself, not that it matches before.
- `tests/lib/nav/redirects.test.ts` can time out once on a cold first `npm test` on Windows; it passes alone, on rerun and in CI.
- The production minifier rounds `--accent-tint` alpha (0.12 to about 0.122); the before build does the same.
- The sub line on Accuracy and `/teams` sits over the head art: median contrast 7.4:1, worst pixels 3.4:1 at 375 px; LoL's colour kept.
- Seg buttons are 26 px tall on phones (LoL's were 24 px), under the 44 px tap guideline.
- The Start head shows the record twice: in the KPI strip and in LoL's own line.
- Jungle values with long "team games" counts wrap to three lines on phones; the x/n stays whole.
- From before the port, not changed: the Economy gold legend is gold while its line is brand colour.
- Not run: a Railway deploy (deploys are manual).
- Worktrees: `wt-t0`, `refactor/t0`, `wt-lol-before` and `wt-val-src` were removed at handover. The Val style sync recreated `wt-lol-frontend` (integration) and `wt-val-src` (`7549fe08`, read by the gate scripts).
