# 03 Plan, final: port Val's frontend into LoL

Date: 2026-12-18. Phase 5 round 1, round 2 and round 3 findings merged. Base: `refactor/lol-frontend` at `7fd2525` (its `frontend/` equals `c4bc668`). Val source: `../wt-val-src` at `7549fe08`. Before app: `../wt-lol-before` at `86118f8` on the v25 data. Inputs: `03-plan-v2.md`, the four Phase 5 round 1 reviews (API contract, tooling, routing and hosting, shared components; each measured in a dry run), the three Phase 5 round 2 reviews (T0 on measured API answers, shared parts and post-format sizes, lanes L2, L8a and L8b), and v2's inputs: `03-plan.md` (v1), the four phase 4 reviews (completeness, order, risk, colors), `PROGRESS.md`, `01-val-analysis.md`, `02a-lol-analysis.md`, `02-diff.md` (with the §8.1 answers), `docs/features.md` ("Removed"), `AGENTS.md`, `frontend/AGENTS.md`, `../rules.md`.

This plan replaces v1 and v2. It stands alone.

## Changes from v1

Finding IDs: R1-01 to R1-12 are rows C1 to C12 of the completeness review. R2-01 to R2-09 are the order review's own IDs. R3-01 to R3-07 are rows R1 to R7 of the risk review. C-01 to C-14 are rows C1 to C14 of the colors review.

Five decisions of 2026-12-18 settle several findings without the user: state colors are LoL's (D1), shadows from `--shadow-ink` with full state borders kept (D2), data main removed follows main (D3), proof tests frozen at T0 (D4), no new colors beyond the approved list (D5).

| Finding | Result | Where in v2 | Reason if rejected or narrowed |
| -- | -- | -- | -- |
| R1-01 | applied | S5b acceptance (reveal wired); E1 `reveal.spec.ts` under `no-preference`; LA "Page kit" |  |
| R1-02 | applied | S5a (`error-copy` unit test over `ErrorCode`); E1 `errors.spec.ts` |  |
| R1-03 | applied | S6a adds `hooks/use-top.tsx` and `shared/icons.tsx` (`SideDot` only) | `counter-lines` and `use-pin` are not ported: the first words Val's `/flags` rows (out of scope, 02-diff §8.1 #10), the second has no LoL user (L5 keeps its own pin state). |
| R1-04 | rejected |  | Only `routes/matchup.tsx` imports `champion-lists` (grep at `c4bc668`). L7 owns both files. |
| R1-05 | applied in part | C2 | Generic `fix-review` tests are ported. `m-p8` is not: it tests Val's overview prefetch, and LoL has no overview. |
| R1-06 | applied in part | S5b (`index.html` check); C2 (`playwright.config.ts` `testIgnore`) | `e2e/global-setup.ts` only clears the call log and needs no change. |
| R1-07 | applied | L8a and L8b details; V1 |  |
| R1-08 | applied | S5b acceptance |  |
| R1-09 | applied | S5b "Notices"; C4; §10 #12 |  |
| R1-10 | applied | C4 |  |
| R1-11 | applied | S5b (`SNOW` into `pixel-map.tsx`, `pixel-field.tsx` deleted); C3 (each dependency has an importer) |  |
| R1-12 | applied | S5b acceptance (print emulation) |  |
| R2-01 | applied | S4 and S5b file lists; S5b owns `lib/nav/window.ts` | Narrowed: `window-fields` imports only `lib/nav/window`, `./filter-panel` and `./select`. The gap is Val's `splitWindow` and `rangeKey`, which S5b adds. |
| R2-02 | applied | T0 step 3 (keeps `lib/team-tag.ts`); S3 table; S5a files (`team-option.ts`) |  |
| R2-03 | applied | S5a moves the team hooks; S5b deletes `legacy/shell.tsx`; §11 "Legacy files" |  |
| R2-04 | applied | P1 then T0 (§6) |  |
| R2-05 | applied | P1 (before tokens for all 12 pages, keyed by name); S5a absorbs C5 (`pages-after.json`); G2 |  |
| R2-06 | applied | §7 waves; §12 concurrency (e2e and Junie share one slot) |  |
| R2-07 | applied | S5b has no `package.json` change; C3 removes `motion`; §3 #14 |  |
| R2-08 | applied | §7 critical path and lane order |  |
| R2-09 | applied | S5a, S5b, S6a, L8a: moved test files are edits, one owner each |  |
| R3-01 | applied | T0 "Removed with main's API"; §9 rows 2, 5, 7, 8, 13 | The user's sign-off is replaced by D3 ("follow main"). |
| R3-02 | applied in part | T0 step 0 (`docs/refactor/proof-tests.md`); §11; V1 | D4: a PR-body line naming the reason and the plan row replaces the user's approval. V1 checks titles and PR lines, not assertion text. |
| R3-03 | applied | L8b details and acceptance |  |
| R3-04 | applied | L8b details; V1 |  |
| R3-05 | applied | T0 compile map; L5 named specs |  |
| R3-06 | applied | §9 rows 9 and "Player flags"; L3 |  |
| R3-07 | applied | S6b unit tests |  |
| C-01 | applied | §4a; S6a |  |
| C-02 | applied | §4a; S6a |  |
| C-03 | applied | §4a; S5b; L5 |  |
| C-04 | applied | §4a; S6a |  |
| C-05 | applied | S4 edits 6 and 7; G4; §10 #4, #5, #22 |  |
| C-06 | applied | §4a; S4; §10 #13 |  |
| C-07 | applied | G9, G10, P1 |  |
| C-08 | applied | P1 allowlist; G2 |  |
| C-09 | applied | §4a: LoL's focus ring, no offset |  |
| C-10 | applied | §4a |  |
| C-11 | applied | §4a; S6b |  |
| C-12 | applied | §4a; S5b |  |
| C-13 | applied | L8b |  |
| C-14 | applied | §4a; S5b; §10 #10 |  |

41 applied (3 of them in part), 1 rejected.

Not from a review, found while checking: Val's `hooks/use-teams.ts` calls `useFilterValues`; LoL's hook is `useFilters` (02-diff §7.4). S5a adapts it. Main also removed fields outside `/habits` (Jungle follow-up, Economy plates, Head to head preview and word, the report's Fearless tracker and staples). T0's table covers them by the same D3 rule.

## Changes in Phase 5, round 1

Four reviews ran dry runs at `93f28c5` in throwaway worktrees, with nothing committed: the API contract (`p5r1-api.md`), build and tooling (`p5r1-tooling.md`), routing, URLs and hosting (`p5r1-routing.md`), and shared components (`p5r1-components.md`). Facts this plan now uses:

- T0: the orval transformer in T0 step 1 renames `Record` to `TeamRecord`. After regeneration, `tsc` gives 202 errors in 22 files, all under `src/`. Import errors hide about 20 more, so T0 takes two compile rounds. No tsconfig includes `e2e/`.
- S1 and S2: Val's `.oxlintrc.json` gives 0 errors and 127 warnings on LoL's code, with 0 layering errors. `oxfmt --check` flags 86 of 88 files, config and data files included, and one pass is not enough. After the format the build keeps the same 34 asset names (hash stripped) and loses 36 bytes of JS. Files grow by 40 to 80 percent.
- Hosting: one Railway service. The Dockerfile copies `index.html` to `404.html`. FastAPI serves `frontend/dist` with `StaticFiles(html=True)` after the `/api` routes. `LOL_DRAFT_PASSWORD` turns on HTTP Basic for every path but `/api/health`. The frontend has no auth code.
- Components: about 34 Val parts are mapped to their LoL originals with class-swap tables (`p5r1-components.md` §1).

The user settled these points before the merge. They continue v2's D1 to D5.

| # | Decision | Applied in |
| -- | -- | -- |
| D6 | Visible text stays visible. Where a Val part hides text that LoL shows (filter reasons, `Block` `sub`, `Kpi` `note`, the PageHead scope line, the Last N kept label, the default-patch link, the quick bar), the LoL text stays visible, because LoL-only proof tests and the x/n rule read it. The port adds it to the Val part or a LoL wrapper. | S5b, S6a, S6b, LA |
| D7 | Parts with no fit stay LoL-only, in Val's folders: `CompareBars` and `KpiStat`. The P1 `pair` probe moves to Economy. | S6a, P1 |
| D8 | State colors are LoL's. Where LoL has an equivalent part, its exact classes win. A new state with no LoL equivalent uses an existing LoL token and is listed in §10 as a new state on an existing token. Seg idle colors are pinned to LoL sources with an allowlist entry. No new color values. | §4a, §10, P1 |
| D9 | No backend change for hosting. V1 checks the hosted paths. Deep links answer HTTP 404 with the app HTML, as LoL's paths already do. | V1, §12, §13 |
| D10 | LoL's Riot notice line stays in the footer, word for word. | S5b, E1, §10 |
| D11 | Data meaning changes follow main: control wards, the window of habits calls on Head to head, Accuracy, the map floor, e2e raw reads, unavailable windows. M22 is deleted. | T0 |
| D12 | Tooling as measured: repeated format passes, a lint baseline, size-based acceptance for the build. The lint baseline was dropped in round 2 (D14). | S1, S2, G1 |
| D13 | Routing: one table-driven redirect test on the real route tree; Val-only aliases go; the plan's own contradictions are fixed. | S5a, S5b, E1 |

Finding IDs are those of the four files.

| Finding | Result | Where in this plan | Reason if rejected or narrowed |
| -- | -- | -- | -- |
| P5R1-01 | applied | T0 step 5 and acceptance (new test opens a lane answers popover; no allowlist row for `/lane-counters`); L3 named specs; §9 #23 | Chose the test over renaming the row: the endpoint feeds a LoL feature on four pages, and an allowlist row would hide its loss. |
| P5R1-02 | applied | M22 deleted; T0 step 2 |  |
| P5R1-03 | applied | M25; T0 step 2; T0 step 5 (new Objectives test); L4 |  |
| P5R1-04 | applied | M10, M11, M24; T0 step 2; L1 and L7 named specs |  |
| P5R1-05 | applied in part | M26; T0 step 2 and acceptance; L5 | No client-side 8-spot filter: D11 has the copy follow main. |
| P5R1-06 | applied | T0 step 2 (Accuracy); M27, M28; T0 acceptance | The proposed grep would hit the `tests` key `'win_gate'` that the card now reads; it matches `\.win_gate\b` instead. |
| P5R1-07 | applied in part | M24; M12 | M24 reads the top `champions[].banned_against` of `/habits`, not `their_bans[0]`: features.md names `banned_against` as the replacement for `bans_aimed`, which counted every opponent's bans, and D11 has the tile call `/habits` in the matchup's window. M12's field renames are applied as proposed. |
| P5R1-08 | applied | T0 files, step 5 and acceptance |  |
| P5R1-09 | applied in part | M18; T0 step 2 and acceptance; S6b | No reason per entry: D11 says the UI must not claim a reason the contract does not send. A greyed range shows its game count, and one line states the contract's rule. The grep is narrowed so it misses harmless comments. |
| P5R1-10 | applied | T0 step 2 ("Same name, changed meaning") |  |
| P5R1-11 | applied | M29; T0 step 2; S5a errors |  |
| P5R1-12 | applied | T0 step 2 ("Nulls") |  |
| P5R1-13 | applied in part | §9 #1 (the "no live win chance" line stays) | No "contract offers" table: new features are out of scope (§1). |
| P5R1-14 | applied | L3 (credit from `/api/players`); E1 `/terms` test; L9 waits for L3 | The `/terms` test asserts the credit's licence, shared by both sources, so L3 needs no test edit. |
| P5R1-15 | applied | T0 step 2 and acceptance |  |
| API "T0 file list: misses" | applied | T0 files; M24, M27 to M30 |  |
| T-01 | applied | S2 files and acceptance |  |
| T-02 | applied | S2 |  |
| T-03 | applied | S2 (`lint-baseline.txt`); G1; §11; §3 #9; lane table; §13 #17 | Replaced in round 2 by D14: no baseline file. |
| T-04 | applied | S2 acceptance |  |
| T-05 | applied | S1 acceptance |  |
| T-06 | applied | S1 and S3 acceptance |  |
| T-07 | applied | S2 |  |
| T-08 | applied | C1 (note only; S3 unchanged) |  |
| R-01 | applied | S5a (`tests/lib/nav/redirects.test.ts`, keys per page); S5b; C1 | Rows were checked against each page's search reads at `c4bc668`: no page reads `role`, `jungle` reads `window`. |
| R-02 | applied | §8c; S5a acceptance | Option A: those URLs keep their search; the check reads the path and the `h1`. |
| R-03 | applied | S5b files and acceptance; E1 `redirects` |  |
| R-04 | applied | S5a (`TeamNotFound` links to `/`, no `chooseTarget`); S5b switches it to `/teams` |  |
| R-05 | applied in part | V1 hosted check; §12; §13 #14; C4 | No backend `StaticFiles` subclass (D9). A check on Railway after a deploy is the user's: deploys are manual and outside this branch. |
| R-06 | applied | S5a |  |
| R-07 | applied | S5b; E1 |  |
| R-08 | applied | S5a |  |
| R-09 | applied | S5a |  |
| R-10 | rejected |  | Not a regression: both apps set one static title today, and a new behavior is out of scope. |
| R-11 | applied | S5a redirect test (one history entry); E1 Back test |  |
| Routing "E1 additions" | applied | E1 `errors.spec.ts` |  |
| F1 | applied | S6a; §4a; P1 pairs and `pair` probe |  |
| F2 | applied | S6a; §4a; P1 pairs |  |
| F3 | applied | S5b filter parts and unit test; S6b; L1 | The `start-overview.spec.ts` check lands with L1, not S5b: at S5b no page uses the new panel yet, so the spec still tests the legacy one. S5b proves the part with a unit test. |
| F4 | applied | S5b; S6b unit test |  |
| F5 | applied | S6b signature and unit tests | `macro` is left out: T0 removes `macro_sides`, its only use. |
| F6 | applied | §4a; S6a; P1 G9 and G10 allowlists; L2 | Winner buttons and lane pills keep their own LoL classes and do not become `Seg` (D8). |
| F7 | applied | S6a; §4a |  |
| F8 | applied | S6a; §10 #29 |  |
| F9 | applied | S5b |  |
| F10 | applied | S6b; §4a; P1 `head-art` probe |  |
| F11 | applied | §4a; S6a |  |
| F12 | applied | S6a |  |
| F13 | applied | S5b; §4a |  |
| F14 | applied | §4a; S5b |  |
| F15 | applied | S6b acceptance |  |
| F16 | applied | S6b |  |
| F17 | applied | S6a (LoL strings; `use-top` not ported); S4 (no `ui/collapsible.tsx`) |  |
| F18 | applied | S6a (`Section` from Val as is); L8a (`Select` import); L2 (lane pills) |  |
| Components §2, new states 1 to 8 | applied | §4a; §10 #24 to #28 | 1, 2, 3, 6 and 7 are new states on existing tokens. 8 keeps LoL's `bg-background/60`. 4 and 5 are never enabled. |

55 rows: 49 applied, 5 applied in part, 1 rejected.

Found while checking, not from a review: oxlint's `max-lines` and `max-lines-per-function` skip blank lines, so their counts sit below `wc -l` (`draft.tsx` 509 against 533). This plan states sizes by the lint count. `LaneLeaders` opens on Start (`draft-detail.tsx`), the Draft board, Players and Head to head. Old `MatchupOut.bans_aimed` was "the 5 champions every opponent banned most against `team`", which is `banned_against`, not a two-team list.

## Changes in Phase 5, round 2

Three reviews measured, with nothing committed: T0 against two live APIs, before (v25) and after (v71), over 80 paired requests (`p5r2-t0.md`, raw answers in the scratchpad folder `p5r2/`); the Val shared parts built and formatted in a throwaway worktree at `1a26153` (`p5r2-parts.md`); and lanes L2, L8a and L8b read against Val's code and the contract (`p5r2-lanes.md`). Facts this plan now uses:

- T0: 9 silent meaning changes. The plan handled 3, 2 in part, and missed 4: the map grid, three new `WhyCode` values, new `Unit` strings, and `won` records that the privacy floor always hid.
- T0: the 202 first-round errors split into a lead set of 31 and five worker groups of 44, 38, 40, 27 and 22 errors on disjoint files. The second round has 193: 30, 46, 29, 38, 28 and 22.
- Parts: the visible-text props cost about zero net lines. The plan's `PageHead` has complexity 33 (limit 20). Val's `KpiStrip` has 4 fixed columns, and its `BarList` cuts labels at 375 px.
- Lint: oxlint 1.95 and 1.98 have no baseline or suppression feature. After the format, LoL's code gives 143 warnings in `src` and `e2e`, and 0 errors.
- Sizes after the format: 6 lane files are over 400 lines and 12 functions are over 150 lines (§5, "Must split").
- Lanes: LoL's and Val's report stores are nearly the same file, so old drafts load as they are. `/sheet` still requires `opponent`.

The user settled these points before the merge. They continue D1 to D13.

| # | Decision | Applied in |
| -- | -- | -- |
| D14 | Lint: no baseline file and no checker script. Val's size limits stay warnings. G1 is 0 errors. Each PR body gives the oxlint warning count over the files it touched, before and after; in a lane it must not go up. The plan names every file and function that a lane must split. | G1, S1, S2, S3, S5a, LA, §5 "Must split", §11, §13 |
| D15 | Report templates keep LoL's behavior: saved badges survive a template load. `withoutBadges` is not ported. | L8a |
| D16 | No-opponent report: L8b keeps LoL's stand-in team for `/sheet`, which v71 still requires. C2 drops or inverts Val's "/sheet with no opponent" test, with the reason in the PR body. | L8b, C2 |
| D17 | A frozen proof test whose premise main's API removed is edited under the "Removed with main's API" rule, with the measured reason in the table. This holds for `spec.spec.ts` "Vision and fights: kills with no cell at 8+ say so instead of a verdict" (M26). | T0 |
| D18 | Every enum value of the v71 contract that LoL prints has copy (`WhyCode`, `Unit`, `EvalKind`, `NoteCode`), with its meaning taken from the backend code. A unit test walks every `WhyCode` and `Unit` value. | T0, S6a, L8a |
| D19 | The map grid change and the other measured meaning changes are applied as the T0 review proposed. T0 owns them (M17, M26, M31, M32); L5 keeps them. | T0, L5 |
| D20 | T0 runs as a lead and five workers on disjoint file groups, then one merge, one gate run and one PR. | T0, §7 |
| D21 | `PageHead` is split into smaller functions. `KpiStrip` takes its columns from the tile count. `BarList` labels wrap at 375 px. No color changes. | S6a, S6b |
| D22 | Draft board: `lib/draft/series.ts` and a hook, with unit tests; the lanes review's e2e cases; PageHead on the Draft board offers `window` only, never `vs`; a window change keeps the series. | L2 |

Finding IDs are those of the three files. "T0 §1 row 8" and "T0 §2" name parts of `p5r2-t0.md` with no ID.

| Finding | Result | Where in this plan | Reason if rejected or narrowed |
| -- | -- | -- | -- |
| P5R2-T0-01 | applied | M26 frozen-test column; T0 "Execution" step 5; D17 |  |
| P5R2-T0-02 | applied in part | M31; T0 step 2 ("Same name, changed meaning") and acceptance; workers A and E; P1 (before map answers) | Takes the review's "cell bounds" option as an overlap split, not its half-cell widening: measured here, widening moves shares up to 36 points. The 5-point limit holds on wards; kills and deaths at grid 5 get 6, the best measured. |
| P5R2-T0-03 | applied | T0 step 2 ("Every enum value has copy") and acceptance; lead set | The proposed label for `banned_against_opponent` does not match the draft path: there it counts every team's phase-1 bans aimed at the other team (`services/draft/scoring.py` `_phase_one_bans`, `counts.py:95`). The copy follows the backend. |
| P5R2-T0-04 | applied | T0 "Execution"; T0 "Parallel"; §7 wave 1 |  |
| P5R2-T0-05 | applied | M32; T0 step 2; §10 #30 | Kept as a record line with x/n, not gated behind `thin`: it is LoL's own line, and D3 follows what main sends. |
| P5R2-T0-06 | applied | T0 step 2 (`unitLabel`); S6a; L8a |  |
| P5R2-T0-07 | applied | M17; M26 site list; T0 acceptance grep |  |
| P5R2-T0-08 | applied | T0 "Execution" (worker done) |  |
| P5R2-T0-09 | applied | T0 "Execution" (contract memo) |  |
| P5R2-T0-10 | applied | T0 step 2 ("Same name, changed meaning"); T0 acceptance |  |
| T0 §1 row 8 (`n === 0` guards) | applied | T0 step 2 ("Gone") |  |
| T0 §2 (lead e2e step, review checklist) | applied | T0 "Execution" steps 5 and 6 |  |
| P2-01 | rejected |  | D14: no baseline checker. G1 gates errors, and each PR's warning count over its touched files stands in. |
| P2-02 | rejected |  | D14: there is no baseline file to re-path. The before and after count over touched files takes in a split file's old and new paths together. |
| P2-03 | applied | S6b PageHead and acceptance |  |
| P2-04 | applied | S6a `KpiStrip` and unit test; L4 G8 (Jungle at 1440 px) |  |
| P2-05 | applied | S6a `BarList` and unit test; L4 G5 at 375 px |  |
| P2-06 | applied | S6a `BarList` | Took LoL's auto column with `min-w-[7.5rem]` over a fixed `7.5rem`. |
| P2-07 | applied | S6a mapping table |  |
| P2-08 | applied | S6a `Block` and `Verdict`; L1 details |  |
| P2-09 | applied | §5 "Must split"; lane table risks; L2, L4 and L9 details | The review gives `DraftDetail` to L2, but S3 moves `draft-detail.tsx` to `components/start/`, so L1 owns it. |
| P2-10 | applied | S2 files; §3 #14; S1; §11; §13 #13 |  |
| P2-11 | applied | S6a | The prototype's 6 tests went with its worktree; S6a writes them from its bullets. |
| R2-01 | applied | L8a seed test and fixture; L8b id families |  |
| R2-02 | applied | L8a (D15) | Val also strips badges on apply and save (`use-templates.ts:29,35`), so `withoutBadges` is not ported at all. |
| R2-03 | applied | L8a seed test preconditions and the `my-team` = `lyon` case |  |
| R2-04 | applied | L2 files, details and named specs (D22) |  |
| R2-05 | applied | T0 step 2 (renames); L8b layout test |  |
| R2-06 | applied in part | L2 details (D22); new L2 e2e tests | `spec.spec.ts:221` is frozen and already reaches the final URL through the redirect, so it is not edited. L2 adds the lock check on the final URL as a new test. |
| R2-07 | applied | L8b acceptance (new test in `report-print.spec.ts`, print screenshot) | Added as a new test, so the frozen print tests stay as they are. |
| R2-08 | applied | T0 (`hidden?` types in `report-editor.tsx`); S6a (`live`); L8a |  |
| R2-09 | applied | L8a details |  |
| R2-10 | applied | §9 row 9 |  |
| R2-11 | applied | L8b details (D16); C2 |  |
| Lanes "Ordering and overlap" | applied | L2 details (shared files first, in their own PR) |  |

35 rows: 33 applied (2 of them in part), 2 rejected.

Found while checking, not from a review:

- `banned_against_opponent` has two meanings in the backend. Draft scoring (`/forecast`, `POST /draft/board`) uses it for bans aimed at the other team; `/matchup` uses it on `Suggestion.why` for a team's bans against an opponent. LoL renders only `Why` objects, which come from scoring, so the copy follows scoring. `most_played` comes only from `/protect`, which LoL does not call.
- Val's `shared/rate.tsx`, `shared/bars.tsx`, `shared/viz.tsx` and its report editor print `rate.unit` raw. Without `unitLabel` in S6a and L8a, the raw keys T0 removed would come back.
- T0 adds `lib/areas.ts` and two test files under `src/`. S3 must move them, or its "no test in `src`" check fails. S3's table now has the rows.
- T0's worker C edits `routes/report.tsx`, so L8b's byte-for-byte id rule binds T0 too.
- The M31 check needs the before `/maps` answers. They sit only in the scratchpad (`p5r2/b/`), so P1 saves them again if they are gone. The `all` window is used: the default window has no kills or deaths rows before.
- M31's rule was measured here on those answers (`<scratch>/p5merge/areas.py`, read-only). The review's half-cell widening moves area shares up to 36 points; an overlap split of each cell moves them at most 4 (wards) and 6 (kills, deaths). M31 uses the overlap split.
- Val's `window-fields.tsx:47` prints "Not shown: ... too close to another count to keep a single ... private" from `p.hidden`. T0's privacy grep runs only at T0, so S5b now drops that branch and greps for it.
- No other frozen test reads text that M17, M31 or M32 change: `grep -rnE "plates|Jungle and river|Top lane side|Mid lane|Bot lane side|Bases|Most of their|than the league|\bwon\b" frontend/e2e` hits only the Draft board winner buttons and the Players "won" line, which keep their meaning.

## Changes in Phase 5, round 3

One review, measured in a throwaway worktree off `9ac407b` on the v71 client, nothing committed: Val's filter parts (S5b) and `PageHead` (S6b) ported into the plan's folders (`p5r3-filters.md`). Result: 0 new `tsc` errors (202, all legacy, as T0 counts), 41 unit tests pass (30 existing, 11 new), 0 blockers, 3 major, 5 minor. The user settled the three majors:

| # | Decision | Applied in |
| -- | -- | -- |
| D23 | Val's cmdk input has role `combobox` and Val's team search has role `searchbox`. That is the right role for those parts, so the frozen tests that look them up as `textbox` change their locator. This is a locator change, not a feature change. | E1; S6b lanes; §11 |
| D24 | LoL's visible reason text stays. The greyed `vs` shows "Under 2 meetings in <window>", from `Filters.opponents`, not "No games for X". `part-b.spec.ts:93` is not edited. | S6b |
| D25 | Last N chips stay available when an opponent is set, because the v71 API answers 200 there. A frozen test that expects them greyed is edited under the "Removed with main's API" rule. The e2e folder has no such test today (`grep "clear the opponent\|Not with an opponent" frontend/e2e` is empty). | T0 (M29); S5b |

| Finding | Result | Where in this plan | Reason if rejected |
| -- | -- | -- | -- |
| P5R3-01 | applied | E1 (frozen-test locator edits); S6b acceptance; D23 |  |
| P5R3-02 | applied | S6b `page-filters` (`vs`); D24 |  |
| P5R3-03 | applied | T0 M29; S5b filter parts and `filter-panel.test.tsx`; D25 |  |
| P5R3-04 | applied | S6b `TeamKpis` and `PageHead` tests |  |
| P5R3-05 | applied | S5b filter parts and acceptance |  |
| P5R3-06 | applied | S6b `page-filters` |  |
| P5R3-07 | applied | T0 shared set (`jungle.tsx`); L4 builds the same shape |  |
| P5R3-08 | applied | S6b acceptance |  |

8 rows: 8 applied, 0 rejected.

Phase 5 closed. Three rounds ran. Round 3 found only test-locator and copy issues and no design change, so there is no further round.

## Changes during S4

| # | Decision | Applied in |
| -- | -- | -- |
| D26 | Val's card rule covers content cards; state-colour edges, popovers, picker rows and the map frame keep LoL's borders and shadow. The Draft side cards and the next-step card carry `data-border="full"`, which keeps LoL's own border widths, so their 2 px side-colour top edge stays. The champion list and lane answers popovers, the Draft top pick row and the map frame carry `data-card="off"`, so the card rule skips them. State-edge cards keep LoL's borders; their shadow follows §10 #4 (light card shadow in LoL ink, none in dark). No colour change. | S4; §4a; §10 #4, #5 |

## 1. Goal and limits

- LoL ends with Val's frontend layout: folders, shell, routing, shadcn parts, page kit, styling and patterns.
- Every LoL feature keeps working. The checklist in §9 names the proof for each one.
- Data that main's API removed follows main (D3). T0's "Removed with main's API" table lists every widget removed or remapped, with its source.
- Every LoL color stays. State colors in ported parts are LoL's (§4a). The only new colors are the approved additions in 02-diff §6.10 and the card shadow drawn with `--shadow-ink`.
- No backend change, hosting included (D9). No new feature pages (flags, history, protect, replay stay out: 02-diff §8.1 #10).
- Text that LoL shows stays visible text (D6).
- Team marks are badges only. No logos (02-diff §8.1 #7).

## 2. Phases at a glance

| Phase | Tasks | Count | Runs |
| -- | -- | -- | -- |
| Prep | P1 | 1 | first, alone (it holds port 8100 with the before API) |
| Docs | D1 | 1 | any time, beside any task (docs only, no API) |
| Contract | T0 | 1 | after P1; inside it, a lead and five workers (D20) |
| Spine | S1, S2, S3, S4, S5a, S5b, S6a, S6b, E1 | 9 | one after another, except S6a and E1 (§6) |
| Fan-out | L1 to L9, with L8 split into L8a and L8b | 10 | at most 4 lane slots at once |
| Closing | C1, C2, C3, C4, V1 | 5 | C1 with C2 |

26 tasks, plus D1 (diagrams, docs only). One PR each. v1's C5 is folded into S5a.

## 3. Changes to the brief

The order stays: T0, the spine (S1 to S5), the fan-out, then closing. These changes keep that order and make each step provable.

| # | Change | Why |
| -- | -- | -- |
| 1 | P1 added: token diff, color set, shadow, class-token and state-probe scripts, plus before snapshots of all 12 pages. It runs first, before T0. | The brief's acceptance needs "token diff empty apart from approved additions" and "color grep finds only allowed sites". Neither tool exists. G2 and G3 cannot see state colors (C-07). T0 uses G3, and P1 needs port 8100 for the before API. |
| 2 | The CI step `format:check` and the prek `oxfmt` hook move from S1 to S2. | CI runs on every pull request. S1's own PR would go red on code that is not yet formatted. |
| 3 | Unit tests move to `tests/` once, in S3. S1 only adds `tests` to `tsconfig.app.json`. | Git does not track an empty folder. Moving tests in S1 and again in S3 doubles the import churn. |
| 4 | S3 parks the parts Val replaces in a temporary `components/legacy/` folder. Each legacy file is deleted by the task that removes its last importer (§11). C3 deletes what is left. | Val's file names (`shared/rate.tsx`, `shared/section.tsx`, `teams/team-picker.tsx`, `filters/filter-panel.tsx`) collide with LoL's. With `legacy/`, the old and the new part live side by side until each lane switches. |
| 5 | S4 also brings the data-free parts the shell needs: `shared/hint`, `hooks/use-stagger`, `hooks/use-media`, `lib/app/leave`. The filter parts (`filter-panel`, `select`, `window-fields`) come in S5b. | S4 parts read no API data. Val's `filter-panel` imports `window-fields`, which needs `splitWindow` and `rangeKey` in `lib/nav/window.ts`; S5b is the first task that uses the filter parts (`team-list`, `team-picker`). |
| 6 | S5 split into S5a (URL model and routes) and S5b (shell UI). | One PR for both would touch about 60 files and mix a routing change with a visual change. Each half has its own test story. |
| 7 | S6a (shared blocks) and S6b (PageHead and page filters) added before the fan-out. | Every lane "rebuilds its page with PageHead, per-widget filters and cards". Val's PageHead pulls in `page-filters`, which reads `useMaps`, weapons and agent icons. Without one owner, every lane would race on `components/{page-head,filters,shared}` and `lib/stats/rate.ts`. |
| 8 | E1 (e2e harness on the new URLs) moved from closing to right after S5b. | Without it, 13 to 21 tests stay red through the whole fan-out (§8), and no lane can prove its page. |
| 9 | Match report split: L8a (store and editor) and L8b (sheet and page). L8a starts after S5b and S6a. | LoL's editor alone is 1078 lines by the lint count (1132 by `wc -l`), and about 1900 after S2's format. L8a touches no route and no page-search file, so it runs beside S6b and E1. Its `panel` and `own-blocks` import `filter-panel` (S5b). |
| 10 | Jungle joins Objectives (L4). About joins Accuracy (L9). | Jungle is 65 lines and reads `ObjectivesOut.jungle`. About is 82 lines. Both are too small for their own lane. |
| 11 | S5a writes the URL map (`pages-after.json`) and the capture keys. | The URLs are final at S5a (§8c). Lanes need the map for G2, G8 and G10. |
| 12 | `against` is not ported. Legacy `opponent` maps to `vs` on Start, Draft board, Head to head and Match report, and is dropped on the other pages. | In the v71 contract only `/history` takes an opponent filter, and no LoL page calls it. `/habits` lost `opponent` (its params are `window`, `game_number`, `side`). Start's only opponent reader after T0 is `useMatchup`, which is the `vs` meaning. This matches 02-diff §8.1 #2 and Val's `VERSUS_PAGES`. |
| 13 | The team dialog stays for switching (TeamCard, Draft board Us and Them fields). The first-visit auto-open goes. | 02-diff §8.1 #3: `/` goes to the saved team or `/teams`; the dialog stays for switching. |
| 14 | `package.json` is frozen from the S2 merge until C3 (S2 only reorders its keys). `motion` leaves `package.json` in C3. S5b only removes its imports. | Lane worktrees share `node_modules` through a junction. An `npm ci` in S5b would delete `node_modules` under running Vite and `tsc` in S6a, L8a and E1. An installed package with no importer is harmless. |
| 15 | Fan-out runs 4 lane slots at once, not 5 or 6. | The cap is 10 tasks. 4 lane agents, up to 4 Vite servers and 1 API server make 9. The tenth slot is one e2e run or one Junie review, never both. |
| 16 | T0 applies main's removals with a "Removed with main's API" table. | 02-diff §7.3 missed `slots`, `phases`, `blind`, `pick_order`, `specials` and fields outside `/habits` (R3-01). The user decided: follow main (D3). |
| 17 | T0 freezes the list of LoL-only proof tests (`docs/refactor/proof-tests.md`). Any later edit to a frozen test needs a PR-body line. V1 checks the list. | A dropped widget plus an edited spec would pass every gate (R3-02, D4). |
| 18 | §4a fixes the state colors of every ported part, and G9 and G10 check them. | Val's parts bring other state colors under LoL token names (C-01 to C-06, C-09 to C-14). G2 and G3 cannot see that (C-07). |

Conflict with `rules.md` §5, recorded for reviewers: Val drops the `motion` library and `MotionConfig`, and its cards reveal on scroll. The user's standing rule allows card reveal on scroll. Both are listed in §10.

## 4. Shared checks

Tasks cite these by ID.

| ID | Check | Command or method | Pass |
| -- | -- | -- | -- |
| G1 | Gates | `npm run lint`, `npm test`, `npx tsc -b`, `npm run build` in `frontend/`. From S2 on, also `npm run format:check`. | Lint 0 errors. Warnings are not gated here; the PR body gives the warning count over the touched files (§11, "Lint warnings"). All unit tests pass. Build exits 0. |
| G2 | Token diff | `node docs/refactor/screens/tokens.mjs <base> <scratch>/tokens-<theme>.json <theme> frontend <pages file>`, then `node docs/refactor/screens/tokens-diff.mjs docs/refactor/screens/before/tokens-<theme>.json <scratch>/tokens-<theme>.json`, for `dark` and `light`. The pages file is `screens/before/pages.json` before S5a and `screens/pages-after.json` from S5a on. | Exit 0. Pages pair by name. Every custom property whose before value is a color is unchanged. Added or changed keys are only those on the pinned allowlist (P1), each at its exact value. `body` `color` and `backgroundColor` are unchanged. Light `--positive` is `#1f8a55`. |
| G3 | Color set | `node docs/refactor/screens/colors.mjs frontend/src --compare docs/refactor/screens/before/colors.json` | Exit 0. No color literal that is not in the before set, except the 10 badge hexes and `#16181d` (`--badge-ink`). `rgb(0 0 0 / 100%)` never appears. |
| G4 | Shadow, borders and stacking | `node docs/refactor/screens/shadows.mjs <base> <theme> frontend` | Light: a plain `.bg-card.rounded-lg` has `box-shadow: rgb(10, 20, 40) 5px 5px 20px -5px` and `border-width: 1px 0px 0px`. Dark: the shadow is `none` or fully transparent. Both themes: the ringed cards (selected team in the dialog, the next draft step) show their `--brand` ring; the draft game tabs (selected, unselected, dashed unreached), the feature tiles (lead and plain) and the dialog team cards have `border-width: 1px` on all sides with the before border colors and style; a hovered light `.lift` card keeps its idle `box-shadow` (`rgb(10, 20, 40) 5px 5px 20px -5px`), because the before build shows no shadow change on hover (P1 measured idle equal to hover), and a hovered ringed `.lift` card keeps its ring. Grain `body::before` z-index is `-5`; the pixel map canvas is `-10`. |
| G5 | Phone fit | Playwright at 375, 768 and 1440 px, both themes. | `document.documentElement.scrollWidth <= clientWidth` on every page the task touches. Tap targets of new controls at least 44 px. |
| G6 | Route tree | See §11, "Route tree". | `routeTree.gen.ts` is committed only by S5a, S5b and C3. |
| G7 | e2e | `npx playwright test <specs>` against the task's Vite. | The named specs pass. Before a PR: the full suite passes, apart from the tests §8 allows red at that point. |
| G8 | Screenshots | `node docs/refactor/screens/capture.mjs <baseUrl> <scratch>/shots <pages file> frontend` | Attached to the PR as a folder path in the session scratchpad, 375 and 1440 px, both themes, for the pages the task touches. |
| G9 | Class tokens | `node docs/refactor/screens/class-tokens.mjs docs/refactor/screens/part-pairs.json [--only <pair>]` | Exit 0. For each pair whose port exists, the multiset of color-bearing class tokens in the LoL original (read with `git show c4bc668:<path>`) equals the port's, apart from the pair's pinned allowlist. Color-bearing means: `bg`, `text`, `border` (any side), `ring`, `ring-offset`, `outline`, `fill`, `stroke`, `divide`, `decoration`, `accent`, `caret` and `shadow` utilities on a LoL color token, each with its variant prefix kept (`hover:`, `aria-pressed:`, `aria-[...]:`, `data-[...]:`, `disabled:`, `focus-visible:`, `group-hover:`); `opacity-*`; `outline-<n>` and `outline-offset-*`; `ring-<n>`; and every `var(--x)` inside a string. |
| G10 | State probe | `node docs/refactor/screens/states.mjs <base> <theme> <scratch>/states-<theme>.json frontend <pages file>`, then `node docs/refactor/screens/states-diff.mjs docs/refactor/screens/before/states-<theme>.json <scratch>/states-<theme>.json`, both themes. | Exit 0. Every probe in `screens/states.json` gives the before computed values, or the exact value pinned in its allowlist. A probe that finds no element fails, unless its page is not built yet at that task. |

G9 runs in every task that adds a part on the pair list. G10 runs in S4, S5b, S6b, every lane and V1. Probes on parts not yet ported compare the legacy part against before, and they must pass too.

### 4a. Colour rules for ported parts

When a Val part replaces a LoL one, Val's shape, spacing, radius and type come over, and every state color is LoL's (D1). No row here needs the user.

| Part | State | Classes or values (LoL tokens) | Task |
| -- | -- | -- | -- |
| `Seg` (`shared/layout.tsx`) | idle | `border border-input text-muted-foreground hover:text-foreground`, no hover border. LoL's `Segmented` drew one `border-input` round the group (`viz.tsx:96,104`); Val's shape gives each button its own (G10 allowlist, §10 #28). | S6a |
| `Seg` | selected | `aria-pressed="true"`, `border-primary bg-primary text-primary-foreground` | S6a |
| `Seg` | disabled | group `opacity-60`, buttons `cursor-not-allowed`, `aria-describedby` on the group (new optional props `disabled` and `describedBy`) | S6a |
| Draft board winner buttons, lane answer role pills | every state | not `Seg`: they keep their LoL markup and classes (`routes/draft.tsx:185`, `lane-leaders.tsx:36`) | L2 |
| `FilterChip`, chips in `filters/select.tsx`, `map/map-zoom.tsx`, the maps route | idle / hover / off hover / selected | `border-border` / `hover:border-input` / `hover:border-border` / `border-brand bg-accent-tint font-medium text-foreground`; `font-medium` only when selected | S5b, L5 |
| `FilterChip` with `idle` ("Season: Any", "Patch: Any") | idle | `border-input text-muted-foreground` (new state on an existing token, §10 #24) | S5b |
| filter reasons (`Reasons` in `filters/select.tsx`) | greyed option | visible `basis-full text-caption text-faint` text, never `sr-only` and never only in a tooltip (D6) | S5b |
| cmdk option row (`ui/command.tsx`) | highlighted / disabled | `data-[selected=true]:bg-accent` (new state on an existing token, §10 #25) / `cursor-not-allowed opacity-45`; check mark `text-brand` | S4, S5b |
| `Skeleton` (`ui/skeleton.tsx`) | loading | `animate-pulse bg-accent-tint` | S4 |
| `BarList`, `BarItem` | fill | `var(--chart-1)` by default; a `tone` prop gives `var(--chart-3)` (Draft detail, ban bars, Accuracy; Jungle's `chart-3` card went with M16) | S6a |
| `BarList`, `BarItem` | thin sample | hatch `repeating-linear-gradient(45deg, var(--chart-3) 0 3px, transparent 3px 6px)`, full opacity | S6a |
| `BarList` | league tick and legend | tick `bg-foreground`; under the bars, LoL's legend line: a `bg-foreground` swatch and "League" in `text-caption text-faint` | S6a |
| `CompareBars` (LoL part, moved to `shared/bars.tsx`) | bars and legend swatches | `--chart-1` and `--chart-3`, unchanged | S6a |
| `Kpi` | league tick / note | `bg-foreground` (Val has `bg-brand`) / LoL's visible bottom line in `text-faint` | S6a |
| `KpiStat` (LoL part, moved to `shared/viz.tsx`) | value | `text-gold`, unchanged | S6a |
| `Block` | `sub` | visible `mt-0.5 text-label text-faint` line, no Hint (D6) | S6a |
| `Verdict` | empty | `font-semibold` in the foreground color (Val has `text-muted-foreground`) | S6a |
| `Limited` | link | `text-brand-2 underline-offset-2 hover:underline`, kept; Val's `use-top` (`text-accent-text`) is not ported | S6a |
| `HeatCell`, `HeatCellLegend` | thin cell | hatch on `var(--track)`. After T0 the one user is Head to head's "side and pick order by game" card (`side_by_game`); M8 and M14 removed the others. | S6a |
| every ported part | focus | `focus-visible:outline-2 focus-visible:outline-ring`, no `outline-offset-*`. LoL's own offsets stay (`map-explorer` point, `report-editor.css`). | every task that ports a part |
| `Button` | disabled | the LoL site's own opacity, passed in `className` (`disabled:opacity-40` on Draft board Undo, `opacity-45` on an off filter, 50 and 60 where LoL has them) | lanes |
| `Button` | LoL's outlined secondary | `variant="outline"` (`border-border bg-card hover:border-brand`) at every LoL site. Val's `secondary` only on the `/teams` "Load more" button: `bg-raised hover:bg-accent` (new state on an existing token, §10 #26) | lanes, S5b |
| team cards (dialog and `/teams` list) | hover / current team | `.lift` (`--line-strong`, `--lift-bg`), without Val's `hover:border-border` / `border-brand ring-1 ring-brand`, "Scouting now" in `text-caption text-brand-2` | S5b |
| sidebar TeamCard | card | `bg-background/60` (LoL's `shell.tsx:133`), not Val's `bg-raised` | S5b |
| featured Draft board nav item | idle / active | `data-border="full"`, `lift border border-border bg-card shadow-1`, icon `text-brand`, label `text-foreground`, sub `text-faint` / `border-brand bg-accent-tint`, on Val's NavItem shape | S5b |
| `HeadArt` map image | default | one `<img>` under Val's mask; the wrapper has no opacity; the image has `opacity-60 saturate-50`, light `opacity-40` | S6b |
| `TeamKpis` | strip | `bg-raised`, `border-border` dividers, labels `text-faint` (new state on existing tokens, §10 #27) | S6b |
| `.bg-card.rounded-lg` | card | `--card-shadow`; top border only, except `data-border="full"` (LoL's own border widths and colors, so the Draft side cards keep their 2 px side-colour top edge) | S4 |
| popovers, Draft top pick row, map frame | every state | `data-card="off"`: not cards, so the card rule skips them; LoL's full border and `shadow-3` or no shadow (D26) | S4 |
| `.bg-card.rounded-lg.lift` | hover, fine pointer | no shadow change on hover: the card keeps its idle shadow, as before (P1 measured idle equal to hover); a ringed card keeps its ring | S4 |
| report `DARK_PAGE` | dark sheet | `lol` key only; the `val: '#0f1923'` key goes | L8b |
| `TeamTag`, `TeamBadge` (`components/teams`) | badge | `TeamEntry.colour` and `ink`, looked up by slug through `useTeams()`, else `--badge-N` and `--badge-ink` (approved, §10 #3). A badge shows only where a `slug` is passed: sidebar TeamCard, `/teams` list, dialog cards, Head to head `TeamPair`. The report sheet keeps the neutral tag. | S5b |

`data-border="full"` goes on every card with a state border: the draft game tabs, the Draft side cards and the next-step card (D26), the feature tiles (the lead tile's `border-brand/50` is its state; the plain tiles share the component and keep their full `border-border`, as today), the team cards in the dialog and on `/teams`, the featured Draft board nav item, and any lane card LoL draws with `border-brand`.

## 5. Tasks

### P1. Comparison scripts and before snapshots

- **Files:**
  - new `docs/refactor/screens/tokens-diff.mjs`, `colors.mjs`, `shadows.mjs`, `class-tokens.mjs`, `states.mjs`, `states-diff.mjs`
  - new `docs/refactor/screens/part-pairs.json` (G9 pairs and allowlists), `docs/refactor/screens/states.json` (G10 probes and allowlists)
  - `docs/refactor/screens/tokens.mjs` (takes a pages file, keys pages by name, reads `outlineOffset`, `opacity` and the four border widths)
  - regenerated `docs/refactor/screens/before/tokens-{dark,light}.json` (all 12 pages)
  - new `docs/refactor/screens/before/{states-dark,states-light}.json`
  - new `docs/refactor/screens/before/colors.json`, generated from `frontend/src` at `c4bc668`
- **Before capture:** run the before API and Vite from `../wt-lol-before` at `86118f8` on `before-app.duckdb` (v25), as in §12 "Before server". Stop both before T0 starts.
- **Before map answers (for T0's M31 check):** if `<scratch>/p5r2/b/maps_{wards,kills,deaths}_all.json` are gone, save `GET /api/teams/cloud9-kia/maps/{wards,kills,deaths}?window=all` from the before API to that folder before stopping it. Scratchpad only, never git.
- **What:**
  - **tokens-diff:** compares two `tokens.mjs` outputs.

    - Pages pair by name (`start`, `draft`, ...), so before and after URLs may differ.
    - It ignores `--tw-*` and keys that are empty in both files.
    - It fails when a key whose before value is a color changes or disappears.
    - It fails when a key is added or changed that is not on the allowlist, or that differs from its pinned value:
      - `--badge-1` `#e0558f`, `--badge-2` `#14a585`, `--badge-3` `#f07028`, `--badge-4` `#3b8cee`, `--badge-5` `#e5484d`, `--badge-6` `#9bc94f`, `--badge-7` `#d99a0b`, `--badge-8` `#8f9cf7`, `--badge-9` `#4fb8c9`, `--badge-10` `#c76ff0`, `--badge-ink` `#16181d`
      - `--stripe` and `--color-stripe`: `color-mix(in oklab, <before --muted> 30%, transparent)`
      - `--grain`: Val's exact string; `--grain-strength`: `0.05` dark, `0.1` light
      - `--card-shadow`: light `rgb(10 20 40 / 100%) 5px 5px 20px -5px`, dark `0 0 #0000`
      - `--shadow-1` (light): `0 0 #0000`
      - `--font-heading`, `--font-label`, `--tracking-heading`, `--radius*`, `--text-body*`: Val's exact values, read from Val's `styles/index.css`
    - It compares the `body` sample on `color` and `backgroundColor` only. Other element samples are printed for reading, never gated. G10 gates states.

  - **colors.mjs:** lists the distinct color literals per file type (`.css`, `.ts`, `.tsx`).

    - Literals counted: hex, `rgb()`, `rgba()`, `hsl()`, `oklch()` with literal channels, and palette classes such as `bg-black/50`, `text-white`, `bg-red-500`.
    - CSS named colors in declarations and inline styles (`color: red`, `background: white`, `fill: black` and every other CSS named color; not `transparent`, `currentColor`, `inherit`). P1's self-check has a failing fixture for one (Phase 6, Junie).
    - It skips `src/api/generated.ts` and `src/routeTree.gen.ts`.
    - `--compare` fails on any literal not in the given set, apart from the badge values.

  - **shadows.mjs:** opens Start, Draft board (Best of 3, so the game tabs show) and the team dialog. It prints the computed `box-shadow`, border widths, colors and style of: a plain card, a ringed card, the three kinds of game tab, the lead and a plain feature tile, a dialog team card, and a light `.lift` card and a ringed `.lift` card under hover. It prints the `body::before` and pixel-map z-index.

  - **class-tokens.mjs (G9):** reads each pair in `part-pairs.json`: a LoL original (`<path at c4bc668>#<export>`) and a port (`<path>#<export>`). It extracts the export's source, collects the color-bearing tokens (G9), and diffs the multisets. Each pair has an allowlist of exact tokens, and each entry names the §4a or §10 row that allows it. Initial pairs:

    | LoL original (`c4bc668`) | Port | Lands in |
    | -- | -- | -- |
    | inline skeletons (`feature-tile.tsx:63`, `shell.tsx:288`) | `ui/skeleton.tsx` `Skeleton` | S4 |
    | `scout/error-screens.tsx` | `errors/{api-down,error-notice,not-found}.tsx` | S5a |
    | `scout/filter-panel.tsx` chip and options | `filters/filter-panel.tsx` `FilterChip`, `filters/select.tsx` (allow: idle `FilterChip` `border-input`, §10 #24; LoL's option `hover:bg-accent` and focus outline give way to the cmdk row, §10 #25) | S5b |
    | `scout/team-picker.tsx` `TeamGrid` card | `teams/team-list.tsx` card, `teams/team-dialog.tsx` card (allow: "Load more" `bg-raised hover:bg-accent`, §10 #26) | S5b |
    | `scout/team-tag.tsx` `TeamTag` | `teams/team-tag.tsx` `TeamTag` (allow: §10 #3) | S5b |
    | `scout/shell.tsx` nav link, featured link and TeamCard | `app/shell.tsx` NavItem and TeamCard (allow: §10 #10) | S5b |
    | `scout/viz.tsx` `Segmented` | `shared/layout.tsx` `Seg` (allow: `border-primary` and the §4a focus classes; `border-input` moves from the group to each button, §4a, §10 #28) | S6a |
    | `scout/viz.tsx` `BarRows` | `shared/bars.tsx` `BarList`, `BarItem` | S6a |
    | `scout/viz.tsx` `CompareBars` | `shared/bars.tsx` `CompareBars` (moved, empty allowlist) | S6a |
    | `scout/viz.tsx` `HeatCell`, `HeatLegend` | `shared/viz.tsx` `HeatCell`, `HeatCellLegend` | S6a |
    | `scout/viz.tsx` `VerdictBand`, `KpiStrip`, `Kpi`, `KpiStat` | `shared/layout.tsx` and `shared/viz.tsx` `Verdict`, `KpiStrip`, `Kpi`, `KpiStat` (`KpiStat` moved, unchanged) | S6a |
    | `scout/section.tsx` `Panel`, `Card`, `Section`, `EmptyState` | `shared/layout.tsx` `Block`, `shared/section.tsx` `Section`, `EmptyState` | S6a |
    | `scout/rate.tsx` `RateText`, `RateBar` | `shared/rate.tsx` `RateText`, `RateBar` | S6a |
    | `scout/shell.tsx` `PageHead`, `Status` | `page-head/*`, `Status` (allow: the `TeamKpis` strip, §10 #27) | S6b |

  - **states.mjs and states-diff.mjs (G10):** each probe in `states.json` names a page (by name), a locator for the before build, an optional locator for the after build, an action (with an optional per-build route pattern) and the props to read. Props: `color`, `backgroundColor`, `backgroundImage`, the four border colors and widths, `borderStyle`, `boxShadow`, `outlineColor`, `outlineWidth`, `outlineStyle`, `outlineOffset`, `opacity`, and `opacityChain` (the element's opacity times every ancestor's). Hover uses `locator.hover()`. Focus is reached with the keyboard (`Tab`), so `:focus-visible` applies. One probe per line in the file. Probes:

    | Probe | Page | Element and state |
    | -- | -- | -- |
    | chip | players | a window chip in the filter panel: idle, hover, selected, off (greyed), focus |
    | seg | accuracy | the toggle (`aria-pressed`): idle, hover, pressed, focus |
    | bar | start | a ban bar fill (`--chart-1`) and a thin bar (hatch) |
    | bar3 | accuracy | a `chart-3` bar fill |
    | pair | economy | the two `CompareBars` fills and the legend swatches (Economy holds the only `CompareBars` users) |
    | heat | matchup | a thin cell and the legend hatch in the "side and pick order by game" card (`side_by_game`) |
    | skeleton | start, with the habits call held by `page.route`: `**/api/teams/*/draft-habits*` on the before build, `**/api/teams/*/habits*` after | the skeleton fill |
    | card | start | a plain card: borders and shadow |
    | lift | start | a plain feature tile, idle and under hover |
    | lead | start | the lead feature tile |
    | tab | draft (Best of 3) | selected, unselected and unreached game tabs |
    | ring | team dialog | the current team card, idle and hover |
    | disabled | draft | Undo at step 1 |
    | nav | any page | the active nav item and the featured Draft board item |
    | head-art | start | before: the Vision tile's map image (`routes/index.tsx:358`); after: the `HeadArt` image. `opacityChain` in both themes: 0.6 dark, 0.4 light |

    Pinned allowlist at P1, keyed on the element kind, not the probe name:

    - any probed `.bg-card.rounded-lg` without `data-border="full"`: `border-width` `1px 0px 0px` (§10 #5)
    - any probed `.bg-card.rounded-lg` at idle, light: `box-shadow` `rgb(10, 20, 40) 5px 5px 20px -5px`; dark: unchanged from before (§10 #4)
    - a ringed card at idle, light: `box-shadow` `<before ring shadow>, rgb(10, 20, 40) 5px 5px 20px -5px`; dark: unchanged (§10 #4)
    - an unringed `.lift` card under hover, light: `box-shadow` `rgb(10, 20, 40) 5px 5px 20px -5px`, the same as at idle, as before (§10 #4, #22)
    - active nav item `backgroundColor`: the before `--accent-tint` (§10 #10, the marker becomes the item's own fill)
    - `Seg` buttons, in every probed state: `border-width` `1px` on all sides (before 0); border color the before `--input` when idle, hovered or focused, and the before `--primary` when pressed (§4a, §10 #28)

    A later entry needs a §10 or §4a row.
- **Depends on:** none.
- **Parallel:** none. It holds port 8100 with the before API.
- **Acceptance:**
  - tokens-diff of `before/tokens-dark.json` against itself exits 0. A copy with `--positive` edited exits 1. A copy with `--stripe` set to `#1c1c1f` exits 1.
  - `before/tokens-{dark,light}.json` each hold the 12 pages of `before/pages.json`.
  - `colors.mjs --compare` on the head exits 0. `before/colors.json` lists the §6.6 sites: `#586372`, `#d8dee5`, `#fff`, `#0a1428`, `#0f1923`, `#a7b0bc`, `#3c4a60`, `#0e1624`, `bg-black/50`, `rgb(0 0 0 / .25)` and the paper palette.
  - class-tokens: LoL `Segmented` against itself exits 0. Against Val's `Seg` with an empty allowlist it exits 1 and names `bg-primary` and `bg-accent-tint`.
  - states-diff of `before/states-dark.json` against itself exits 0. A copy with the chip's idle border color edited exits 1.
  - `before/states-{dark,light}.json` hold a value for every probe. The PR lists any probe that found no element on the before build, with the reason.
- **Risk:** medium. The probes must find the same state in two different DOMs. Role and name locators keep that small.

### D1. Architecture diagrams

- **Files:** new `docs/img/2026-12-18-{frontend-before,frontend-after,url-model,color-layers,refactor-plan,request-flow-after}.svg`; a short "Diagrams" section at the end of `docs/refactor/02-diff.md`; two lines next to the existing two links in `docs/backend-guide.md`. No frontend source change.
- **What:** six hand-written SVGs in the style of `docs/img/2026-12-12-request-flow.svg` and `2026-12-12-architecture.svg` (same canvas color, white boxes, arrow marker, fonts and palette).
  - `frontend-before`: the frontend at `c4bc668`: the flat routes and redirects, `components/scout` grouped by role, `lib/`, `src/data`, the old generated client, `ScoutClient`, zustand, URL search state, storage keys, the Vite `/api` proxy, the API and the app database.
  - `frontend-after`, target: the `/teams/$team/<page>` routes, `/teams`, `/terms`, `/privacy` and the `$` splat; Val's folders; the two layering lint rules as labelled arrows; the v71 client with the `Record` to `TeamRecord` transformer; `ScoutClient`; the theme store and the storage keys.
  - `url-model`, target: old URL to new URL for every page (§8c), the `opponent` to `vs` rule, the aliases and the first visit.
  - `color-layers`, target: LoL tokens, Tailwind names, ported Val parts and the §4a state-color rule, the approved additions as a side box, and gates G2, G3, G9 and G10.
  - `refactor-plan`: the 26 tasks and D1 by phase, the critical path, the "during" screenshot point after S5b and the 4 lane slots.
  - `request-flow-after`, target: a team route to an answer, an empty state, an error or the API down banner.
  - Eyebrows of the four target diagrams say "TARGET". C4 refreshes them.
- **Depends on:** none (docs only).
- **Parallel:** with any task. It takes no API, no Vite and no e2e slot.
- **Acceptance:**
  - The six files exist, and each parses as XML (`node` with a DOM parser, or `python -c "import xml.dom.minidom,sys; xml.dom.minidom.parse(sys.argv[1])"`).
  - Each renders in headless Chrome to a PNG in the scratchpad, and the PNG shows no overlapping or clipped text.
  - Each file is under about 15 KB, has `role="img"` with a `<title>` and a `<desc>`, and uses only the colors of the two 2026-12-12 files.
  - `02-diff.md` and `backend-guide.md` link all six.
- **Risk:** low. A diagram can drift from the code, which C4's refresh covers.

### T0. Move every page onto the v71 contract

- **Files:**
  - new `docs/refactor/proof-tests.md`
  - `frontend/orval.config.ts`
  - `frontend/src/api/generated.ts` (regenerated)
  - `frontend/src/routes/*.tsx`
  - `frontend/src/components/scout/*.tsx`
  - `frontend/src/lib/{rate,window,team-tag,flags}.ts` and their `*.test.ts`
  - new `frontend/src/lib/areas.ts` and `frontend/src/lib/areas.test.ts` (M31), new `frontend/src/components/scout/why-text.test.tsx` (D18); S3 moves all three
  - `frontend/e2e/app.ts`
  - `frontend/e2e/part-b.spec.ts` (`opponents[].games` becomes `played`; two new tests, step 5)
  - other spec files, only for the rows of the "Removed with main's API" table
  - `docs/refactor/PROGRESS.md` (Removed table and e2e baseline)
  - Who edits which file: "Execution" below. The lead owns the shared set, `e2e/`, `proof-tests.md` and `PROGRESS.md`; each worker owns one disjoint group.
- **What:** 0. **Freeze the proof tests.** First commit of the branch: `docs/refactor/proof-tests.md`, one row per proof test of §9 and its storage table, with spec file, exact title at `c4bc668` and §9 row. Generic entries in §9 ("`part-b.spec.ts` Start tests (2)") become exact titles here.
  1. **Rename `Record`.** In `orval.config.ts`, add this inline `input.override.transformer`. orval 8.50 types it as `InputTransformerFn = (spec) => spec` (`node_modules/@orval/core/dist/index.d.mts:1921-1925`). It worked in the dry run: after `npm run api`, `export interface Record ` counts 0 and `export interface TeamRecord` counts 1, and `Partial<Record<Role, string>>` compiles.

     ```ts
     input: {
       target: '../contract/openapi.json',
       override: {
         transformer: (spec) => {
           const out = JSON.parse(JSON.stringify(spec).split('#/components/schemas/Record"').join('#/components/schemas/TeamRecord"'))
           out.components.schemas.TeamRecord = out.components.schemas.Record
           delete out.components.schemas.Record
           return out
         },
       },
     },
     ```

     One `$ref` points at it: `HabitsOut.record`. `HistoryOut.record` and `series_record` are `Rate`s (02-diff §7.2 is wrong there).

  1. **Fix every compile error.** Expect two rounds: 202 errors in 22 files first, then about 20 more that the import errors hid (`Jungle.follow_up`, `target_bans`, `specials`, `phases`, `blind`, `slots`, `pick_order`, `ban_phase1`, `league_picked`, `LaneCounters.leaders`, `StageSummary.league`, `Coverage.short`, and `Rate.hidden` in `draft-calls.tsx` and `draft-detail.tsx`). Use this map (02-diff §7.3 plus the dry run):

     - **Hooks:**
       - `useLanes` becomes `useLaneCounters` (same params). `lane-leaders.tsx` renames `leaders` to `stronger`. `LaneCounter` is `LaneAnswer` renamed, with the same fields, so the Draft board's `AnswersLeft.open` reads `met`, `lane_games`, `own_games`, `edge_gold` and `champion` unchanged.
       - `useDraftHabits` now targets `/habits` and returns `HabitsOut`. It takes no `opponent`: drop it at `routes/index.tsx:119`. `/habits` ignores a leftover `opponent` and answers 200, so only the compiler would catch it.
       - `useFearless` now names the POST mutation (body `LedgerIn`), and `useLedger` is gone. `draft.tsx` imports the old history query and the new mutation under one name, so the PR first moves the Fearless history to `HabitsOut.fearless`, then wires the mutation.
       - `useJungle` is replaced by `ObjectivesOut.jungle`. `usePreviewRoute` becomes `useForecastRoute` (same params).
     - **Renames:**
       - `window` becomes `scope` in every answer (`scope.window`, `scope.played`). The query param stays `window`. The fallback note reads `scope`, on `PlayersOut` and in Start's note (`routes/index.tsx:132,142`) too.
       - `games` becomes `played` on 12 reads only: `TeamEntry`, `HealthOut`, `WindowEntry`, `PatchEntry` and `OpponentEntry` (numbers), and `Player.games` (a `Rate`, now `Player.played`). `PoolChampion.games`, `HeadToHead.games`, `MacroLine.games`, `MapOut.games` and `HabitsOut.games` keep the name. No blind rename.
       - `Filters.game_numbers` is replaced by `slices`. `macro_sides` is gone, and with it the `macro` prop of `LolFilters`: macro pages read `Filters.sides`.
       - `ChampionStat.league_picked` becomes `league`. `FirstSide` and `FirstTake` `league_for_sides` become `league`. `ObjectivesOut.league` becomes `competition`.
       - `MapOut.estimated` becomes `evidence === 'estimated'`. `MapOut.window.games` becomes `scope.played`; `window.value` becomes `scope.window`.
       - `SheetOut.bans_on_us` becomes `our_bans` (same description: the team's 5 most frequent bans against `opponent`). Its elements are `Suggestion`, not `TargetBan`: the champion is `subject` (was `champion`), `rate` keeps its meaning, and `others` is gone. The tile id stays `aimed:${subject}`, the same string as before. L8b's byte-for-byte rule on tile ids, `Ed` keys and row titles binds T0's edits to `routes/report.tsx` too.
     - **Gone:** every `Rate.hidden` branch is deleted, including the object literals with `hidden: false` (`maps.tsx:145`, `rate.test.ts:5`), which compile without error. Where a `hidden` check also guarded an empty rate, the `n === 0` guard stays. Both `hidden?:` fields in `report-editor.tsx` go (`rateBadge` at line 219 and `KeptTile`'s `rate` at line 222). The `below_privacy_floor` sentence goes, and so does every other privacy-floor sentence (`players.tsx:30-31`, `filter-panel.tsx:33,231,278,286`, `error-screens.tsx:17`).
     - **Every enum value has copy** (D18; the compiler sees none of these, because the maps are `Record<string, string>` today):
       - `why-text.tsx`: the map is typed `Record<WhyCode, ...>`, so a later code is a compile error. Measured: 9 of 32 `/forecast` reasons (cloud9-kia against lyon) and 28 of 87 Draft board reasons after 3 bans use a new code, and today they print `undefined 8/15`. The three new codes, with their meaning from `backend/src/lol_draft`:
         - `banned_against_opponent`: in draft scoring, every team's phase-1 bans aimed at the other team, x of n of that team's games (`services/draft/scoring.py` `_phase_one_bans`, `counts.py` `bans_against`). Copy: "Teams ban it against the other team in phase 1:".
         - `team_banned_versus`: the acting team's phase-1 bans in its games against this opponent this season, x of n meetings (`counts.py` `versus_bans`). Copy: "This team bans it against this opponent in phase 1:".
         - `most_played`: one of the team's most played picks (`services/counters.py` `protect`). Only `/protect` sends it, and LoL does not call it; it still gets copy: "One of this team's most played picks".
         - `why[].phase` is null in 55% of reasons (18% before). The "any phase" fallback stays.
       - `lib/rate.ts` gets `unitLabel`, a `Record<Unit, string>`: `teamgames` is "team games", `playergames` is "player games", `chances` (games where the champion was still open) is "games when open"; every other value prints as its own word. Every site that prints `rate.unit` uses it: `rate.tsx:23`, `viz.tsx:30,128,193`, `objectives.tsx:214`, `report-editor.tsx:219`. The literal header "League team-games" (`objectives.tsx:166`) becomes "League team games".
       - `accuracy.tsx`: the `EvalKind` labels and the `noteText` cases become `Record<EvalKind, ...>` and `Record<NoteCode, ...>`.
       - Unit tests: `why-text.test.tsx` renders `WhyText` for every value of `Object.values(WhyCode)` and finds non-empty text with no "undefined"; `rate.test.ts` checks that `unitLabel` gives non-empty text for every value of `Object.values(Unit)`, and that `teamgames`, `playergames` and `chances` do not print their key.
     - **Accuracy** (`accuracy.tsx`):
       - `EvalRow.scope` becomes `lists` (same values `all`, `sure`, `open`).
       - Add labels for the new `EvalKind` values `instead_in_list` and `next_game_in_list`.
       - The win-gate card reads the `tests` rows `win_gate`, `win_draft` and `win_estimate`, each with its x/n (M28). `evaluation` has no win-gate rows.
       - The "What is true across the league?" cards go (M27): the 5 `notes` carry no rates, and no `tests` row carries the 9 old facts.
       - Drop the `noteText` cases for the removed `NoteCode` values `cs`, `control_wards` and `streak_baseline`.
     - **Windows on Head to head (M10, M11, M24):** with no `window` in the URL, `/matchup` picks one window for the pair, while `/habits` picks each team's own default. For `cloud9-kia` they differed in 17 of 23 pairs. Every `/habits` call that serves Head to head or the Start Head-to-head tile waits for the matchup answer and passes `window: m.scope.window`. Start's own `/habits` calls keep Start's window.
     - **Same name, changed meaning** (the compiler sees none of these):
       - Control wards (M25): `ObjectivesOut.control_wards` is now `ControlWards`. `team` and `league` are wards bought per minute (1.10 and 1.16 for `cloud9-kia`), and the old share past the halfway line is `placed` (x/n wards). The label "Control wards past the halfway line" shows `placed`. `team` and `league` show only as "bought per minute", with two decimals and `games` x/n. It compiles today because `ControlWards` still fits the `line` prop, so a coach would read about 110%.
       - Vision (M26): `MapOut.team` and `PhaseEntry.cells_kept` count every cell with a spot, and `MapOut.minutes` keeps minutes from one game. Every sentence that claims the 8-spot floor or the one-game cut changes to say what is counted (`maps.tsx:54,85,126,141,171-179,233,239`). A phase is greyed only when it has no cell. The map note keeps its opening "N of their T <noun> in G games fall", which a frozen test reads.
       - Pools: `ComfortLeft.champions` and `EmptyPool.champions` are now a decayed pool (half-life 20, score at least 1.5), not "3+ games this season". Reword `draft.tsx:487` and the empty-pools sub on Head to head to "pool champions (recent games, weighted)". Headings stay ("Comfort picks left" is in a frozen test).
       - `Player.thin` is now under 8 games (was 10), `Filters.patches` keeps 1-game patches, and league baselines leave out the team itself ("every other team"). Copy that states the old rule changes with it.
       - League baselines, measured: Objectives `league_games` 882 became 740 (`turrets[].league` 792/882 became 660/740); Jungle league blue 17/32 became 9/20 and red 24/32 became 8/12, since its set is the split's meetings without the team. The league lines on Jungle, Objectives, Economy and Start compare against other teams only, so a percent can move about 8 points for the same games. No code change: the PR shows these before and after numbers, and no copy holds a fixed league count.
       - Map grid (M31): `grid` and `frame.grid` are 10 for wards and 5 for kills and deaths (all were 20), so cells are 4 and 16 times larger, and `u`, `v` are the new cell centres. Vision's `areaOf` (`maps.tsx:37-43`) has bands tuned to 0.05-wide cells: the mid band `abs(u+v-1) < 0.2` holds 7 diagonals at grid 20, 3 at grid 10 and 1 at grid 5. Measured with the page's own function, area shares moved (wards jungle 26% to 40%, kills jungle 29% to 18%), partly from the cells now kept, so "Most of their ... are in the ..." and "More ... than the league" can flip. `areaOf` moves to `lib/areas.ts` and takes the grid. The bands stay as they are, and an area takes a cell's count in proportion to the part of the cell's square inside it (the review's "cell bounds" option). Measured in this merge on the `all` window, re-binning the before 20-grid answers: this rule moves no area share more than 4 points on wards (grid 10) and 6 on kills and deaths (grid 5). Classing by the centre alone moves shares up to 19 points, and widening every band by half a cell up to 36, so neither is used. The copy names the grid ("map cells 10 by 10" for wards, "5 by 5" for kills and deaths). The heat radius was `1.35 / grid` (`map-explorer.tsx:137-141`, Start's Vision tile `index.tsx:358`): 1.35 cells, set on sparse 20-grid cells under the 8-spot floor. On cells 4 and 16 times larger, with every cell drawn, the blobs added up to one even patch on wards, kills and deaths (measured in T0's screenshots). T0 sets `heatRadius(grid) = 0.7 / grid` (0.07 of the map width for wards, close to the 0.0675 before; 0.14 for kills and deaths) and the heat weight `(perGame / max) ** 2`, both exported from `map-explorer.tsx` and used by Start's tile, so the top cells of "Where exactly?" read as separate peaks and low cells stay dim. No color or token changes. Unit test `areas.test.ts`: area shares at grids 20, 10 and 5, with a cell that straddles a band edge split between two areas.
       - `won` records (M32): `starts[].won`, `after_win.combos[].won`, `after_loss.combos[].won` and `league_won` were hidden with 0/0 in every before answer and now carry counts (`starts`: 33/46, 17/23, 16/31, 24/42). LoL's own "won x/n" line under "Which start do they take?" (`habits-extra.tsx:91-95`, drawn when `s.won.n > 0`) now shows on every start. It stays as a record with x/n and no verdict word; the contract calls it "A record: no test shows it repeats" (§10 #30).
     - **Unavailable windows (M18):** `Filters.unavailable` holds only patch ranges (under 10 games or over 3 of the team's patches) and sends no reason. It never lists a `last-N` window. A greyed range shows its game count (`played`), and one line states the contract's rule: "Patch ranges under 10 games or over 3 patches are not served." Delete the `last-` branch (`filter-panel.tsx:250-253`) and the `why()` text (`filter-panel.tsx:286`).
     - **Last N (M29):** `/matchup` and `/sheet` now answer 200 for a last-N window with an opponent, and `Filters.opponents` then lists the latest N games of both teams. Delete the `isLast` off-reason (`lol-filters.tsx:72`, `opponent-select.tsx:19`) and the dead `last_window` and `last_with_opponent` reasons (`error-screens.tsx:52,54`). The opponent field follows `Filters.opponents` in every window. The Recent (Last N) chips are not greyed when an opponent is set either: delete `lastOff` (`lol-filters.tsx:114`, `filter-panel.tsx:38,247,252`), the text "Not with an opponent: clear the opponent first" (P5R3-03, D25). The v71 API answers 200 there. A frozen test that expects the chips greyed is edited under this row.
     - **Nulls to handle, never to "fix" by adding a param:**
       - `ObjectivesOut.jungle` is null when `side` is sent and for teams with no known start. The Jungle page and Start's card call `useObjectives(team, { window })` with no `side`.
       - `HabitsOut.fearless` is null with `game_number` or `side`. The Draft board's Fearless history calls `/habits` with `window` only, as today (`draft.tsx:262`).
       - The jungle read stays per season (n is 78 for `all`, `2026`, `last-5` and an event), so the Jungle page's "the window filter does not apply here" stays true.
       - `EconomyOut.gd15`, `gold` and `closes_when_ahead` are null only with `player` or `role`, which no LoL page sends. `tsc` still asks for the null case (15 errors): show the empty state.

  1. **Team tags:** use `TeamEntry.tag`. Keep `lib/team-tag.ts` and its test: Val's `use-teams.ts` falls back to `teamTag(t.name)` when a tag is empty.

  1. **Player countries:** keep `player-countries.json` for now. L3 switches to `/api/players`.

  1. **Coverage allowlist and e2e reads:**

     - In `e2e/app.ts` `unusedEndpoints`, remove `GET /api/champions/{champion}/lanes`. Add `GET /api/teams/{team}/flags`, `/history`, `/protect`, `/replay` and `GET /api/players`. Add no row for `/lane-counters`: the old `/lanes` row passed only because it was allowlisted, since no spec opens a lane answers popover.
     - New test in `e2e/part-b.spec.ts`, "Players: a lane answers popover asks the API and shows x/n": it opens the first "<champion> answers" popover on Players (`players.tsx:112`) and expects an x/n figure. `z-api-coverage.spec.ts` then sees `/lane-counters` called.
     - New test in `e2e/part-b.spec.ts`, "Objectives: the control wards share is x/n wards and at most 100%" (M25).
     - `e2e/part-b.spec.ts:95` reads `opponents[].games`. Rename it to `played`. With the old name, `met` is empty, `never` becomes a team met 7 times, and the frozen test "opponent filter: a team never met in the window is greyed" fails. This is a contract rename, named in the PR, with no M row. No tsconfig includes `e2e/`, so `tsc` never sees such reads.
     - Add both new tests to `docs/refactor/proof-tests.md`.

  1. **Removed with main's API.** Apply the table below. Complete it from the compiler: every widget, filter or sentence that loses its field gets a row. A row's source is a `docs/features.md` "Removed" row, or "contract only" when main dropped the field with no such row. Contract-only rows follow main too: removed, or rebuilt from the field the contract's own description names. The T0 PR lists the contract-only rows in one block, so the user sees them. The table goes into the PR body and `PROGRESS.md`.

  1. **Proof test edits.** Each edit to a frozen test cites its table row in the PR body (D4). A frozen test whose premise main's API removed is edited under its table row, with the measured reason (D17).

#### Execution: a lead and five workers (D20)

One PR, one branch `refactor/t0`, cut from `origin/refactor/lol-frontend`. The PR cannot go green in parts, so the workers branch from the lead's shared-set commit (step 2) onto sub-branches `refactor/t0-a` to `refactor/t0-e`, each in its own worktree. Sub-branches are never PRs. The lead is the Opus reviewer; workers run on Sonnet or Opus. Slots: the lead and 5 workers make 6. No Vite and no e2e during the worker step.

1. **Lead, commits 1 and 2.** First commit: `docs/refactor/proof-tests.md`. Second: the `orval.config.ts` transformer, `npm run api`, the two `Record` greps of the acceptance, and `generated.ts`.

1. **Lead, commit 3: the shared set.** These files are imported by many routes, so they are final before the workers start. After this commit `tsc` shows only worker-file errors: 171 in round 1 (202 minus 31), then 163 in round 2 (193 minus 30).

   | File (`frontend/src/`) | tsc errors | Imported by |
   | -- | -- | -- |
   | `lib/rate.ts` (also `unitLabel`) | 1 | 12 files |
   | `lib/rate.test.ts` | 1 | none |
   | `lib/window.test.ts` | 1 | none |
   | `components/scout/rate.tsx` | 2 | 15 files |
   | `components/scout/viz.tsx` | 4 | 10 files |
   | `components/scout/shell.tsx` (`useScouting`, `PageHead`, `TeamEntry.played`, `HealthOut.played`) | 5 | 9 routes |
   | `components/scout/lol-filters.tsx` | 14 (13 in round 2) | 8 files |
   | `components/scout/opponent-select.tsx` | 1 | matchup, report |
   | `components/scout/lane-leaders.tsx` | 2 | draft-detail, draft, matchup, players |
   | silent, no tsc error: `components/scout/filter-panel.tsx` (M18, privacy copy), `error-screens.tsx` (M29), `why-text.tsx` and `why-text.test.tsx` (D18) | 0 | lol-filters, shell, draft, matchup |

   Before the workers branch, the lead writes a contract memo in the PR description. It is the workers' only coupling:

   - `LolFilters` props: `kinds`, `answer?: ScopeOut | null`, `defaultWindow`, `quick`. `games` and `macro` are gone, so D and E drop `macro` from their calls.
   - `PageHead` takes `answer?: ScopeOut` and reads `answer.window` and `answer.played`. `jungle.tsx:22` builds a `ScopeOut`-shaped object: `{ window: seasonOf(j.split), played: j.team.n }`, since only `window` and `played` are required. The old `{ value, games }` shape does not compile (P5R3-07).
   - `RateText`, `solid`, `confident`, `percent` and the `LaneLeaders` props are unchanged. `useLaneCounters` replaces `useLanes` inside `lane-leaders.tsx`.
   - `WhyText` handles every `WhyCode`. `unitLabel` covers every `Unit`.
   - `map-explorer.tsx` keeps the signatures of its exports `cellsOf` and `allSpots`: A uses them for the Start tile, and E owns the file. E may add exports, never change one.

1. **Workers, on disjoint file groups.** Counts are tsc errors in round 1 / round 2.

   | Worker | Files (`frontend/src/`) | Errors | Rows and notes |
   | -- | -- | -- | -- |
   | A, Start | `routes/index.tsx` 15/14, `components/scout/habits-extra.tsx` 13/21, `components/scout/draft-detail.tsx` 16/11 | 44/46 | M1 to M9, M24 (the tile waits for `/matchup`, then calls `/habits` with `m.scope.window`), M32; drop `opponent` at `index.tsx:119`; fallback note at `:132,142`; the Jungle card calls `useObjectives(team, { window })` with no `side`; Start's Vision tile at `:349-362` (M31) |
   | B, Draft board, Players, Accuracy | `routes/draft.tsx` 6/5, `components/scout/draft-calls.tsx` 8/1, `routes/players.tsx` 10/10, `routes/accuracy.tsx` 14/13; silent: `components/scout/draft-board.tsx` | 38/29 | `useFearless`: the history moves to `HabitsOut.fearless` first, then the POST mutation is wired (two commits); M21, M30; the `draft.tsx:487` reword; `Player.games` to `played`; M27, M28; `EvalRow.scope` to `lists`; the `EvalKind` and `NoteCode` maps (D18) |
   | C, Head to head, Report | `routes/matchup.tsx` 20/19, `components/scout/champion-lists.tsx` 1/0, `routes/report.tsx` 19/19; silent: `components/scout/report-editor.tsx` | 40/38 | M10 to M15, M23; the `Suggestion` empty state; both `/habits` calls with `m.scope.window`; M19, M20; `bans_on_us` to `our_bans` with `subject` and the same ids; the two `hidden?:` types; no heading left without a tile (`part-b.spec.ts` "every printed heading has something under it") |
   | D, Economy, Jungle | `routes/economy.tsx` 25/24, `routes/jungle.tsx` 2/4 | 27/28 | M16; M17; the null `gd15`, `gold` and `closes_when_ahead` (15 errors, empty state); `PlayerLine.off`; drop `macro` |
   | E, Objectives, Vision | `routes/objectives.tsx` 15/15, `routes/maps.tsx` 7/7; silent: `components/scout/map-explorer.tsx`; new `lib/areas.ts`, `lib/areas.test.ts` | 22/22 | M25; `league_for_sides` to `league`; `competition`; M26 (with `maps.tsx:303` and `map-explorer.tsx:122`); M31; the "League team games" header; drop `macro` |

   Sum: 31 + 44 + 38 + 40 + 27 + 22 = 202 in round 1, and 30 + 46 + 29 + 38 + 28 + 22 = 193 in round 2. The only import between worker groups is `index.tsx` to `map-explorer.tsx`, which the memo freezes. `routeTree.gen.ts` shows as changed from CRLF churn: every worker runs `git checkout -- frontend/src/routeTree.gen.ts` before a commit. `PROGRESS.md` and the PR body are the lead's.

   A worker is done when `npx tsc -b 2>&1 | grep -E "<its files>"` prints nothing (`tsc` is project-wide, so a worker never sees a green build, only its own files clean), `npx oxlint <its files>` gives 0 errors, and the greps of its rows pass.

1. **Lead: merge.** Merge A to E into `refactor/t0` with `git merge --no-ff`; the groups are disjoint, so there is no conflict. `tsc -b` must then give 0. A residual error sits in a seam (a prop or an export): the lead fixes the seam, never a worker's file. Then G1 and the acceptance greps.

1. **Lead only: e2e edits and the run.** No tsconfig covers `e2e/`, and one owner keeps five hands off `part-b.spec.ts`. Frozen-test edits, each with its PR-body line:

   | Test | Edit | Row |
   | -- | -- | -- |
   | `spec.spec.ts` "judge question 1: slot-by-slot repeats and bans against this opponent" | drop the slot assertion; rename "judge question 1: bans aimed at them, with x/n games" | M1, M5 |
   | `spec.spec.ts` "macro context: Jungle shows the start side and scuttle follow-up with x/n" | drop line 163 (its `team-games` text goes with it); rename "macro context: Jungle shows the start side with x/n" | M16 |
   | `part-b.spec.ts` "Vision: a phase with no kept cell is greyed with its reason in view" | the new asserted sentence (`:51`) | M26 |
   | `spec.spec.ts` "Vision and fights: kills with no cell at 8+ say so instead of a verdict" (`:214`) | rewrite with a `page.route` that answers `team.rows: []` (the pattern of `part-b.spec.ts:42-46`) and the new empty-state wording; rename "Vision and fights: kills with no cell say so instead of a verdict" | M26 (D17) |
   | `part-b.spec.ts:95` | `games` to `played` | contract rename, no M row |
   | `e2e/app.ts` | remove the `/lanes` row, add the 5 rows | "What" step 5 |
   | new "Players: a lane answers popover asks the API and shows x/n" and "Objectives: the control wards share is x/n wards and at most 100%" | add to `proof-tests.md` | "What" step 5 |

   Renamed titles are updated in `proof-tests.md`. Then the E0 and E0-spec baselines, from one full-suite run.

1. **Lead: review checklist.**

   1. `git diff --name-only <shared-set commit>..refactor/t0-<x>` lists only that worker's files. Any other file is a violation.
   1. `tsc` 0, lint 0 errors, unit tests, build. `generated.ts` has `TeamRecord` once and `Record` zero times.
   1. Every acceptance grep below passes.
   1. Every M row (M1 to M32, apart from M22) has a diff hunk. Every contract-only row is in the PR block.
   1. Null cases: no `side` on the Jungle or Start jungle calls; `useDraftHabits` has no `opponent`.
   1. Windows: every Head to head and Start tile `/habits` call carries `m.scope.window` (C's and A's call sites).
   1. Silent files were edited by their owner: `filter-panel.tsx`, `error-screens.tsx` and `why-text.tsx` (lead); `draft-board.tsx` (B); `report-editor.tsx` (C); `map-explorer.tsx` (E).
   1. Numbers read on screen, not only compiled: Objectives control wards show `placed` x/n (at most 100%); Vision area shares against the cell grid; Start's start cards; Head to head and Draft board reasons show no "undefined" (the rendered page text has none).
   1. Visible-copy sweep: privacy, "one game", "8+", "under 8", "league facts", "team-games", "pick blind" (P5R1-09).
   1. The second compile round leaves no `any`: `tsc` is 0 after the shim names are gone.

#### Removed with main's API

User exception (2026-12-18): for every row below the user chose to follow main's removals (D3) over the keep-every-feature rule. Junie's Phase 6 review flagged these rows; the decision stands and `04-junie-review.md` records it.

| # | Widget at `c4bc668` | Field gone | Source | Action | Frozen test change |
| -- | -- | -- | -- | -- | -- |
| M1 | Start "What repeats in their draft", slot by slot (`draft-detail.tsx:51-85`) | `HabitsOut.slots` | features.md: `slots`, `phases` duplicate ban phase 1 and the first pick; no coach question for the other slots | Remapped: ban phase 1 and the first pick live on in Start's "Banned first" and "Picked first" lists (`routes/index.tsx:153-154`, `first_bans`, `first_picks`). The other slots are removed. The card goes, since the lists already show what is left. | `spec.spec.ts` "judge question 1: slot-by-slot repeats and bans against this opponent": the slot assertion goes; the test keeps the M5 card with x/n and is renamed "judge question 1: bans aimed at them, with x/n games" |
| M2 | Start "By draft phase" (`habits-extra.tsx:162-170`) | `phases` | same row | Remapped: ban phase 1 is "Banned first" (`first_bans`). The other phases are removed, and the section goes. | none |
| M3 | Start sure card `pick-list`, first-phase picks (`routes/index.tsx:48-66`) | `phases` | same row (picks after the first: no coach question) | Remapped to the `first-pick` card (`first_picks`), which stays. The five-name list card goes. | none; `part-b.spec.ts` "every 'What we're sure of' card ..." loops over the cards shown |
| M4 | Start sure card `late-bans`, second ban phase (`routes/index.tsx:92-104`) | `phases` | same row | Removed. The `first-ban` card stays. | none |
| M5 | Start "What they ban against this opponent", "Target bans" (`habits-extra.tsx:39-61`) | `target_bans` | features.md: bans aimed at a team are `champions[].banned_against` of its `/habits` | Remapped to `champions[].banned_against`. The card shows with or without an opponent. Title and sub say what it counts: bans their opponents aimed at them, x/n of their games. Bans between two given teams stay on Head to head. | M1's test |
| M6 | Start "Their specials" (`habits-extra.tsx:74-79`) | `specials` | contract only | Removed | none |
| M7 | Start "Which roles do they pick blind?" and "Champions they pick blind" (`habits-extra.tsx:121-131`) | `blind`, `blind_champions` | features.md: no coach question | Removed | none |
| M8 | Start "When does each role get picked?" (`habits-extra.tsx:132-158`) | `pick_order` | features.md: no coach question | Removed | none |
| M9 | Start champion table "early ban" tooltip (`habits-extra.tsx:176`, `routes/index.tsx:162`) | `ban_phase1` | features.md: no coach question | Removed (the `title` goes) | none |
| M10 | Head to head "Banned against <team>" (`routes/matchup.tsx:108`) | `MatchupOut.bans_aimed` | features.md: `champions[].banned_against` | Remapped: reads the team's `/habits` `champions[].banned_against`, called with `window: m.scope.window` | none |
| M11 | Head to head "<opponent> first picks" (`matchup.tsx:107`) | `preview.their_first_picks` | features.md: the opponent's own `/habits` `first_picks` | Remapped: the opponent's `/habits` `first_picks`, called with `window: m.scope.window` | none |
| M12 | Head to head "<team> banned", "<opponent> banned" (`matchup.tsx:97-101`) | `preview.our_bans`, `preview.their_bans_on_us` | moved in the contract | Remapped to `MatchupOut.our_bans`, `their_bans` (`Suggestion`). `champion` becomes `subject`; `others` becomes `elsewhere`, which can be null, so the "Vs others" column in `champion-lists.tsx` gets an empty state. Both lists are empty under 2 meetings. | none |
| M13 | Head to head mirror bans (`matchup.tsx:111-120`) | `mirror_bans` | features.md: duplicate of `our_bans`, `their_bans` | Removed | none |
| M14 | Head to head by game number (`matchup.tsx:125-140`) | `head_to_head.by_game_number` | features.md: no coach question; `side_by_game` stays | Removed | none |
| M15 | Head to head "<team> wins their meetings" (`matchup.tsx:69`) | `HeadToHead.word` | features.md: the rating again; the record stays | Removed; the record line stays. `SeasonStrength.word` (line 58) stays. | none |
| M16 | Jungle "Where does the first scuttle follow?" and the two follow-up KPIs (`jungle.tsx:37-38,50-51,59`) | `Jungle.follow_up` | features.md: does not repeat | Removed | `spec.spec.ts` "macro context: Jungle shows the start side and scuttle follow-up with x/n": the follow-up line goes; renamed "macro context: Jungle shows the start side with x/n" |
| M17 | Economy "Do they win or lose turret plates?" and "Turret plates per game" (`economy.tsx:82-86,146-160`) | `plates`, `plates_lost` | features.md: one history line, `/economy` `outer_plates` | Remapped to one line, "Outer-turret plates before 14:00, per game": `team` against `league` (1.81 and 1.77 for `cloud9-kia`). It is one number for all lanes with no "lost" side; the old lines were per lane, taken and lost. Its `games` x/n is the sample ("142 of 142 games"), never shown as a plate count. | none |
| M18 | Filter panel "Not offered: it differs from a longer window by one game" (`filter-panel.tsx:251-253`) and the "too close to another count" reason (`filter-panel.tsx:286`) | `Filters.hidden` | contract only (privacy floor dropped, `docs/decisions.md`) | Replaced: a greyed patch range from `Filters.unavailable` shows its game count, and one line states the contract's rule (under 10 games or over 3 patches). No reason per entry: the contract sends none. | none |
| M19 | Report "Fearless: top champion by game" row and the "Fearless game N" tendency (`routes/report.tsx:91-93,99-113,127`) | `SheetOut.fearless_tracker` | contract only | Removed. Tile ids `game:<n>` stay unused (L8b). | none |
| M20 | Report "Bans to make: their staples" row (`routes/report.tsx:83,123`) | `SheetOut.priority_by_role` | contract only | Removed. Tile ids `staple:<role>:<champion>` stay unused (L8b). | none |
| M21 | Draft board coverage "short: ..." suffix (`routes/draft.tsx:496`) | `Coverage.short` | contract only | Removed | none |
| M23 | Head to head empty pools band column (`matchup.tsx:201`) | `EmptyPool.band` | contract only | Removed | none |
| M24 | Start "Head to head" tile, "Ban aimed at them" (`routes/index.tsx:371-391`, `MatchupTile`) | `MatchupOut.bans_aimed` | features.md: `champions[].banned_against` | Remapped like M10: the top `champions[].banned_against` of the team's `/habits`, called with `window: m.scope.window` once the tile's `/matchup` answers | none |
| M25 | Objectives "Control wards past the halfway line" (`objectives.tsx:73,171`) | `ObjectivesOut.control_wards` changed type (`MacroLine` to `ControlWards`); the share is now `placed` | contract only | Changed: the label shows `placed` (x/n wards); `team` and `league` show only as "bought per minute" with `games` x/n | none; new T0 test (step 5) |
| M26 | Vision copy that claims the 8-spot floor and the one-game minute cut (`maps.tsx:54,85,126,141,171-181,233,239`), the "under 8 spots" league cell (`maps.tsx:303`, `map-explorer.tsx:122`) | `MapOut.team`, `PhaseEntry.cells_kept` and `MapOut.minutes` now keep every cell and minute | contract only | Changed: the copy says what is counted; a phase is greyed only with no cell. A league cell now exists for any cell with one spot, so "under 8 spots" shows only for a cell the league never had, and reads "no league spots". | `part-b.spec.ts` "Vision: a phase with no kept cell is greyed with its reason in view": the asserted sentence changes from "no map cell has 8+ control wards" to the new wording; title unchanged. `spec.spec.ts` "Vision and fights: kills with no cell at 8+ say so instead of a verdict" (`:214`, D17): measured on the default window (22 games), kills had 0 team rows before and 44 after (grid 5, 19 to 34 cells per phase), so the empty state (`maps.tsx:169-181`, `team.rows.length === 0`) never shows on real data. Rewritten with a `page.route` that answers `team.rows: []` and the new wording; renamed "Vision and fights: kills with no cell say so instead of a verdict" |
| M27 | Accuracy "What is true across the league?" (four cards, 9 facts) | `ReferenceOut.league_facts` | contract only (no `tests` row carries those facts; `notes` carry no rates) | Removed | none; T0 runs the accuracy tests of `pages.spec.ts` and `part-b.spec.ts` |
| M28 | Accuracy win-gate card "record only against record plus draft" | `ReferenceOut.win_gate` (`GateRow.record_only`, `record_plus_draft`, `verdict`) | features.md "Draft win %" (`win_draft`) | Remapped to the `tests` rows `win_gate`, `win_draft` and `win_estimate` | none |
| M29 | Opponent field greyed under Last N, and the error reasons `last_window` and `last_with_opponent` (`lol-filters.tsx:72`, `opponent-select.tsx:19`, `error-screens.tsx:52,54`) | the old 422 for a last-N window with an opponent | contract only | Removed: the opponent field follows `Filters.opponents` in every window | none |
| M30 | Draft board "League: x/n" after each game's new picks (`draft.tsx:526`) | `StageSummary.league` | contract only | Removed | none |
| M31 | Vision area shares and their sentences (`maps.tsx:37-43,142-145,189-195`), heat radius (`map-explorer.tsx:75,91,137-141`), Start's Vision tile (`routes/index.tsx:349-362`) | `MapOut.grid` and `frame.grid`: 10 for wards, 5 for kills and deaths (was 20); rows capped at 50 | contract only | Changed: map cells are 10 wide (wards) and 5 wide (kills, deaths). `areaOf` moves to `lib/areas.ts` and splits each cell's count by the part of the cell inside each area; the copy names the grid. Owners: E (Vision), A (Start tile). | none |
| M32 | Start "Which start do they take?" "won x/n" line (`habits-extra.tsx:91-95`); `after_win`, `after_loss` `combos[].won` | `won` was always hidden (0/0); now it carries counts | contract only (privacy floor dropped) | Shown: LoL's own line now draws on every start, as a record with x/n and no verdict word (§10 #30) | none |

M22 was deleted in Phase 5 round 1: `LaneCounter` keeps `met` and `lane_games`, so the lane answers stay whole. Row numbers are not reused. T0 adds rows for what the compiler finds beyond these (for example `PlayerLine.off`). `ComfortLeft.band` and `StreakEnded.baseline` need no row: no LoL file reads them.

- **Depends on:** P1.
- **Parallel:** no other task. Inside T0, workers A to E run in parallel after the lead's shared set ("Execution").
- **Acceptance:**
  - `docs/refactor/proof-tests.md` is the branch's first commit and lists every §9 proof test with an exact title.
  - The review checklist ("Execution" step 6) is in the PR body, each item ticked.
  - `grep -c "export interface Record " src/api/generated.ts` gives `0`.
  - `grep -c "export interface TeamRecord" src/api/generated.ts` gives `1`.
  - `grep -rnE "useLanes\b|useLedger|usePreviewRoute|useJungle\b|DraftHabitsOut|below_privacy_floor|game_numbers|macro_sides|league_for_sides|fearless_tracker|priority_by_role|bans_on_us|bans_aimed|league_facts|\.win_gate\b|last_with_opponent" src --exclude=generated.ts` gives no hits.
  - `grep -rnE "What repeats in their draft|By draft phase|Their specials|pick blind|When does each role get picked|scuttle follow|turret plates|Turret plates per game|Not offered|What is true across the league" src` gives no hits.
  - `grep -rniE "privacy|too close to another|one game away" src --exclude=generated.ts` gives no hits.
  - `grep -nE "8\+|8 or more|8 spots|under 8|only one game" src/routes/maps.tsx src/components/scout/map-explorer.tsx` gives no hits.
  - `grep -rnE "\.games\b|games: number" e2e` gives no hits.
  - `grep -rn "team-games" src e2e` gives no hits. `grep -n "Record<string, string>" src/components/scout/why-text.tsx` gives no hits.
  - `why-text.test.tsx`, the `unitLabel` test in `rate.test.ts` and `areas.test.ts` pass. The rendered text of Head to head (`/matchup?team=cloud9-kia&opponent=lyon`) and of the Draft board after 3 bans has no "undefined".
  - M31: a scratch script re-bins the before 20-grid `/maps` answers for `cloud9-kia` (`<scratch>/p5r2/b/maps_{wards,kills,deaths}_all.json`; the default window has no kills or deaths rows before) to the new grids. It compares the old `areaOf` on the 20 grid with the new one on the re-binned grid, on the same counts. No area share moves more than 5 points on wards and 6 on kills and deaths (this merge measured 4 and 6 with the chosen rule; `<scratch>/p5merge/areas.py`). The PR prints the table.
  - League baselines: the PR shows the before and after league numbers above. `grep -rniE "league.*\b[0-9]{3}\b" src --exclude=generated.ts` hits no copy with a fixed league count; the PR prints the hits it read.
  - No schema in the v71 contract has a `hidden` property, so `tsc` rejects every rate read of it. `grep -rnE "\.hidden\b|hidden\?:|hidden: (true|false)" src --exclude=generated.ts` may hit only `document.hidden` (pixel map), the report editor's own section list (`draft.hidden`, a real feature) and the filter panel's own `hidden` prop if T0 still feeds it. The `hidden?:` fields in the editor's `rateBadge` and `KeptTile` types go.
  - Every Removed row is in the PR body and `PROGRESS.md` with its source. Contract-only rows are in one block, `ObjectivesOut.control_wards` (M25) among them.
  - Every edited frozen test has a PR-body line with its M row.
  - G1 passes. G3 passes.
  - G7: the full suite passes against the v71 API, the two new tests included. `z-api-coverage.spec.ts` passes, and `unusedEndpoints` holds exactly the 5 new rows, with no `/lanes` or `/lane-counters` row.
  - Two baselines are written to `PROGRESS.md`:
    - E0, the full suite's pass count and `test.fixme` count.
    - E0-spec, the same two counts for `npx playwright test --list e2e/spec.spec.ts` alone.
- **Risk:** high. This is the largest meaning change, and features can disappear without a compile error. The table and the frozen list make each loss visible.

### S1. Dependencies and tooling

- **Files:**
  - `frontend/package.json`, `frontend/package-lock.json`
  - `frontend/.oxlintrc.json`
  - new `frontend/.oxfmtrc.json`
  - `frontend/tsconfig.app.json`
- **What:**
  - Remove `ai`, `@ai-sdk/react`, `react-markdown`, `remark-gfm`, `zod`, `d3-scale`, `d3-scale-chromatic`, `class-variance-authority`, `@types/d3-scale` and `@types/d3-scale-chromatic`.
  - Add `cmdk` `^1.1.1` and `oxfmt` `0.83.0` (exact pin, as Val).
  - Keep `motion` until C3. Keep `recharts`.
  - Add the scripts `format` (`oxfmt`) and `format:check` (`oxfmt --check`).
  - Copy Val's `.oxlintrc.json` (layering and size rules) and `.oxfmtrc.json` byte for byte.
  - Add `tests` to `include` in `tsconfig.app.json`.
  - The vitest block already has Val's shape; no change there.
  - Run `npm ci` after the merge in every worktree. From here until C3, no dependency changes; S2 only reorders `package.json` keys, and from the S2 merge the file is frozen.
- **Depends on:** T0.
- **Parallel:** none. It changes `package.json`.
- **Acceptance:**
  - `npm ci` exits 0.
  - `node -e "const p=require('./package.json');const all={...p.dependencies,...p.devDependencies};process.exit(['ai','@ai-sdk/react','react-markdown','remark-gfm','zod','d3-scale','d3-scale-chromatic','class-variance-authority'].some(k=>k in all)?1:0)"` exits 0.
  - `npm ls cmdk oxfmt` lists both.
  - A scratch `node` script compares `packages[*].version` in the old and new `package-lock.json` for every package kept in both: 0 changes. The lockfile diff is about 9,300 lines of removals and peer flags, too long to read, so the script stands in for the reader.
  - `diff .oxlintrc.json ../../wt-val-src/frontend/.oxlintrc.json` is empty. The same holds for `.oxfmtrc.json`.
  - `npm run lint` reports 0 errors and 0 `no-restricted-imports` hits (dry run: 0 errors, 127 warnings). `tsc -b` passes with `tests` in `include` and no `tests/` folder yet.
  - G1 passes. The PR gives the warning count of `npm run lint` (dry run: 127).
- **Risk:** low. Removed packages have no importer (checked in 02-diff §2). The dry run installed, built and tested with this exact change.

### S2. One formatting pass

- **Files:**
  - every file `npm run format` changes, listed in the PR. The dry run found 86 of 88 checked files: the `ts` and `tsx` files under `frontend/src` and `frontend/e2e`, `frontend/*.config.ts`, and also `frontend/components.json`, `frontend/index.html`, `frontend/tsconfig.json`, `frontend/tsconfig.app.json` (17 lines), `frontend/package.json` (key order only: "private" moves below "version") and `frontend/src/data/player-countries.json`. oxfmt's `ignorePatterns` skip `src/api/generated.ts`, `src/routeTree.gen.ts`, `*.md` and `*.css`.
  - `.github/workflows/ci.yml`
  - `prek.toml`
- **What:**
  - Run `npm run format`, then `npm run format:check`. Repeat until the check exits 0. LoL's code needs two passes today: `draft.tsx` near line 268 changes again on the second. Commit the result as `style(frontend): format with oxfmt`, with no other change.
  - The PR gives the warning count of `npm run lint` before and after the format, per rule and per file. The dry run measured 129 before and 143 after in `src` and `e2e`, 0 errors: `only-export-components` 89, `max-lines-per-function` 12, `complexity` 12, `max-params` 10, `max-lines` 10, `max-statements` 3, others 7. The rise comes from the size rules on the longer files the format makes, so S2 may raise the count (§11, "Lint warnings").
  - The PR lists the size, by the `max-lines` count, of every route and component file over 300 lines after the format, and every function over 150 lines. §5 "Must split" holds the dry-run figures until then.
  - Add `npm run format:check` to the `frontend-test` job after lint.
  - Add Val's prek hook line exactly: `{ id = "oxfmt", name = "oxfmt", language = "system", entry = "npm --prefix frontend run format:check", files = '^frontend/', pass_filenames = false }`. It is local only and needs `node_modules` in `frontend/`; lane worktrees have it through the junction (§11). CI skips it.
  - Set `SKIP: no-commit-to-branch,oxfmt` in the checks job, as Val does.
  - The PR notes that `code_quality.yml` (Qodana) runs on it too and may take long.
- **Depends on:** S1.
- **Parallel:** none. It touches every file.
- **Acceptance:**
  - `npm run format:check` exits 0. One more `npm run format` changes nothing.
  - `git diff --name-only <S1 head> <format commit>` equals the list of files `npx oxfmt --check` named at the S1 head.
  - G1 passes: lint 0 errors.
  - Build both heads. With hashes removed, the `dist/assets` names are the same (34 in the dry run). The PR lists each name whose byte size differs, with both sizes (the dry run lost 36 bytes of JS in all). Content hashes are not compared: one changed chunk renames every importer.
  - `npm test` (30 tests), `pages.spec.ts` and `flows.spec.ts` pass.
- **Risk:** low. Formatting is mechanical. Names, sizes, unit tests and two specs catch a change in output.

### S3. Folder move into Val's layout

- **Files:** the table below, plus every importer, `frontend/components.json` (css path), `frontend/src/main.tsx`, `frontend/vite.config.ts` (if a path changes).
- **What:** `git mv` and import updates only. Routes stay where they are until S5a.

| Old path (`frontend/src/`) | New path (`frontend/src/`) |
| -- | -- |
| `components/scout/{shell,error-screens,filter-panel,lol-filters,opponent-select,viz,section,rate,team-picker,team-tag}.tsx` | `components/legacy/<same name>.tsx` |
| `components/scout/{intro,theme-toggle,pixel-map,pixel-field}.tsx` | `components/app/<same name>.tsx` |
| `components/scout/about.tsx` | `components/about/about.tsx` |
| `components/scout/{feature-tile,start-blocks,draft-detail,habits-extra}.tsx` | `components/start/<same name>.tsx` |
| `components/scout/{draft-board,draft-calls}.tsx` | `components/draft/<same name>.tsx` |
| `components/scout/champion-lists.tsx` | `components/matchup/champion-lists.tsx` |
| `components/scout/{champion-icon,lane-leaders,why-text,player-flag}.tsx` | `components/shared/<same name>.tsx` |
| `components/scout/{heat-layer,map-zoom,map-explorer}.tsx` | `components/map/<same name>.tsx` (LoL code; Val's map files are never copied) |
| `components/scout/{report,report-editor}.tsx` | `components/report/<same name>.tsx` |
| `report-editor.css` | `components/report/report-editor.css` |
| `index.css`, `motion.css` | `styles/index.css`, `styles/motion.css` |
| `data/player-countries.json`, `lib/flags.ts` | `lib/game/player-countries.json`, `lib/game/flags.ts` |
| `lib/format.ts` | `lib/text/format.ts` |
| `lib/query.ts` | `lib/query/query.ts` |
| `lib/rate.ts` | `lib/stats/rate.ts` |
| `lib/report-store.ts` | `lib/report/report-store.ts` |
| `lib/team-tag.ts` | `lib/teams/team-tag.ts` |
| `lib/window.ts` | `lib/nav/window.ts` |
| `lib/areas.ts` (T0, M31) | `lib/map/areas.ts` (a LoL name; Val's `lib/map/` files are never copied) |
| `lib/*.test.ts` | `tests/lib/<area>/<same name>.test.ts`, with `@/` imports |
| `components/scout/why-text.test.tsx` (T0) | `tests/components/shared/why-text.test.tsx` |

- **Depends on:** S2.
- **Parallel:** none.
- **Acceptance:**
  - `git diff -M --name-status <S2 head>` shows `R` for every file in the table.
  - `git diff -M -U0 <S2 head> -- frontend/src frontend/tests | grep -E '^[+-][^+-]' | grep -vE "import|from '|components.json"` gives no output.
  - `ls src/components/scout` fails. `ls src/lib/*.ts` lists only `utils.ts`. `find src -name "*.test.*"` gives no output.
  - `npm run lint` reports 0 `no-restricted-imports` hits: the move keeps the lib, hooks, components direction. `npm run lint` gives the same warning count as at the S2 head.
  - G1 passes.
  - G7: the full suite gives the E0 count.
- **Risk:** medium. About 50 paths change, but the check proves it is a pure move.

### S4. Styles, shadcn parts and data-free parts

- **Files:**
  - `frontend/src/styles/{index,motion}.css`
  - `frontend/src/components/report/report-editor.css`
  - `frontend/src/lib/utils.ts`
  - `frontend/src/lib/text/format.ts` (add Val's `capitalise`, which S5a's `error-notice.tsx` and L8a's `panel.tsx` import; S4 owns it so the two tasks do not both add it)
  - new `frontend/src/components/ui/{button,card,command,sheet,sidebar,skeleton,table,toggle-group,toggle}.tsx` (no `collapsible`: its only Val user is history, which stays out)
  - new `frontend/src/components/shared/hint.tsx`
  - new `frontend/src/hooks/{use-stagger,use-media}.ts`
  - new `frontend/src/lib/app/leave.ts`
  - `frontend/src/components/draft/draft-board.tsx`, `frontend/src/components/start/feature-tile.tsx`, `frontend/src/components/legacy/team-picker.tsx` (add `data-border="full"` only)
  - new `frontend/tests/components/shared/hint.test.tsx`, `frontend/tests/hooks/use-stagger.test.tsx`, `frontend/tests/lib/app/leave.test.ts`
- **What:**
  - **`styles/index.css`:** take Val's file, then make exactly these edits:
    1. Delete the `[data-game="val"]` blocks (02-diff §6.3 allows it). The lol blocks stay byte-identical to Val's, which are identical to LoL's.
    1. In Val's `[data-theme="light"]` block, change `--positive: #187a47` to `#1f8a55`. The computed value is LoL's, and `#187a47` never enters the file, so G3 stays clean.
    1. Add `--card-shadow: rgb(var(--shadow-ink) / 100%) 5px 5px 20px -5px` in `[data-theme="light"]` and `--card-shadow: 0 0 #0000` in `:root`. Use it in the card rule: `.bg-card.rounded-lg:not([data-card="off"]) { border-width: 1px 0 0; box-shadow: var(--card-shadow) }` (D26). Dark keeps no card shadow, because `--shadow-ink` exists only in light themes.
    1. Add `.bg-card.rounded-lg:is(.ring-1, .ring-2) { box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--card-shadow) }`. Reason: the card rule is outside every layer, so it beats Tailwind's `ring-*` utilities and would hide the selected team and the next draft step.
    1. Grain `body::before` `z-index: -5`, so it sits over the pixel map canvas (`-z-10`) and under the content (02-diff §8.1 #6).
    1. Add `.bg-card.rounded-lg[data-border="full"] { border-width: revert-layer }` after the card rule. Cards with a state border keep LoL's own border widths (D2, D26).
    1. No hover shadow rule. P1 measured that LoL's light `.lift` tiles show no shadow change on hover today, so a hovered card keeps its idle shadow (G4, `lift-hover-shadow` in `states.json`).
  - **Data-border:** add `data-border="full"` to the draft game tab (`draft-board.tsx:275`), the feature tile (`feature-tile.tsx:49`), the picker card (`legacy/team-picker.tsx:52`), the Draft side cards (`draft-board.tsx:136`) and the next-step card (`routes/draft.tsx:387`). Add `data-card="off"` to the champion list (`draft-board.tsx:289`), the top pick row (`draft-board.tsx:352`), the lane answers popover (`lane-leaders.tsx:28`) and the map frame (`map-explorer.tsx:149`) (D26).
  - **Parts:**
    - `ui/skeleton.tsx`: Val's file with `bg-accent-tint` in place of `bg-track` (§4a).
    - `ui/command.tsx`, `ui/toggle.tsx`: drop Val's `outline-offset-*` classes (§4a), the search box wrapper's included. The cmdk row keeps `data-[selected=true]:bg-accent` (§10 #25).
  - **Other styles:**
    - `motion.css`: Val's file, plus LoL's `.nav-ind` until S5b removes the glide marker.
    - `report-editor.css`: Val's file without the val `.paper` blocks.
    - `lib/utils.ts`: Val's `createCn`, which knows the font-size class groups.
  - **Rule check:** every class that a `.tsx` file uses and that LoL's old `index.css` defined still has a rule. A script in the scratchpad lists old selectors that are missing. Each one is carried over or shown unused in the PR.
- **Depends on:** S3.
- **Parallel:** none.
- **Acceptance:**
  - `diff ../../wt-val-src/frontend/src/styles/index.css src/styles/index.css` shows only edits 1 to 7.
  - The same holds for `motion.css`. `report-editor.css` differs only in the val blocks.
  - `grep -rn "outline-offset" src/components/ui` gives no hits.
  - G2 passes on all 12 pages in both themes. Light `--positive` is `#1f8a55`.
  - G3 and G4 pass.
  - G9 passes for the `Skeleton` pair.
  - G10 passes (card, lift, lead, tab, ring and skeleton probes as the main ones).
  - G1 passes, including the three new unit tests.
  - `pages.spec.ts` passes.
  - G8 screenshots of Start and Draft board.
- **Risk:** medium. The card rule and the grain have stacking traps, but G2 to G4 and G10 test them mechanically.

### S5a. URL model, routes and URL map

- **Files:**
  - `frontend/src/routes/__root.tsx`
  - `frontend/src/routes/index.tsx` (new body: a redirect)
  - new `frontend/src/routes/$.tsx`
  - new `frontend/src/routes/teams.$team.tsx`
  - `git mv frontend/src/routes/index.tsx` (old body) `frontend/src/routes/teams.$team.index.tsx`
  - `git mv frontend/src/routes/{draft,players,jungle,objectives,maps,economy,matchup,report}.tsx frontend/src/routes/teams.$team.<same>.tsx`
  - delete `frontend/src/routes/{brief,reference,summary}.tsx`
  - new `frontend/src/lib/nav/{nav,page-search}.ts` (`nav.ts` without `chooseTarget`, whose `/teams` target comes in S5b)
  - new `frontend/src/lib/teams/{saved-team,team-option}.ts`
  - new `frontend/src/lib/query/{api,load-teams}.ts`
  - `frontend/src/lib/query/query.ts` (Val's `ScoutClient`, keeping LoL's `isApi` and `teamsOf`)
  - new `frontend/src/hooks/use-teams.ts`
  - new `frontend/src/components/app/team-layout.tsx`
  - new `frontend/src/components/errors/{api-down,error-copy,error-notice,not-found}.tsx`
  - new `frontend/src/hooks/use-legacy-search.ts`
  - new `frontend/src/components/legacy/page-head.tsx` (LoL's `PageHead`, `Status` and fallback note, moved out of `legacy/shell.tsx`)
  - delete `frontend/src/components/legacy/error-screens.tsx`
  - every file that reads search or navigates: `components/legacy/{shell,lol-filters,opponent-select,team-picker}.tsx`, `components/start/{feature-tile,start-blocks}.tsx`, the moved routes
  - `frontend/src/main.tsx`
  - `frontend/src/routeTree.gen.ts`
  - new `docs/refactor/screens/pages-after.json`; `docs/refactor/screens/{capture,tokens}.mjs` (init scripts)
  - new `frontend/tests/lib/nav/{nav,page-search,redirects}.test.ts`, `frontend/tests/lib/query/api.test.ts`, `frontend/tests/components/errors/{error-notice,error-copy}.test.tsx`; edit `frontend/tests/lib/query/query.test.ts` (S5a is its only owner)
- **What:**
  - **Root and index:**

    - Root drops `validateSearch`.
    - `main.tsx` takes Val's router options: `parseSearchWith`, `scrollRestoration` and `NotFound` with LoL's tools. It imports `NotFound`, `RouteError` and `setApiDown` from `components/errors`.
    - `/` redirects in this order: `?team=<x>` to `/teams/<x>/` with its other filters (the before Start URL; `spec.spec.ts` and `part-b.spec.ts` open other teams this way), else the saved team if `loadTeams()` lists it, else `/teams/cloud9-kia/`. A saved slug missing from the data is ignored, or `/` would show "Team not found" on every visit. S5b changes the last fallback to `/teams`.

  - **`$` splat:**

    - Lowercases the page name before the lookup. Static routes already match case-insensitively, so `/Draft?team=x` works today and must keep working.
    - Takes `?team=` into the path. An old link without `team` falls back to the saved team, then to `cloud9-kia` until S5b.
    - Maps `summary` to Start, `brief` to report, `reference` to `/accuracy` (no search), and each flat page name to its team page. The empty path belongs to the index route, not the splat.
    - Unknown names give the 404 page and keep their URL. Val's own names go: `OLD_NAMES` `/maps/utility` and `/sheet`, the `/method` redirect, Val's page names in `nav.ts` (`operator`, `utility`, `spots`, `habits`, `overview`, `veto`, `counters`) and `veto` in `VERSUS_PAGES`. `VERSUS_PAGES` is LoL's: Start, `draft`, `matchup`, `report`.

  - **`teams.$team.tsx`:** renames `opponent` to `vs` on Start, `draft`, `matchup` and `report`, and drops it elsewhere. It loads the team list and throws `notFound` for an unknown team. It does no overview prefetch (LoL has no overview).

  - **`use-teams.ts`:** Val's file, with LoL's `useFilters` where Val calls `useFilterValues` (02-diff §7.4). It imports `lib/teams/team-tag` (moved in S3) and `lib/teams/team-option` (new here).

  - **Page search keys:** each page route gets `validateSearch: pageSearch([...])` with the keys it reads at `c4bc668`. Readers cover `window`, `vs`, `side` (blue or red), `game` (number 1 to 5) and `gone` (csv). The root validates `role` today, but no page reads it, so it is dropped everywhere.

    | Page | Keys |
    | -- | -- |
    | Start | `window`, `vs`, `side`, `game` |
    | `draft` | `window`, `vs` |
    | `players` | `window`, `side`, `game` |
    | `jungle`, `maps` | `window` |
    | `objectives`, `economy` | `window`, `side` |
    | `matchup` | `window`, `vs`, `gone` |
    | `report` | `window`, `vs` |
    | `/accuracy`, `/about` | none; no `validateSearch`, so a stray `team` stays in the URL and is ignored |

  - **Errors:**

    - The error `CODES` hold every value of the generated `ErrorCode` enum, worded with LoL's text.
    - `CUTS` and `REASONS` take LoL's entries from `legacy/error-screens.tsx`: `opponent` read from `vs`, `game_number` from `game` ("Game in series"), `side`; Val's `map` and `weapon` cuts go. T0 deleted LoL's dead `last_window` and `last_with_opponent` reasons (M29); they do not come back. `spec.spec.ts` "errors name the filter that emptied the answer and a button removes it" stays green at S5a.
    - "Team not found" (`TeamNotFound`) links to Start (`/`) until S5b, since `/teams` does not exist yet. A typed `to="/teams"` would fail G1, and a cast one would land on the 404.
    - Val's `chooseTarget` targets `/teams`, so it stays out of S5a. Val imports it in `routes/$.tsx`, `routes/index.tsx` and `components/app/shell.tsx`. S5a's `$.tsx` and `index.tsx` call `teamTarget` with the saved team, else `cloud9-kia`. S5b adds `chooseTarget` to `nav.ts` and uses it in those two routes and its shell.
    - `legacy/shell.tsx` takes `ApiDownBanner` and `ErrorNotice` from `components/errors`, so one `setApiDown` drives the banner. `legacy/error-screens.tsx` has no importer left and is deleted.

  - **Compat hook:** `useLegacySearch()` returns the old `Search` shape (`team` from params, `opponent` from `vs`). `useLegacyNavigate()` turns `{ team, opponent, ... }` into a team path and `vs`. Every old reader switches to it. `useTeamOptions`, `useTeamOption` and `useChooseTeam` move from `legacy/shell.tsx` into this file, and the routes `teams.$team.{index,matchup,report}.tsx` import them from here. C3 deletes the file.

  - **Links:** internal links such as `to="/draft"` become `to="/teams/$team/draft"` with params.

  - **Dialog:** `TeamDialogProvider` stays mounted, because the draft, matchup, report and error screens call `ask()`.

  - **Redirect test** (`tests/lib/nav/redirects.test.ts`): table-driven, on the real `routeTree` with `createMemoryHistory`, with `loadTeams` stubbed (teams `a`, `b`, `c`) and storage stubbed. Every row also asserts one history entry: each redirect uses `replace: true`, so Back leaves the app. A row checks the matched route, its params and its search; where the router keeps or drops a final slash, the test takes the router's form and the router is not changed for it. Rows, start URL to final URL:

    | Start | Final |
    | -- | -- |
    | `/draft?team=a&opponent=b&window=2026&side=blue` | `/teams/a/draft?vs=b&window=2026` |
    | `/players?team=a&opponent=b&side=red&game=2&window=all` | `/teams/a/players?window=all&side=red&game=2` |
    | `/economy?team=a&game=2&side=blue` | `/teams/a/economy?side=blue` |
    | `/maps?team=a&side=blue` | `/teams/a/maps` |
    | `/jungle?team=a&window=2026&game=1` | `/teams/a/jungle?window=2026` |
    | `/matchup?team=a&opponent=b&gone=Ahri,Azir` | `/teams/a/matchup?vs=b&gone=Ahri,Azir` |
    | `/report?team=a&opponent=b&role=top` | `/teams/a/report?vs=b` |
    | `/?team=a&opponent=b&side=blue&game=3` | `/teams/a/?vs=b&side=blue&game=3` |
    | `/draft?team=a&opponent=a` | `/teams/a/draft?vs=a` (the page's Us guard handles it; E1 tests the page) |
    | `/teams/a/players?opponent=b` | `/teams/a/players` |
    | `/teams/a/draft?opponent=b&vs=c` | `/teams/a/draft?vs=c` |
    | `/teams/a/players?game=9&side=green&window=` | `/teams/a/players` |
    | `/draft/?team=a`, `/teams/a/draft/` | the draft route of `a`, search empty |
    | `/Draft?team=a` | `/teams/a/draft` |
    | `/draft?team=zzz` | `/teams/zzz/draft`, which shows "Team not found" |
    | `/summary?team=a&window=2026` | `/teams/a/?window=2026` |
    | `/brief?team=a&opponent=b` | `/teams/a/report?vs=b` |
    | `/reference?team=a&window=2026` | `/accuracy` |
    | `/accuracy?team=a`, `/about?team=a` | unchanged (the path is checked; `team` is ignored) |
    | `/no-such-page?team=a`, `/operator`, `/habits`, `/method`, `/sheet`, `/veto`, `/maps/utility` | the 404 page, URL unchanged |
    | `/draft?window=2026` with saved team `b` | `/teams/b/draft?window=2026` |
    | `/draft?window=2026` with nothing saved | `/teams/cloud9-kia/draft?window=2026` (S5b: `/teams?from=/draft&window=2026`) |
    | `/` with saved team `zzz` (not in the list) | `/teams/cloud9-kia/` (S5b: `/teams`) |

  - **URL map and capture keys** (v1's C5):

    - `pages-after.json`: a 1:1 map with the same 12 names as `screens/before/pages.json` (§8c).
    - Init scripts in `capture.mjs` and `tokens.mjs`: keep `sessionStorage['intro-seen']`, set `localStorage.team = 'cloud9-kia'`. Keep `team-dialog-seen` until S5b drops it.
- **Depends on:** S4.
- **Parallel:** with S6a (disjoint files).
- **Acceptance:**
  - `grep -rn "from: '__root__'" src` gives no hits.
  - `grep -rnE "to=[\"'{]+/(draft|players|jungle|objectives|maps|economy|matchup|report)\b" src` gives no hits.
  - `grep -rn "search\.team\b" src` hits only `hooks/use-legacy-search.ts`.
  - `grep -rn "useChooseTeam\|useTeamOption" src/components/legacy/shell.tsx` gives no hits.
  - For each page file, every `search.<key>` it reads is in its `pageSearch` list. This is checked by a grep listed in the PR.
  - Redirects: `redirects.test.ts` passes in `npm test`, and the PR prints its table. Against the running app, each of the 12 URLs in `screens/before/pages.json`, plus `/summary?team=cloud9-kia`, `/brief?team=cloud9-kia&opponent=lyon` and `/reference?team=cloud9-kia`, ends on the URL in §8c. For `accuracy`, `about` and `notfound` the check reads the path and the `h1` (or the 404 page). A scratch script prints the pairs into the PR.
  - At the S5a head, `/teams/zzz/` shows "Team not found", and its button opens Start, a working page. `grep -rn chooseTarget src` gives no hits.
  - `pages-after.json` and `before/pages.json` have the same set of names. Each after URL opens with no redirect, and each page shows its `h1`, apart from `notfound`, which shows the 404 page.
  - Unit test `error-copy.test.tsx`: every value of `ErrorCode` has a `CODES` entry with non-empty text. The list comes from the enum, not a hand count.
  - G1 and G6 pass. The new unit tests pass.
  - G7: the full suite passes, apart from red list A (§8a).
  - G2 passes with `pages-after.json`.
  - G9 passes for the error-screen pair.
- **Risk:** high. Every URL in the app changes, and bookmarks depend on the splat.

### S5b. Shell, team pages, filter parts and theme store

- **Files:**
  - new `frontend/src/components/app/{shell,page-scrollbar}.tsx`
  - `frontend/src/components/app/{intro,theme-toggle}.tsx` (replaced by Val's)
  - `frontend/src/components/app/pixel-map.tsx` (takes `SNOW`); delete `frontend/src/components/app/pixel-field.tsx`
  - new `frontend/src/lib/app/{intro-seen,theme,reveal}.ts`
  - new `frontend/src/lib/teams/my-team.ts`
  - `frontend/src/lib/teams/team-tag.ts`
  - new `frontend/src/lib/text/notices.ts`
  - new `frontend/src/components/teams/{team-badge,team-tag,team-list,team-picker,need-opponent,team-dialog}.tsx`
  - new `frontend/src/components/filters/{filter-panel,select,window-fields}.tsx`
  - `frontend/src/lib/nav/window.ts` (add Val's `splitWindow` and `rangeKey`; keep LoL's `windowLabel(value, filters?)` and its "Last N games" wording)
  - new `frontend/src/hooks/page-scope.ts`
  - `frontend/src/components/shared/player-flag.tsx`
  - new `frontend/src/routes/{teams.index,terms,privacy}.tsx`
  - `frontend/src/routes/{__root,index,$}.tsx` (`$.tsx`: no team and none saved goes to `/teams`)
  - `frontend/src/components/errors/not-found.tsx` (`TeamNotFound` links to `/teams`)
  - new `frontend/src/components/teams/team-field.tsx`
  - `frontend/src/main.tsx`
  - `frontend/src/lib/nav/nav.ts` (adds Val's `chooseTarget`)
  - `frontend/src/styles/motion.css`
  - `frontend/src/components/legacy/team-picker.tsx` (dialog context and my-team from their new homes)
  - delete `frontend/src/components/legacy/shell.tsx`
  - `frontend/src/routeTree.gen.ts`
  - `docs/refactor/screens/{capture,tokens}.mjs` (drop the `team-dialog-seen` init)
  - new `frontend/tests/lib/teams/my-team.test.ts`, `frontend/tests/lib/nav/pick-target.test.ts`, `frontend/tests/components/teams/need-opponent.test.tsx`, `frontend/tests/components/app/intro.test.tsx`, `frontend/tests/components/filters/{filter-panel,window-fields}.test.tsx`; edit `frontend/tests/lib/nav/window.test.ts` (S5b is its only owner) and `frontend/tests/lib/nav/redirects.test.ts` (the S5b fallbacks)
- **What:**
  - **Shell:**
    - Val's shell: 252 px sidebar, phone drawer, footer, and the zustand theme store on the `theme` key.
    - Footer: About, Privacy and Terms links, and LoL's Riot notice line word for word (`riotNotice(APP.name)` from `notices.ts`, D10). The licence line, the credits and the data cut move to `/terms`.
    - App name Draftbook with the LoL logos.
    - NAV: Draft board (featured). Scout: Start, Players, Jungle, Objectives, Vision and fights, Economy. Prepare: Head to head, Match report. Other: Accuracy, About.
    - The featured Draft board item keeps LoL's border and active colors (§4a).
    - `PageScrollbar` is hidden in print (`no-print` or the `aside` rule).
    - `index.html` stays as it is: its bootstrap script reads the same `theme` key the zustand store writes.
  - **Team card and dialog:**
    - TeamCard (sidebar and drawer) opens LoL's team dialog, now `teams/team-dialog.tsx` built on `ui/sheet` and `ui/button`. The card keeps LoL's `bg-background/60` (§4a).
    - `TeamDialogProvider` and `useTeamDialog` live in `teams/team-dialog.tsx`. `legacy/team-picker.tsx` re-exports them from there, so legacy callers (Draft board Us and Them, Head to head, Match report) use the same mounted context. `rememberMyTeam` and `useMyTeam` in `legacy/team-picker.tsx` delegate to `lib/teams/my-team.ts`.
    - `TeamField` (LoL's button that opens the dialog, with `YOURS`) moves to `teams/team-field.tsx` with its classes (`border-input bg-background text-foreground focus-visible:outline-2 focus-visible:outline-ring`, disabled `cursor-not-allowed opacity-60`). `legacy/team-picker.tsx` re-exports it. L2 imports it from the new place.
    - `NeedOpponent` keeps Val's fill from `my-team` (`replace: true`, skipping the scouted team) and offers `TeamField`, so a pick opens the dialog. It does not render an inline `TeamList`. Head to head and Match report keep the dialog ("Which team are you?").
    - Team cards in the dialog and on `/teams` keep LoL's states: `.lift` hover, current team `border-brand ring-1 ring-brand`, `data-border="full"` (§4a).
    - The first-visit auto-open and `team-dialog-seen` go (02-diff §8.1 #3).
  - **Fallbacks and picks:**
    - `/` falls back to `/teams`. The splat sends a link with no team and none saved to `/teams?from=/<page>&<rest>` (Val's `chooseTarget`, added to `nav.ts` here). `TeamNotFound` now links to `/teams`.
    - The `/teams` route's `validateSearch` takes LoL's keys (`window`, `vs`, `side`, `game`, `gone`) plus `from`, not Val's `against`, `map`, `player`, `agent`, `ability` and `weapon`.
    - A pick on `/teams` or in the dialog drops `window`, since windows are per team (`window_not_found` exists), and drops `vs` when it equals the picked team. Other filters and `from` carry over. This is LoL's `chooseTeam` rule (`shell.tsx:103`, `draft.tsx:53,144`).
  - **Filter parts:** Val's `filter-panel`, `select` and `window-fields`, with LoL's chip colors and no `outline-offset-*` (§4a). Pages still use `legacy/lol-filters` until S6b and the lanes. LoL text that Val's parts lack or hide stays visible (D6). Each addition is an optional prop, so Val-shaped callers do not change:
    - `Reasons` renders visible `basis-full text-caption text-faint` text, not an `sr-only` node with a tooltip. A frozen proof test wants the reason "as text, not a tooltip", and Playwright's `toBeVisible` passes on an `sr-only` node.
    - `quick` brings LoL's `QuickWindows`: "All games" and the "Recent games" group (`start-overview.spec.ts` reads both).
    - LoL's `lastChoices`: the kept label ("Last 10, 8 kept"), the `N games` note and the hint.
    - The "Back to the default patch" link and the "Default: the latest patch..." text.
    - `useOpponentOff` (LoL's, from `Filters.opponents`) moves to `hooks/page-scope.ts`. Val's `useYourTeamOff` is not ported: it reads Val's `teams_with_maps`.
    - Val's `hidden` branch in `window-fields.tsx` (line 47, "Not shown: ... too close to another count to keep a single ... private") is not ported. A greyed patch range uses the M18 line from T0. The panel prop `hidden` becomes `unavailable`. `window-fields.tsx` exports the rule text as `RANGE_RULE`, one constant for M18's line and the greyed range's count. Val's own `window-fields.test.tsx` case "names one map in the privacy reason" is deleted. The other five of Val's `filters` tests pass unchanged.
    - Last N chips have no `lastOff` prop and Val's `hidden` last-N branch in `lastChoices` is not ported: `Filters.unavailable` never feeds it, and the chips stay enabled when `vs` is set (M29, D25). `filter-panel.test.tsx` adds a test for that.
    - Val's `windowLabel(w.value)` calls pass no `Filters`, so event labels would print as slugs. The ported calls pass `filters` (LoL's `windowLabel(value, filters?)`).
  - **Team marks:**
    - `TeamBadge` and `TeamTag` read `colour`, `ink` and `tag` from `TeamEntry` through `useTeams()` by slug, with no `team-info.json` and no `teamInfo()`.
    - Sites that pass a `slug`, and so show a badge: sidebar TeamCard, `/teams` list, dialog cards, and Head to head `TeamPair` (L7). The report sheet passes none and keeps the neutral tag: a `--badge-N` fill on paper would be a new color in print.
    - Badges only, no logo `<img>`.
    - `team-list` groups by `TeamEntry.region`.
  - **Remembered teams:**
    - `OpponentField` writes `vs`.
    - `my-team` keeps the `none` sentinel. It also runs the `draftbook-own-team` migration once at import.
  - **Flags:** `PlayerFlag` and `Flag` keep the rule that Russia and Belarus are never shown.
  - **Notices:** `notices.ts` holds LoL's Riot notice, Data Dragon credit, GRID licence line, author credit, player places credit (Liquipedia until L3) and data cut. `/terms` shows them all and `/privacy` gets Val's text with LoL names. The Riot notice is "shown in the app" (root `AGENTS.md`) as LoL's line in every footer (D10), on `/terms` and on the report sheet.
  - **Motion:**
    - Remove the `motion` imports and `MotionConfig` (`main.tsx`; the old shell's import leaves with `legacy/shell.tsx`). The package stays installed until C3.
    - Keep `PixelMap` with `SNOW = true`, now declared in `pixel-map.tsx`. `PixelField` had no importer and goes.
    - `startReveal` is wired in `main.tsx` with the query client's busy state as its source, as in Val.
    - No `Backdrop`, no Konami.
    - Drop `.nav-ind`.
  - **Screenshots:** after this merge, take the "during" set with `capture.mjs` and `pages-after.json`.
- **Depends on:** S5a.
- **Parallel:** with S6a.
- **Acceptance:**
  - `grep -rnE "from 'motion|MotionConfig|team-dialog-seen|logo_dark" src` gives no hits.
  - `grep -rn "logo" src/components/teams src/lib/teams` gives no hits. The app's own `.logo-dark` and `.logo-light` images in the shell stay.
  - `grep -n "SNOW = true" src/components/app/pixel-map.tsx` gives one hit. `ls src/components/app/pixel-field.tsx` fails.
  - `ls src/components/legacy/shell.tsx` fails.
  - `grep -rn "outline-offset" src/components/{filters,teams,app}` gives no hits.
  - `grep -rniE "privacy|too close to another|hidden\[" src/components/filters tests/components/filters` gives no hits.
  - `git diff <S5a head> -- frontend/index.html frontend/package.json frontend/package-lock.json` is empty.
  - G1 to G5 pass on `/teams`, `/teams/cloud9-kia/`, `/terms` and `/privacy`.
  - G9 passes for the filter chip, team card, `TeamTag` and nav (with TeamCard) pairs. G10 passes (nav, ring and focus probes as the main ones).
  - G10 `chip/off`: v71 data greys no chip in Start's filter dialog, so S4 runs `states-diff` with `--allow-missing chip`. S5b re-points the probe at a greyed patch-range chip (M18) if v71 data has one, else drops it with the reason. Done in S5b: v71 greys M18 ranges only as option rows in the patch dropdown (`role=option`, no border), never as chips, so the probe opens Filters on Start, picks side Blue and reads a game chip greyed by "Pick a side or a game in the series, not both".
  - On a fine pointer at 1440 px, `/teams/cloud9-kia/players` shows Val's `PageScrollbar` thumb: the desktop page scrollbar shows again. From S4 to S5b Val's `html { scrollbar-width: none }` hides the native one and nothing replaces it.
  - Val's reveal selectors (`html.rv` on `.bg-card.rounded-lg`) skip `[data-card="off"]`: a popover opened after load (champion list, lane answers) is fully visible, checked by opening each on Draft board and Players after `html.rv` is set.
  - At 375 px the drawer opens and contains the TeamCard.
  - The footer of `/teams/cloud9-kia/` shows LoL's Riot notice line word for word.
  - With empty storage, `/` lands on `/teams`. After opening `/teams/lyon/`, `localStorage.team` is `lyon` and `/` lands on `/teams/lyon/`.
  - With empty storage, `/draft?window=2026` ends on `/teams?from=/draft&window=2026`, and a pick of `lyon` there ends on `/teams/lyon/draft` with no `window`. `redirects.test.ts` holds the S5b fallbacks.
  - At the S5b head, the "Team not found" button opens `/teams`.
  - Unit test on the pick target: it drops `window`, drops a `vs` equal to the pick, and keeps the other filters and `from`.
  - `filter-panel.test.tsx`: a greyed option's reason is in the document and no ancestor has the `sr-only` class; with `quick`, the "Recent games" group shows and "All games" is pressed at the default; a Last N chip shows its kept label.
  - A scratch Playwright script, run on the S5b head: on `/teams/cloud9-kia/draft`, clicking the Us field opens the team dialog, and a pick fills the field. The same for "Which team are you?" on `/teams/cloud9-kia/report`.
  - Reveal: `grep -n "startReveal" src/main.tsx` gives one hit.
  - Reduced motion: with `reducedMotion: 'reduce'`, 1 s after load on `/teams/cloud9-kia/`, `document.getAnimations().filter(a => a.playState === 'running')` is empty.
  - Print: with `page.emulateMedia({ media: 'print' })` on `/teams/cloud9-kia/players`, the sidebar, the sticky header, the `PageScrollbar` and the pixel map canvas have `display: none` or no box.
  - G7: the full suite passes, apart from red lists A and B (§8a, §8b).
  - G8 "during" set.
- **Risk:** high. The whole visible frame changes, and three LoL-only features (#16, #18, #19) pass through it.

### S6a. Shared blocks

- **Files:**
  - new `frontend/src/components/shared/{layout,section,rate,bars,viz,icons}.tsx`
  - `frontend/src/lib/stats/rate.ts`
  - edit `frontend/tests/lib/stats/rate.test.ts` (S6a is its only owner)
  - new `frontend/tests/components/shared/{bars,layout,viz,rate}.test.tsx`. All are new: Val has no test for these parts. Its one `shared/` test, `hint.test.tsx`, comes unchanged in S4. Val's `overview-body.test.tsx` is not ported: it tests an out-of-scope page and asserts "to publish".
- **What:**
  - Val's `Line`, `Verdict`, `KpiStrip`, `Grid2`, `Block`, `Note`, `Seg`, `Section`, `EmptyState`, `RateText`, `BarItem`, `BarList`, `Kpi`, `HeatCell` and `HeatCellLegend`, with every `hidden` branch removed.
  - LoL text stays visible (D6), and LoL call sites must fit. These Val-side changes are optional props, so Val-shaped callers do not change. The round 2 prototype measured them at about zero net lines:
    - `Block`: `sub` renders as a visible `mt-0.5 text-label text-faint` line, not in a Hint. `title` is optional, so LoL's untitled `Panel` sites (`draft-detail.tsx:52`, `draft.tsx:267`) become `Block`; an untitled `Block` has no body margin (Val's `mt-3.5` applies only under a title). `attn` passes through as `data-attn`. The one LoL card with `attn` is `routes/index.tsx:150` (`repeat`); `data-attn="sure-card"` and `"not-enough"` sit on a `li` and a `details` in `start-blocks.tsx`, not on a card, and stay on their own elements (L1). The title keeps Val's h2 and type (§10 #29).
    - `Kpi`: `note` renders as LoL's visible bottom line, not in a Hint (`players.tsx:61` shows "N pro games" there, a sample size). The league tick is `bg-foreground`. The comparison prop keeps Val's name `baseline`; lanes rename LoL's `against` at the call sites they rebuild.
    - `KpiStrip` (D21): LoL's `lg:grid-flow-col lg:auto-cols-fr` in place of Val's `lg:grid-cols-4`, so the columns follow the tile count. Jungle, Head to head and Draft detail have 5 tiles; with Val's class the fifth wraps to a second row at 1024 px and up.
    - `BarList`, `BarItem`: `RateText` without `compact`, so a row reads "3/10 games"; a `sub` slot per item (`habits-extra.tsx:92`); LoL's "League" legend line under the bars.
    - `BarList` label (D21): it wraps with `leading-tight`, as LoL's `BarRows` does, and has no `truncate`. With Val's class, 4 of 5 real labels were cut at 375 px with no tooltip ("Mid lane, outer turret", "Bot lane, inhibitor turret", "League, blue side", "Cloud9 Kia: first dragon"). The right column is auto with `min-w-[7.5rem]`, as LoL's: Val's fixed 6.5rem phone column overflows by 1 px on "42% 103/245 games".
    - `Verdict`: `empty` optional with LoL's default "No clear pattern in this window."; `rest` optional; no `slice(0, 3)`, so every item LoL shows still shows; empty text `font-semibold` in the foreground color. Its `image` prop goes: no LoL site passes one. It keeps Val's `data-attn="verdict"` as the default and takes an optional `attn`.
    - `Seg`: `disabled` and `describedBy` props, used by the Draft board's Series, Blue side and Picks first controls (`draft.tsx:146-152`).
    - `RateText` and `Kpi` keep LoL's strings: "too few X to show" (not "to publish"), and "Few games: no verdict" with no period.
    - Units (D18): every place in these files that prints `rate.unit` (Val's `shared/rate.tsx`, `bars.tsx` and `viz.tsx` print it raw) prints `unitLabel(rate.unit)` from T0, so no raw key such as `teamgames` comes back.
  - State colors per §4a: `Seg` idle `border-input`, selected `border-primary bg-primary text-primary-foreground` with `aria-pressed`; `BarList` `tone` prop and `--chart-3` hatch at full opacity; heat hatch on `--track`; no `outline-offset-*`.
  - LoL-only parts join those files, unchanged (D7): `RateBar` in `shared/rate.tsx`; `CompareBars` in `shared/bars.tsx` (two plain numbers with a `fmt`, an `n` string and a `note`; Economy's CS per minute and plates per game); `Limited`, `TableWrap` and `KpiStat` (a non-share value in `text-gold`) in `shared/viz.tsx`.
  - `shared/section.tsx` is Val's file as is: its `Section` already equals LoL's.
  - `shared/icons.tsx`: `SideDot` only, on LoL sides (`blue` gives `bg-side-1`, `red` gives `bg-side-2`). L2 and L8b may use it.
  - Not ported: `PairBars` and `PairItem` (they take `Rate`s; `CompareBars` stays), `hooks/use-top.tsx` (lanes keep `Limited`, whose link is `text-brand-2`; Val's is `text-accent-text`), `shared/counter-lines.tsx` (it words Val's `/flags` rows, out of scope) and `hooks/use-pin.ts` (no LoL user; L5 keeps its own pin state).
  - `lib/stats/rate.ts` takes Val's helpers and keeps LoL's `percent`, `solid` and `confident` with their current meaning, and T0's `unitLabel`. Val's `live` takes `Pick<Rate, 'n'>`, with no `hidden`. Legacy callers compile unchanged.
  - Lanes use this map:

| LoL part (legacy) | Shared part |
| -- | -- |
| `Panel`, `Card` | `Block` (`title` optional, `sub` visible, `attn`) |
| `VerdictBand` | `Verdict` |
| `Segmented` | `Seg` (LoL's colors, `disabled`, `describedBy`) |
| `BarRows` | `BarList` (`tone`, units, `sub`, legend) |
| `BarRows` item `league` (a number; 8 `rate:` sites) | `BarItem` `ref` |
| `VerdictBand` `items` (7 sites) | `Verdict` `lines` |
| `CompareBars` | `CompareBars` (LoL part, moved) |
| `HeatLegend` | `HeatCellLegend` |
| `KpiStrip`, `Kpi` | `KpiStrip`, `Kpi` (`baseline` for `against`; `note` visible) |
| `KpiStat` | `KpiStat` (LoL part, moved) |
| `Limited`, `TableWrap`, `RateBar` | kept, moved into the shared files |
| Draft board winner buttons, lane answer role pills | not `Seg`: they keep their LoL classes (§4a) |

- **Depends on:** S4.
- **Parallel:** with S5a and S5b.
- **Acceptance:**
  - `grep -rnE "\.hidden\b" src/components/shared/{layout,section,rate,bars,viz}.tsx src/lib/stats/rate.ts` gives no hits. Val's `rate.hidden` branches (`shared/rate.tsx:18`, `shared/viz.tsx:92`) are gone. `aria-hidden` and the `hidden` class stay.
  - `grep -rn "outline-offset\|bg-chart-2\|var(--input) 0 3px" src/components/shared` gives no hits. `grep -rnE "PairBars|PairItem|use-top" src` gives no hits.
  - `grep -rn "\.unit\b" src/components/shared` hits only `unitLabel(...)` calls.
  - Unit tests:
    - `confident`: (10 games, 30%) is true; (9, 50%) is false; (10, 29%) is false.
    - `BarList` with `tone="chart-3"` paints `var(--chart-3)`; a thin rate paints the `--chart-3` hatch with no opacity below 1; a row's text matches `\d+/\d+ games`; an item's `sub` and the "League" legend render; the label has no `truncate` class.
    - `KpiStrip` has `lg:grid-flow-col` and `lg:auto-cols-fr` and no `lg:grid-cols-4`.
    - `Seg` marks the chosen option `aria-pressed="true"` with `bg-primary`; with `disabled`, the group has `opacity-60` and `aria-describedby`.
    - `Block` shows `sub` as text in the document with no Hint button, renders without `title` and with no body margin then, and sets `data-attn`.
    - `Kpi` shows `note` as text with no Hint button; its tick has `bg-foreground`.
    - `Verdict` with no `empty` shows "No clear pattern in this window."; with four items it shows four; it has `data-attn="verdict"` unless `attn` is passed.
    - `RateText` on an empty rate keeps LoL's text, "none in this window". The "too few ... to show" string belonged to the `hidden` branch T0 removed (S6a). `BarList` has no `hl`, `onHover` or `onPick`: no LoL bar filters on click.
  - G9 passes for every S6a pair (§P1 table).
  - G1 and G3 pass.
- **Risk:** medium. Two rate libraries live side by side until C3.

### S6b. PageHead and page filters on LoL data

- **Files:**
  - new `frontend/src/components/page-head/{page-head,heading,heading-state,horizon,head-art,team-kpis}.tsx`
  - new `frontend/src/components/filters/page-filters.tsx`
  - `frontend/src/hooks/{use-teams,page-scope}.ts`
  - `frontend/src/routes/{teams.index,terms,privacy}.tsx` (pilot)
  - new `frontend/tests/components/filters/page-filters.test.tsx`, `frontend/tests/components/page-head/{page-head,team-kpis}.test.tsx`
- **What:**
  - **PageHead with LoL props.** LoL's props today are `games`, `answer`, `children`, `title`, `plain` and `fixed`; Val's are `scope`, `filters`, `abilities`, `required`, `labels`, `art`, `artMap`, `artWait` and `yours`. The new signature, fixed here so nine lanes build on one shape:

    | Prop | Type | Meaning |
    | -- | -- | -- |
    | `title` | `string` | the `h1`; default: the page's nav label |
    | `answer` | `ScopeOut \| null` | the answer's scope: the window used and its games |
    | `games` | `number` | overrides `answer.played` |
    | `plain` | `boolean` | About, Accuracy, `/teams`, `/terms`, `/privacy`: no team line, KPIs or scope line |
    | `fixed` | `boolean` | the page reads its own window (Jungle): no fallback note, no filters |
    | `filters` | `('window' \| 'vs' \| 'side' \| 'game')[]` | the fields `page-filters` shows |
    | `quick` | `boolean` | All games and Recent in the filter bar (Start) |
    | `defaultWindow` | `string` | the window when the URL has none (Start: `all`) |
    | `art` | `string` | one splash, only when nothing else on screen is a splash; default the Rift map |
    | `children` | `ReactNode` | page controls under the heading and scope line, as in Val's PageHead (TeamKpis take the right), `no-print` |

    LoL's `macro` prop is not carried: T0 removed `macro_sides`, its only use.

    - Where each part renders:
      - the team line `{ name, league }`, with the league from the last of `TeamEntry.events`;
      - the scope line in Val's `sub` slot, visible `text-muted-foreground`: "<window label>, N games" (D6). `spec.spec.ts` reads `/All games, \d+ games/` there, and the Jungle test reads `Season \d{4}, \d+ games`;
      - the fallback-window note (feature #11) under it, `text-label text-faint`: it reads `scope.window` against the requested window, "Using X: Y has too few games for this team or the opponent.";
      - `TeamKpis` read `HabitsOut.record` (`TeamRecord`): "Games won", "Won on blue" and "Won on red" from `games`, `blue` and `red`. `value()` appends `unitLabel(rate.unit)` in `text-base font-medium text-faint`, so each reads "12/20 games". It takes the page window from `useScouting().window` and sends no `side` or `game_number`. Without a window, `/habits` answers for the default (meta) window, which differs from the page window (T0 measured 17 of 23 pairs for Head to head). TeamKpis send the window the page answer was served in (`answer.scope.window`), not the URL window, so the KPIs always match the scope line; on Jungle (`fixed`) that is its season (Phase 6, Junie). A unit test asserts that the `/habits` request window equals the scope line window, on Jungle and on one page with a fallback window;
      - `filters` render `page-filters` with those fields; `quick` and `defaultWindow` pass to the filter panel.
    - Split (D21): with all of this in one function, the round 2 prototype's `PageHead` has complexity 33 (limit 20; LoL's old one is 21). `PageHead` keeps the layout. `ScopeLines` renders the scope line and the fallback note. A `useScope` hook in `hooks/page-scope.ts` works out the window label, the game count and the fallback from `answer`, `games` and the URL window. Each function stays under complexity 20 and 150 lines.
    - `HeadArt` is rewritten: one `<img src={MAP_IMAGE}>` inside Val's mask, the wrapper with no opacity, no crossfade layers, no `useSearch`. The image keeps LoL's `opacity-60 saturate-50`, light `opacity-40` (§4a). Val's wrapper `opacity-28` would stack to about 0.17.
    - `Status` is Val's 520 px skeleton, on `bg-accent-tint`.

  - **`page-filters` with LoL fields:**

    - `window` (seasons, events, patches, last N) through `window-fields` (S5b). When the page does not list `window` in `filters`, `page-filters` passes `''` as the panel's `window`, because Val's panel shows window chips only when `window` is non-empty. A patch range in `Filters.unavailable` shows greyed with its game count, and one line states the contract's rule (M18). No reason per entry: the contract sends none.
    - Last N chips with LoL's kept label, the default-patch link and the quick bar, from S5b's filter panel.
    - "All games" stays one click away inside the Filters popover, as in LoL's window section: `window-fields.tsx` exports an `AllGames` row ("Window", one `Pick` "All games N games", pressed on the all window), and `filter-panel.tsx` puts it at the top of the popover when the panel has a window and no `quick` (Start keeps it in the quick bar). Frozen tests click it inside "All filters" (`spec` "window filter: All games widens the sample", the `flows` window loop).
    - `side` (blue, red) and `game` (1 to 5 from `slices`). A greyed game place shows its reason as visible text. Side and game exclude each other.
    - `vs` through `OpponentField`. The panel's `vs` field keeps LoL's visible reason, "Under 2 meetings in <window>", worked out from `Filters.opponents` (`f.opponents && !met.get(slug)`), which stays true for 0 meetings. `useOpponentOff` ("No games for X in <window>") feeds the dialog's `OpponentField` only. `part-b.spec.ts:93` is not edited (D24). The opponent chips are never greyed because of a Last N window (M29).
    - Split the field builders out of `useFilterProps`, so `page-filters.tsx` stays under complexity 20 and 5 parameters.
    - Click to filter (`FilterBy`).
    - The "Filters N" button.

  - **`hooks/use-teams.ts`** adds `usePageSearch`, `useRouteTeam` and `useScouting` on LoL filters.

  - **Pilot:** `/teams`, `/terms` and `/privacy` move to the new PageHead.
- **Depends on:** S5b, S6a.
- **Parallel:** with E1 and L8a.
- **Acceptance:**
  - `grep -rnE "useMaps|weapons|agent-icon|usePageMap|useOperator|useOverview" src/components/{page-head,filters} src/hooks` gives no hits.
  - `npx oxlint src/components/page-head src/hooks/page-scope.ts src/components/filters/page-filters.tsx` gives no `complexity`, `max-lines-per-function` or `max-params` warning. `filter-panel.tsx` stays over the limits as copied Val code (complexity 27, over 150 lines) and is not split here.
  - Recent chips stay enabled with `vs` set (unit test, D25).
  - Unit tests:
    - side and game exclude each other
    - a greyed game place shows its reason as text, with no `sr-only` ancestor
    - a patch range in `Filters.unavailable` renders greyed with its game count and the rule line, and no reason of its own
    - `last-N` window chips show with their kept label
    - the scope line reads "<window label>, N games"
    - the fallback note text for a requested `w1` answered with `w2`
    - one test per prop: `plain` hides the team line, the KPIs and the scope line; `fixed` hides the note and the filters; `title`, `games`, `quick`, `defaultWindow`, `art`
    - TeamKpis render "12/20 games"
    - the `HeadArt` wrapper has no opacity class
  - G9 passes for the PageHead pair. G10's `head-art` probe passes on Start once L1 has merged; until then it compares the legacy Start.
  - G1 to G5 and G10 pass on the pilot pages.
  - Scratch run, not merged: the new PageHead with filters on `/teams/cloud9-kia/economy` and `/teams/cloud9-kia/players`. The `spec.spec.ts` filter and window tests and G10 pass there, with screenshots in the task's scratch folder; `screens/during/` and `screens/after/` carry the record in git. The pilot pages alone have no team, filters, KPIs or fallback note, which are the riskiest props.
- **Risk:** high. Every lane builds on it, and a wrong prop shape costs rework in nine lanes.

### E1. e2e harness on the new URLs

- **Files:**
  - `frontend/e2e/{app,helpers}.ts`
  - `frontend/e2e/{flows,fixes,start,start-overview,spec,draft}.spec.ts` (only the tests in red lists A and B, §8a and §8b)
  - new `frontend/e2e/{reveal,errors}.spec.ts`
  - `docs/refactor/proof-tests.md` (renamed titles, and the role-locator edits below)
- **What:**
  - **`app.ts`:**

    - `routes` become `/teams/cloud9-kia/<page>`. Accuracy and About stay `/accuracy` and `/about`.
    - `redirects` hold the old flat URLs and their targets, for a saved team and for empty storage (`/teams?from=...`).
    - `anyPage` becomes `/teams/cloud9-kia/players`.

  - **`helpers.ts`:** `openFilters` accepts both labels with `/^Filters( \(|\s?\d)/`. C2 removes the old form.

  - **Rewrite each test in red lists A and B** to the new URL model and keep its intent. Two tests are replaced one for one:

    - The first-visit dialog test becomes "with no team and none saved, / opens the team list".
    - The footer test becomes "the footer links About, Privacy and Terms and carries the Riot notice" plus "/terms carries the Riot notice, the licence line, the credit and the data cut". It finds the player places credit by its licence, `CC BY-SA 3.0`, not by the site name, so it holds when L3 switches the source from Liquipedia to Leaguepedia.
    - "the team picker changes the team in the URL and keeps the page" keeps its intent and adds the window rule: from `/teams/a/players?window=<a window b lacks>`, a pick of `b` leaves no `window` in the URL.

  - **`flows.spec.ts`, new:** "after a redirect, Back leaves the app": open `/draft?team=cloud9-kia&opponent=lyon`; `page.goBack()` does not return to the old URL.

  - **Role locators (P5R3-01, D23).** Val's team search is `type="search"` (role `searchbox`) and Val's cmdk input has role `combobox`. These frozen lookups change the locator, with this reason in the PR body and in `proof-tests.md`:

    | Test line | Edit |
    | -- | -- |
    | `draft.spec.ts:92`, `fixes.spec.ts:85`, `part-b.spec.ts:59`, `start.spec.ts:12` and `:16` | `getByRole('textbox', { name: 'Search teams' })` becomes `getByRole('searchbox', ...)`. E1 owns these, since it rewrites those specs' URLs. |
    | `part-b.spec.ts:100` | `getByRole('textbox', { name: 'Search opponent' })` becomes `getByRole('combobox', ...)`. It lands in the lane PR that moves the page this test opens onto `page-filters` (a lane edits only tests that open its page). E1 does not edit it, because until then the page still has LoL's old select. |

    Putting `role="textbox"` on the cmdk input is rejected: it breaks the combobox semantics.

  - Each rewritten frozen test gets a PR-body line with its reason and plan row (D4).

  - **`reveal.spec.ts`:** `test.use({ reducedMotion: 'no-preference' })`. On every page of `APP.routes` at 1440 px, and on Start and Players at 375 px:

    - on Start and Players only (pages long enough to have one), a card below the fold starts with computed `opacity` below 1;
    - on every page, after scrolling to the bottom in steps and waiting 1.5 s, every `.bg-card.rounded-lg` and `.reveal` has `opacity` 1, and none is left at 0.

  - **`errors.spec.ts`:**

    - unknown team: `/teams/zzz/` shows "Team not found" with a way to the team list;
    - team list down: `/teams` with `**/api/teams` answered 500 shows the team-list-down screen with a retry; after `unroute`, retry shows the list;
    - layout error: `/teams/cloud9-kia/` with `**/api/teams` answered 500 shows `TeamLayoutError`'s team-list-down screen, not a blank page;
    - page error: `/teams/cloud9-kia/players` with its `/api/teams/cloud9-kia/players*` call aborted shows the error notice and the API banner with a retry; after `unroute`, retry shows the page;
    - unknown page: `/teams/cloud9-kia/nope` and `/nope` show the 404 page with a way to Start, inside and outside `/teams`;
    - same team: `/teams/cloud9-kia/draft?vs=cloud9-kia` shows the Us picker, not a stuck error;
    - old param: `/teams/cloud9-kia/matchup?opponent=lyon` ends on `?vs=lyon`, and `/teams/cloud9-kia/players?opponent=lyon` ends with no `opponent`.
- **Depends on:** S5b.
- **Parallel:** with S6a (if still open), S6b and L8a.
- **Acceptance:**
  - G7: the full suite passes on the S5b head with no allowed reds.
  - An e2e visits `/terms`, so `GET /api/health` is covered again.
  - `npx playwright test --list` count equals E0 plus the new tests in `reveal.spec.ts`, `errors.spec.ts` and the Back test in `flows.spec.ts`. Retired tests are replaced one for one, and the PR lists the pairs and the new tests.
- **Risk:** medium. Wrong rewrites could hide a real regression, so the PR lists old and new assertions side by side.

### Fan-out lanes

All lanes share this acceptance (call it LA) on top of their own:

- **Page kit:**
  - The page uses PageHead, `page-filters`, `Block`, `Verdict`, `KpiStrip` and the S6a parts.
  - Cards are `Block` (`.bg-card.rounded-lg`) or carry `.reveal`, so they reveal. `reveal.spec.ts` passes for the page.
  - `grep -n "components/legacy\|use-legacy-search" <lane files>` gives no hits.
- **Visible text** (D6): every sentence and number the LoL page shows stays visible text, never only in a Hint, a tooltip or an `sr-only` node.
- **Colors:**
  - Every ported part follows §4a. Cards with a state border carry `data-border="full"`.
  - `grep -n "outline-offset" <lane files>` hits only LoL's own sites (`map-explorer.tsx` point).
  - G9 passes for the pairs the lane uses. G10 passes on the lane's page.
- **Numbers and size:**
  - Every number shows `x/n games`. `pages.spec.ts` "puts a sample beside every percentage" passes for the page.
  - Units print through `unitLabel` (D18): `grep -n "\.unit\b" <lane files>` hits only `unitLabel(` calls.
  - No lane file is over 400 lines by the `max-lines` count (blank lines skipped), and no function in a lane file is over 150 lines, so `npm run lint` shows no `max-lines` or `max-lines-per-function` warning in lane files. The files and functions in "Must split" below are split by their lane.
  - Lint warnings (D14): the PR body gives the oxlint warning count over every file the lane touched, new split files included, at its base and at its head (`npx oxlint <files>`). The head count is not higher.
- **Checks:**
  - G1, G2 (on the lane's page), G3, G5 and G8 pass.
  - G7: the lane's named specs pass, and before the PR the full suite passes.
- **Lane rules:**
  - Files outside the lane's list are read-only, apart from deleting a `legacy/` file whose last importer the lane removed (§11) and adding the lane's probe locators to `screens/states.json`.
  - A shared part's owner keeps its exported names and props stable. A needed change goes in its own small PR, merged first.
  - A lane edits only tests that open its page. An edit to a frozen proof test needs a PR-body line (§11).
  - No lane changes `package.json`.

**Must split** (D14). Sizes are the round 2 dry run after S2's format, by the `max-lines` count; S2's PR gives the final figures. Limits: 400 lines a file, 150 lines a function.

| Lane | File after S3 (`frontend/src/`) | Lines after S2 | Functions over 150 lines |
| -- | -- | -- | -- |
| L1 | `routes/teams.$team.index.tsx` (Start) | 544: split | none |
| L1 | `components/start/habits-extra.tsx`, `components/start/draft-detail.tsx` | under 400 (draft-detail 213) | `HabitsExtra` 162, `DraftDetail` 160 |
| L2 | `routes/teams.$team.draft.tsx` | 753: split | `DraftSeries` 335 (complexity 54, 43 statements) |
| L2 | `components/draft/draft-board.tsx` | 504: split | none |
| L4 | `routes/teams.$team.objectives.tsx` | 395: may split; any added line crosses 400 | `Body` 227 |
| L5 | `routes/teams.$team.maps.tsx` | 526: split | `Body` 254 |
| L6 | `routes/teams.$team.economy.tsx` | 378 | `Body` 197 |
| L7 | `routes/teams.$team.matchup.tsx` | 431: split | `Body` 279 |
| L8a | `components/report/report-editor.tsx` | 1908: split into Val's 9-file shape | `Panel` 302, `Inner` 189 |
| L8b | `routes/teams.$team.report.tsx` | 355 | `Sheet` 253 |
| L9 | `routes/accuracy.tsx` | 391: may split; any added line crosses 400 | `Body` 246 |

The twelfth function, `FilterPanel` (159) in the legacy filter panel (798 lines), is not split: S5b replaces the part, and the legacy file goes with its last importer (§11). The same holds for `legacy/team-picker.tsx` (533) and `legacy/viz.tsx` (403).

| ID | Lane | Files (`frontend/src/` unless noted) | Features (§9) | Named specs | Depends on | Risk |
| -- | -- | -- | -- | -- | -- | -- |
| L1 | Start | `routes/teams.$team.index.tsx`, `components/start/*` | 7, 11, 12, 13 | `spec.spec.ts` judge questions 1 and 2, side, window and evidence tests; `part-b.spec.ts` Start tests; `start.spec.ts`; `start-overview.spec.ts`; `fixes.spec.ts` "Start links carry its all-games window"; new: the Head-to-head tile's `/habits` request carries the matchup's `scope.window` (M24) | S6b, E1 | medium: densest page (373 lines by the lint count today, 544 after S2, measured, so it splits; two functions over 150 lines), reads map parts it does not own |
| L2 | Draft board | `routes/teams.$team.draft.tsx`, `components/draft/*` (new split files included), `components/shared/{champion-icon,lane-leaders,why-text}.tsx`, new `lib/draft/series.ts`, new `hooks/use-series.ts`, new `tests/lib/draft/series.test.ts`, new `tests/hooks/use-series.test.tsx` | 1, 10, 16 (Us and Them fields), 19 | `draft.spec.ts`; `spec.spec.ts` "Draft board:" tests and "counter-strategy"; `part-b.spec.ts` "light theme: a banned champion"; new: one splash at most on the Draft board; new: the series tests in L2 details | S6b, E1 | high: 509-line route by the lint count, 753 after S2, and `draft-board.tsx` 504 (both measured); `DraftSeries` is 335 lines with complexity 54; 20-step Fearless series, mutations |
| L3 | Players | `routes/teams.$team.players.tsx`, `components/players/*`, `lib/game/{flags.ts,player-countries.json}`, new `hooks/use-player-places.ts`, `components/shared/player-flag.tsx` (internals only, props stable), `tests/lib/game/flags.test.ts`, `e2e/app.ts` (remove the `GET /api/players` allowlist line), `lib/text/notices.ts` and `routes/terms.tsx` (player places credit only) | flags from `/api/players`, Russia and Belarus hidden; the credit names the API's `source` and `fetched` | `spec.spec.ts` "champion pools", "filters: a game place"; T0's "Players: a lane answers popover asks the API and shows x/n"; new: no `ru` or `by` flag on Players; unit: the API-fed lookup trims and lowercases the handle | S6b, E1 | medium: switches the flag source (Players is the only page with flags) |
| L4 | Objectives and Jungle | `routes/teams.$team.{objectives,jungle}.tsx`, `components/objectives/*` | 2, 3 | `spec.spec.ts` "macro context" Jungle and Objectives tests; `part-b.spec.ts` Objectives and Jungle tests, T0's control wards test among them | S6b, E1 | medium: hand-built SVG timeline must keep its token classes; `objectives.tsx` is 395 after S2, so it may split |
| L5 | Vision and fights | `routes/teams.$team.maps.tsx`, `components/map/{map-explorer,heat-layer,map-zoom}.tsx`, new split files under `components/map/` (LoL code only, never one of Val's file names) | 4 | `flows.spec.ts` map tests; `spec.spec.ts` Vision tests; `part-b.spec.ts` Vision tests; new: the Control wards view says ward spots are estimated | S6b, E1 | high: Val's map files share names and must never land here; `maps.tsx` is 304 lines by the lint count today, 526 after S2 (measured), so it splits |
| L6 | Economy | `routes/teams.$team.economy.tsx`, `components/economy/*` | 5 | `part-b.spec.ts` "surfaced fields"; `pages.spec.ts` economy | S6b, E1 | medium: recharts colors must stay on tokens |
| L7 | Head to head | `routes/teams.$team.matchup.tsx`, `components/matchup/*` (with `champion-lists.tsx`) | 8 | `spec.spec.ts` "Head to head"; `part-b.spec.ts` "Head to head without an opponent"; `start.spec.ts` "Head to head without your team"; new: a `gone` chip survives a reload and can be removed; new: both `/habits` requests carry the matchup's `scope.window` (M10, M11) | S6b, E1 | medium: `gone` reader and forecast route; 302 lines by the lint count today, 431 after S2 (measured), so it splits |
| L8a | Report store and editor | `components/report/{report-editor.tsx,board.tsx,panel.tsx,own-blocks.tsx,dnd.ts,page-overflow.ts,use-templates.ts}`, `lib/report/report-store.ts`, edit `tests/lib/report/report-store.test.ts` (L8a is its only owner), `e2e/report.spec.ts` (the seed test), new `e2e/fixtures/old-report-draft.json` | 9 (editor, tray, board), 22, storage keys | `report.spec.ts`; `flows.spec.ts` "report editor"; new seed test (details) | S5b, S6a | high: user data in localStorage, 1078-line editor by the lint count, 1908 after S2 (measured) |
| L8b | Report sheet and page | `components/report/{report,sheet}.tsx`, `routes/teams.$team.report.tsx` | 9 (sheet), 18 (sheet notices), report draft key | `report-print.spec.ts`; `part-b.spec.ts` Match report tests; `fixes.spec.ts` "report sheet"; `start.spec.ts` Match report tests; L8a's seed test; new layout-id test and new print test (details) | L8a, S6b, E1 | high: print, A4 measure and saved layouts; `Sheet` is 253 lines |
| L9 | Accuracy and About | `routes/{accuracy,about}.tsx`, `components/{accuracy,about}/*` | 6 | `pages.spec.ts` accuracy and about; new: the "How often the real action was in our five" heading and the chart show with `x/n` | S6b, E1, L3 (player places credit) | low: two light pages, recharts kept; `accuracy.tsx` is 391 after S2, so it may split |

- **L1 details:**
  - T0 already removed M1 to M9 and remapped M5. L1 rebuilds what is left.
  - The Start map image keeps LoL's treatment (`opacity-60 saturate-50`, light `opacity-40`).
  - The feature tiles keep `data-border="full"`; the lead tile keeps `border-brand/50`.
  - The Head-to-head tile (M24) waits for `/matchup` and calls `/habits` with `window: m.scope.window`.
  - The quick bar, the Last N kept label and the default-patch link come through `PageHead` `quick` and `defaultWindow` (S5b, S6b).
  - Split the Start route (544 lines after S2) and the functions `HabitsExtra` and `DraftDetail` ("Must split").
  - `data-attn="sure-card"` stays on each sure card's own element and `data-attn="not-enough"` on its `details` (`e2e/start-overview.spec.ts:23,47` read them). The `repeat` card passes `attn="repeat"` to `Block`.
  - The "won x/n" line under "Which start do they take?" stays (M32).
- **L2 details:**
  - Split `draft.tsx` and `components/draft/draft-board.tsx` (504 lines after S2) into `components/draft/*` files under 400 lines, with no function over 150 lines (`DraftSeries` is 335).
  - Series state (D22): the pure steps move to `lib/draft/series.ts` (add an action, undo, start the next game, the gone set of a board, the pool effect; names may differ) and the React state to `hooks/use-series.ts`, so the route file only renders. The effect stays keyed on `JSON.stringify(body)`, and the series resets only when `us` or `them` change, as today (`draft.tsx:69`).
    - Unit tests, `tests/lib/draft/series.test.ts`: undo at 0 actions reopens the previous game and clears its winner; starting the next game swaps sides and gives `first_pick` to the loser; a null champion (a missed ban) is accepted; 20 actions mark the game finished.
    - Unit test, `tests/hooks/use-series.test.tsx`: a change of `us` or `them` resets the series; a change of the window keeps it.
  - PageHead on the Draft board gets `filters={['window']}`, never `vs`. The Us and Them fields stay the only way to change a team, and they lock after the first step; an opponent field in the filter bar would bypass that lock and wipe a half-played series.
  - New e2e tests in `draft.spec.ts`, on `/teams/cloud9-kia/draft?vs=lyon`:
    - a missed ban, then Undo;
    - game 1 finished with the other team winning: "picks first" shows for the loser, and Undo goes back across the game boundary;
    - clicking the Game 1 tab, then "Back to game 2";
    - after step 3, a window change keeps "Step 4 of 20" and the board;
    - after step 3, the Us field is disabled with the lock reason (the frozen `spec.spec.ts:221` is not edited).
    - `main.tsx` wraps the app in `StrictMode`, so effects run twice in dev: no test counts POSTs. A test reads the last `POST /api/draft/board` and `POST /api/draft/fearless` bodies and expects `games.at(-1).actions.length` to equal the step.
  - A change L2 needs in `components/shared/{champion-icon,lane-leaders,why-text}.tsx` lands first, in its own small PR, before the route work. L1, L3, L7 and L8b import these files, and L2 is the slowest lane.
  - Keep the Fearless pool tabs, 20-step board, picker with greyed reasons, lane answers from `useLaneCounters`, winner buttons, and the Series, Plan and Ledger views from POST `useFearless`.
  - The Us and Them fields use `teams/team-field.tsx` (S5b) and keep calling the team dialog.
  - The Series, Blue side and Picks first controls use `Seg` with `disabled` and `describedBy`. Winner buttons and the lane answer role pills keep their LoL markup and classes (§4a). Undo keeps `disabled:opacity-40`. Game tabs keep `data-border="full"`.
  - The line "There is no live win chance here" stays (§9 #1).
- **L3 details:**
  - Player places come from `/api/players`: Leaguepedia, CC BY-SA 3.0, 283 players. The bundled JSON says Liquipedia, 176 players. Four handles differ (`brokenblade`, `busio`, `isma`, `kaze`), and the API has no `ru` or `by` entry. `HIDDEN_COUNTRIES` stays as the guard.
  - `notices.ts` builds the player places credit from the answer's `source` and `fetched`. `/terms` shows it, and L9's About reads the same export. E1's `/terms` test asserts the credit by its licence (`CC BY-SA 3.0`), which both sources share, so L3 edits no test outside its page.
- **L4 details:**
  - `objectives.tsx` is 395 lines after S2, and `Body` is 227: split it.
  - G5 at 375 px on Objectives and Jungle: every `BarList` label shows in full, wrapped, with no ellipsis (D21).
  - G8 of Jungle at 1440 px shows its 5 KPI tiles in one row (D21).
- **L5 details:**
  - Restyle only. `RIFT_AREAS`, contours, difference ramps and the busiest cells table stay.
  - Chips in `map-zoom.tsx` and the maps route keep LoL's chip colors (§4a).
  - Check: `grep -rnE "minimap|agent|spike" src/components/map` gives no hits.
  - T0 already changed the copy for the dropped 8-spot floor (M26) and the map grid (M31), with `areaOf` in `lib/map/areas.ts`. L5 keeps that wording and that file; the Vision proof tests read the wording.
  - L1 uses `MapExplorer` and `HeatLayer` read-only, so their props stay as they are.
- **L7 details:**
  - Both `/habits` calls (M10, M11) wait for `/matchup` and pass `window: m.scope.window`.
  - `TeamPair` passes `slug`, so both teams show badges (§4a).
  - The "Vs others" column shows an empty state when `elsewhere` is null (M12).
- **L8a details:**
  - Rebuild on Val's 9-file editor shape with LoL's champion pool, "List of champions" block and "Draft plan" board (rows Our bans, Our picks).
  - Per feature, keep whichever editor is the superset. Val's adds template undo, view transitions and `.ed-undo`. Keep LoL's templates, the A4 constants, print, "Reset all" with `confirm()` and localStorage drafts. The two stores are nearly the same file: the draft shape, the `report-draft:` key, `report-templates:` and `report-sheet-theme` match, so old drafts load as they are and need no migration.
  - `withoutBadges` is not ported (D15). Val strips board badges when it loads, applies and saves a template (`report-store.ts:146-173`, `use-templates.ts:29,35`); LoL keeps them. Unit test in `report-store.test.ts`: a template whose board row has `badges` keeps them after a save and a load.
  - Where Val's editor calls `live({ hidden: false, ...r })` (`report-editor.tsx:177`), the port calls `live(r)`. Badge text uses `unitLabel` (D18).
  - LA applies to the report page as it is at the L8a merge (the legacy route). The Page kit items go to L8b.
  - `report-editor.tsx` keeps its current exports and props, so the moved report route and `components/report/report.tsx` compile unchanged until L8b. L8a passes G1 without editing L8b's files.
  - `draftKey` keeps writing `none` for a missing opponent, as LoL does. Val writes an empty string, which would orphan saved drafts.
  - Seed test (`e2e/report.spec.ts`, kept by L8b and V1), with its data in `e2e/fixtures/old-report-draft.json` in the before format (the lanes review's fixture, built from LoL's real ids):
    - Keys: `report-draft:lol:cloud9-kia:lyon:default`, `report-draft:lol:cloud9-kia:none:default`, one `report-draft:lol:cloud9-kia:lyon:<window>` with a real window id taken from `/api/teams/cloud9-kia/filters`, `report-templates:lol` (a template "Match day" whose board row has `badges`) and `report-sheet-theme`.
    - The draft holds a hidden section, an edited title (`tendencies/title`), `off` tiles (`row:They pick first`, `aimed:Azir`, a tendency id), an `order` list and an own board with `badges`.
    - Preconditions per case: the `lyon` draft opens at `/teams/cloud9-kia/report?vs=lyon` with no `my-team`; the window draft at `?vs=lyon&window=<window>`; the `none` draft at `/teams/cloud9-kia/report` with `localStorage['my-team'] = 'none'`, since with a real team stored `NeedOpponent` fills `vs` first. One more case: with `my-team` set to `lyon` and no `vs`, the URL ends on `?vs=lyon` and the `lyon` draft loads.
    - Assertions: the hidden section is absent; the edited title shows; the `off` tiles are absent; the tiles named in `order` appear in that order; the own board shows its names with the badge; the panel lists "Match day", and its badge survives (D15).
  - Unit test on `draftKey`: a missing opponent gives `none`; a missing window gives `default`.
  - The editor imports `Select` from `filters/select.tsx` (S5b), not from `legacy/filter-panel`.
- **L8b details:**
  - The route passes the raw URL `window` (not a resolved one from `page-scope`) and `vs ?? 'none'` to the editor, which builds `draftKey`. A `vs` filled in by `NeedOpponent` counts only once it is in the URL.
  - No opponent (D16): the route keeps LoL's stand-in. With no `vs`, when `my-team` is `none` and the window is not `last-N`, the first `Filters.opponents` entry stands in for `/sheet`, and every part aimed at the coach's team is left out (`routes/report.tsx:29-32`). The fetch stays gated on `enabled: !!against`, and `NeedOpponent` and `NotInData` stay as today. Val's route shape, which calls `/sheet` with no opponent, is not taken: v71 requires `opponent` and answers 422.
  - Every tile id and `Ed` key of `routes/report.tsx` and `components/report/report.tsx` at `c4bc668` stays byte for byte (`title`, `none`, `ban:<champion>`, `pick:<champion>`, `aimed:<champion>`, `game:<n>`, `staple:<role>:<champion>` and the rest). The families include section-scoped text keys `<section>/<k>`, plan row ids `row:<row title>` and `<row title>:title`, tendency ids `<label><name>`, and lineup ids (the player's name). Several embed UI strings, the opponent's display name among them (`Banned against them by ${meta.opponent}`), so those strings stay byte for byte too. `aimed:${subject}` reads `our_bans[].subject` (T0). Ids of rows T0 removed (M19, M20) stay reserved and unused.
  - Layout test, on L8a's fixture: a draft with `hidden`, `order`, `text` and `off` entries that use the before ids, an `aimed:<champion>` id among the `off` and `order` entries. Open the report: the hidden tile is absent, the edited title shows, the tile order holds, and the off section stays off.
  - L8a's seed test passes through the final route.
  - Print: a new test in `report-print.spec.ts` opens `/teams/cloud9-kia/report?vs=lyon` with `emulateMedia({ media: 'print' })`. Every direct child of `.page-in` other than the editor layout (`.ed-layout`) has `display: none`; `aside` and `footer` have no box; `main`'s visible text equals the `.paper`'s. `.ed-layout` stays a direct child of `.page-in`, because Val's rule `main > .page-in > :not(.paper)` and its `.ed-layout.ed-layout` override depend on it. The PR attaches one print-emulated page-1 screenshot at 794 px.
  - Split `Sheet` (253 lines) into functions under 150 lines.
  - `DARK_PAGE` keeps only the `lol` key (C-13).
  - Side marks may use `SideDot` from `shared/icons.tsx`.
- **L9 details:**
  - The Accuracy toggle uses `Seg` with LoL's selected colors. Bars at `accuracy.tsx:166,181` use `BarList` `tone="chart-3"`.
  - `accuracy.tsx` is 391 lines after S2, and `Body` is 246: split it.
  - Accuracy keeps T0's data mapping (M27, M28); L9 owns the card design.
  - About drops Val's `outline-offset-*`, and reads the player places credit from `lib/text/notices.ts` (L3) in place of the hard-coded Liquipedia line (`about.tsx:38`).

### C1. Unit tests in Val's layout

- **Files:** `frontend/tests/**`
- **What:**
  - Port each Val test whose subject now exists in LoL.
  - Write tests for the LoL-only libraries not yet covered:
    - `lib/nav/page-search.ts` LoL keys and the `opponent` to `vs` rename
    - `lib/game/flags.ts`
    - `lib/teams/my-team.ts` migration
    - `lib/report/report-store.ts` keys
  - The `$` splat map is already covered by S5a's `redirects.test.ts`.
  - Vitest's default include finds tests in both `src/` and `tests/` (the dry run passed 30 tests from `src/lib`), so C1 does not depend on S3's move.
- **Depends on:** all lanes.
- **Parallel:** with C2 (`tests/` and `e2e/` are disjoint).
- **Acceptance:**
  - `npm test` passes.
  - Every file in `src/lib/**` and `src/hooks/**` that holds logic has a test under the same path in `tests/`. The PR lists the ones left out and why.
  - `find src -name "*.test.*"` gives no output.
- **Risk:** low.

### C2. Final e2e

- **Files:**
  - `frontend/e2e/**`
  - `frontend/playwright.config.ts` (`testIgnore` for `baseline.spec.ts`, as Val)
  - new `frontend/playwright.baseline.config.ts`
  - `frontend/.gitignore` (`e2e-baseline/`)
  - `frontend/package.json` (script `e2e:visual`; no dependency change)
- **What:**
  - Make `fixtures.ts` and `helpers.ts` match Val's, apart from `APP`-driven values.
  - Drop the dual `openFilters` regex.
  - Port Val's generic specs to LoL pages: `e-focus`, `m-tap`, `n-nav`, `n-vs`, `n-window`, `s-p7` and `baseline`.
  - From `fix-review.spec.ts`, port the generic tests: "an empty ?window= does not crash a page", "<path> has the filter bar", "head to head: going back to no team renders nothing stale". The rest is Val data.
  - Val's "match report with no opponent asks /sheet with no opponent, even with a remembered team" is inverted, not ported as is (D16): v71 requires `opponent` on `/sheet`, so Val's version asks for a 422. The LoL version: with `my-team` set and no `vs`, the URL ends on `?vs=<mine>` and every `/sheet` call carries an `opponent`; with `my-team` set to `none`, the `/sheet` call carries the stand-in and the `none` draft applies. The PR body gives the reason.
  - `m-p8` is not ported: it tests Val's overview prefetch.
- **Depends on:** all lanes.
- **Parallel:** with C1.
- **Acceptance:**
  - The full suite passes.
  - `npx playwright test --list e2e/spec.spec.ts` gives the E0-spec counts, with the same `test.fixme` titles, so `e2e/SPEC.md` still matches.
  - The total count is E0 plus E1's new tests plus the ported specs.
  - `git diff <C1 base> -- frontend/package.json` shows only the `e2e:visual` script.
- **Risk:** medium. Val's specs assume VALORANT pages and need careful adaptation.

### C3. Remove dead code and `motion`

- **Files:**
  - delete whatever is left in `frontend/src/components/legacy/`
  - delete `frontend/src/hooks/use-legacy-search.ts`
  - delete `frontend/src/lib/game/player-countries.json` if L3 covered every player
  - remove unused exports
  - `frontend/package.json`, `frontend/package-lock.json` (remove `motion`)
  - `frontend/src/routeTree.gen.ts`
- **What:** run `npm ci` after the change only when no other task is running (C3 is serial).
- **Depends on:** C1, C2.
- **Parallel:** none.
- **Acceptance:**
  - `grep -rnE "legacy|useLegacySearch|useLegacyNavigate|from 'motion|MotionConfig|team-dialog-seen" src` gives no hits.
  - `ls src/components/legacy` fails.
  - `npm ls motion` lists nothing. Every package in `dependencies` has an importer in `src`; every package in `devDependencies` is named in a config or script. A scratch script prints the check into the PR.
  - G1 to G3 pass, and G6 passes.
  - G7: the full suite passes.
- **Risk:** medium. A missed importer shows up only at build time, which the gates catch.

### C4. Docs

- **Files:** `frontend/AGENTS.md`, `docs/refactor/PROGRESS.md`, `docs/img/2026-12-18-{frontend-after,url-model,color-layers,request-flow-after}.svg`
- **What:**
  - `frontend/AGENTS.md`:
    - the new folder layout (replace the "Structure" lines about `src/components/ui/` and a flat `lib/`)
    - the commands, including `format` and `format:check`
    - the oxlint layering and size rules
    - the URL model (`/teams/$team/<page>`, `vs`)
    - the storage keys
    - the Design bullets that Val's look overrides: the Horizon strip and HeadArt (§10 #9) against "no decorative strips", nested cards against "one box level"
    - the team list: badges from `TeamEntry`, no logo URL
    - the Riot notice: LoL's line in every footer, on `/terms` and on the report sheet
    - hosting: deep links rely on the Dockerfile's `cp dist/index.html dist/404.html`, so they answer HTTP 404 with the app HTML; removing that line breaks every shared link
    - player places: from `/api/players`, credited with its `source` and `fetched`
  - Replace "Team logos come from the API's `logo` URLs" with badge-only (02-diff §8.1 #7).
  - `PROGRESS.md`: one row per merged task.
  - Refresh `docs/img/2026-12-18-{frontend-after,url-model,color-layers,request-flow-after}.svg` against the merged code and drop "target" from their eyebrows.
- **Depends on:** C3.
- **Parallel:** with V1 preparation.
- **Acceptance:**
  - `grep -n "logo\` URLs" frontend/AGENTS.md\` gives no hits.
  - `grep -n "decorative strips\|one box level" frontend/AGENTS.md` shows the rewritten lines only.
  - Every path named in `frontend/AGENTS.md` exists (a scratch script checks).
  - The four SVGs of D1 show no "target" in their eyebrows, and every folder, route and storage key they name exists in the merged code. They still parse as XML and render without overlapping text.
- **Risk:** low.

### V1. Final gate and after screenshots

- **Files:** none in git. Output goes to the session scratchpad. `PROGRESS.md` gets a link.
- **What:** take the after screenshots, the after token snapshot and the after state probe.
- **Depends on:** C4.
- **Parallel:** none.
- **Acceptance:**
  - G1 to G5 pass on every page.
  - G2 runs with `pages-after.json` on all 12 pages.
  - G9 passes for every pair. G10 passes for every probe in both themes.
  - G7: the full suite passes. L8a's seed test and L8b's layout test pass.
  - Proof tests: every title in `docs/refactor/proof-tests.md` is in `npx playwright test --list`, or the file names its new title. `git log -p` on the spec files since T0 shows each change to a frozen test; each has a PR-body line naming the reason and the plan row. V1 lists them.
  - `capture.mjs` with `pages-after.json` at 375, 768 and 1440 px in both themes.
  - Visual review uses §10 as its list of non-bugs.
  - Hosted paths (D9; §12, "Hosted check"): with the password set, `/teams/cloud9-kia/draft?vs=lyon`, `/teams`, `/terms` and `/draft?team=cloud9-kia` each answer HTTP 404 with the app HTML (the body has `<div id="root">`), as LoL's flat paths do today. Without the password they answer 401. A scratch Playwright run with `httpCredentials` opens each: the first three show their page's `h1`, and `/draft?team=cloud9-kia` ends on `/teams/cloud9-kia/draft`. `/api/teams` answers 200.
- **Risk:** low.

## 6. Dependency graph

| Task | Depends on | Can run with |
| -- | -- | -- |
| P1 | none | none (before API on port 8100) |
| D1 | none | any task |
| T0 | P1 | none |
| S1 | T0 | none |
| S2 | S1 | none |
| S3 | S2 | none |
| S4 | S3 | none |
| S5a | S4 | S6a |
| S6a | S4 | S5a, S5b |
| S5b | S5a | S6a |
| E1 | S5b | S6a, S6b, L8a |
| L8a | S5b, S6a | S6b, E1, lanes (it takes a lane slot) |
| S6b | S5b, S6a | E1, L8a |
| L1, L2, L3, L4, L5, L6, L7 | S6b, E1 | each other, L8a, L8b, L9; at most 4 lane slots |
| L9 | S6b, E1, L3 | other lanes |
| L8b | L8a, S6b, E1 | other lanes |
| C1 | all lanes | C2 |
| C2 | all lanes | C1 |
| C3 | C1, C2 | none |
| C4 | C3 | none |
| V1 | C4 | none |

Lane order when a slot frees: L2, L8b (once L8a has merged), L1, L5, then L7, L3, L4, L6, and L9 last (it also waits for L3's credit). The large lanes and the L8a to L8b chain go first, so the last round holds a small lane.

## 7. Waves and critical path

| Wave | Tasks | Agents | Vite | API | e2e or Junie | Total |
| -- | -- | -- | -- | -- | -- | -- |
| 0 | P1 | 1 | 1 (before) | 1 (before, v25) | 1 | 4 |
| 1a | T0 lead's shared set, then workers A to E | 6 | 0 | 1 | 0 | 7 |
| 1b | T0 lead: merge, gates, e2e | 1 | 1 | 1 | 1 | 4 |
| 2 to 5 | S1, S2, S3, S4, one at a time | 1 | 1 | 1 | 1 | 4 |
| 6 | S5a, S6a | 2 | 2 | 1 | 1 | 6 |
| 7 | S5b, S6a if still open | 2 | 2 | 1 | 1 | 6 |
| 8 | S6b, E1, L8a | 3 | 3 | 1 | 1 | 8 |
| 9 to 11 | 4 lane slots (L8a holds one while open) | 4 | 4 | 1 | 1 | 10 |
| 12 | C1, C2 | 2 | 1 | 1 | 1 | 5 |
| 13 to 15 | C3, C4, V1, one at a time | 1 | 1 | 1 | 1 | 4 |

Watchers (CI or PR watch) count against the cap. Before starting one in wave 9 to 11, stop an idle Vite. V1's hosted check adds one server on port 8110 while Vite is stopped, so its wave stays at 4.

Critical path: P1 → T0 → S1 → S2 → S3 → S4 → S5a → S5b → S6b (E1 beside it; the later of the two) → fan-out (9 lanes in 4 slots, about 3 rounds, L2 first) → C2 → C3 → C4 → V1.

L8a leaves the path: it starts after S5b and S6a and runs beside S6b and E1. S6a runs beside S5a and S5b. T0 grows (a second compile round, nine more rows from M24 to M32, three unit tests, one more frozen-test rewrite), but its five workers cut its wall time; it stays on the path. S6b grows (a scratch run on two team pages, the PageHead split) and stays on the path. L2 grows (the series library, its hook, their tests and five e2e tests); it is already the first lane to start, so the order of the path does not change.

## 8. e2e states between S5a and E1

Derived from the specs at `c4bc668`. A test is listed when it asserts a pathname, `team=` or `opponent=` in the URL, a flat `href`, the auto-opened dialog or the footer notices. Any other red test blocks the merge. "May" marks tests that the task author confirms by running them. The `flows.spec.ts` filter loop stays green: `APP.filters` holds only `window` and `side`, whose names do not change. e2e is not in CI, so these reds never block CI; they block only the task's own G7.

### 8a. Red list A: from the S5a merge until the E1 merge

| Spec | Test | Assertion that breaks |
| -- | -- | -- |
| `flows` | every sidebar link navigates and keeps team and window in the URL | `pathname === path`, `team=` |
| `flows` | the team picker changes the team in the URL and keeps the page | `pathname === APP.anyPage`, `team=` |
| `fixes` | the clear button on your team stays cleared: the remembered team does not fill straight back in | `opponent=` |
| `spec` | opponent filter: choosing a team adds the opponent block with x/n | `opponent=` |
| `start` | Start has no inline team grid; Change team opens the one dialog and a pick switches the team | `pathname === '/'`, `team=` |
| `start` | Match report without an opponent explains itself and opens the dialog "Which team are you?" | `opponent=` |
| `start` | your team is remembered on this device and fills in Match report and Head to head | `opponent=` |
| `start` | a pick in the prompt is remembered for the next page | `opponent=` |
| `start-overview` | the old address /summary redirects to / and keeps the search | `pathname`, `team=`, `opponent=` |
| `start-overview` | the old address /brief redirects to /report and keeps the search | same |
| `start-overview` | the old address /reference redirects to /accuracy and keeps the search | same |
| `start-overview` | Start opens on all games, asks who you prepare for and keeps the other pages on their own default | `pathname === '/players'` |
| `start-overview` | the side navigation has no Summary and the shared pages carry the same name and address in both apps | `href` starts with `/players` |

### 8b. Red list B: also red from the S5b merge until the E1 merge

| Spec | Test | Why |
| -- | -- | -- |
| `flows` | the footer carries Riot notice, the licence line and the data cut | The footer keeps the links and the Riot notice line; the licence line, the credits and the data cut move to `/terms` |
| `start` | the sidebar team card opens the same dialog | New TeamCard |
| `start` | the dialog opens by itself once after the intro, not after a reload | Auto-open retired (02-diff §8.1 #3) |
| `start` | the dialog has no serious accessibility issue (may) | Depends on how the test opens the dialog |
| `fixes` | a new team shows loading, never the last team's numbers under the new name (may) | "Change team" path changes |
| `fixes` | the team search box takes focus when the team window opens (may) | Same |
| `draft` | the older own-team key moves to my-team once, and the board follows a team change (may) | Team change now moves the path |
| `flows` | intro plays on a fresh session, not after a reload (may) | Val's intro |
| `z-api-coverage` | every endpoint in the contract is called by some page | `GET /api/health` fed only the old footer's data cut, which moves to `/terms`; no e2e visits `/terms` until E1 |

From the E1 merge on, no test may be red at a merge.

### 8c. URL map (before → after)

| Name | Before | After |
| -- | -- | -- |
| start | `/?team=cloud9-kia` | `/teams/cloud9-kia/` |
| draft | `/draft?team=cloud9-kia&opponent=lyon` | `/teams/cloud9-kia/draft?vs=lyon` |
| players | `/players?team=cloud9-kia` | `/teams/cloud9-kia/players` |
| jungle | `/jungle?team=cloud9-kia` | `/teams/cloud9-kia/jungle` |
| objectives | `/objectives?team=cloud9-kia` | `/teams/cloud9-kia/objectives` |
| maps | `/maps?team=cloud9-kia` | `/teams/cloud9-kia/maps` |
| economy | `/economy?team=cloud9-kia` | `/teams/cloud9-kia/economy` |
| matchup | `/matchup?team=cloud9-kia&opponent=lyon` | `/teams/cloud9-kia/matchup?vs=lyon` |
| report | `/report?team=cloud9-kia&opponent=lyon` | `/teams/cloud9-kia/report?vs=lyon` |
| accuracy | `/accuracy?team=cloud9-kia` | path `/accuracy`; the `team` key stays and is ignored |
| about | `/about?team=cloud9-kia` | path `/about`; the `team` key stays and is ignored |
| notfound | `/no-such-page?team=cloud9-kia` | unchanged (404 page) |
| (old) summary | `/summary?team=cloud9-kia` | `/teams/cloud9-kia/` |
| (old) brief | `/brief?team=cloud9-kia&opponent=lyon` | `/teams/cloud9-kia/report?vs=lyon` |
| (old) reference | `/reference?team=cloud9-kia` | `/accuracy` |

`pages-after.json` opens `accuracy`, `about` and `notfound` at `/accuracy`, `/about` and `/no-such-page`. S5a's `redirects.test.ts` holds the full matrix.

### 8d. Known flake, every task

| Spec | Test | Note |
| -- | -- | -- |
| `report` | data tiles: copied onto a board row with their x/n, a duplicate refused, reordered in their list and kept in print | Fails 3 of 5 on the before build (`86118f8`, before API): the grip click right after a drop does not move the tile (`report.spec.ts:213`). It predates T0. A full run with only this test red is not blocked by it. |

## 9. LoL-only features checklist

From 02-diff §3. Each row names the task that carries the feature and the proof that it survived. T0 freezes these proof tests in `docs/refactor/proof-tests.md` (D4); a later edit to one needs a PR-body line naming the reason and the plan row.

| # | Feature | Carried by | Proof |
| -- | -- | -- | -- |
| 1 | Draft board: fields, Best of 1/3/5, Fearless tabs, 20 steps, picker, recommendations, lane answers (`LaneCounters`, with meetings and games in the role: M22 deleted), winners, Series, Plan and Ledger, 9 error sentences. The line "There is no live win chance here" stays: per pick it is still true (`draft_adds` is history), and the served pre-draft `win` is a new feature, out of scope | T0, L2 | `draft.spec.ts` (4 tests, plus L2's new series tests); `spec.spec.ts` "Draft board:" (6 tests) and "counter-strategy"; `series.test.ts` and `use-series.test.tsx`; `wc -l components/draft/*` ≤ 400 each |
| 2 | Jungle page: start side against the league (the scuttle follow-up went with main, M16) | T0 (`ObjectivesOut.jungle`), L4 | `spec.spec.ts` "macro context: Jungle shows the start side with x/n" (renamed by T0, M16); `part-b.spec.ts` "Jungle names the season it reads" |
| 3 | Objectives page; the control wards share reads `placed` (M25) | T0, L4 | `spec.spec.ts` "macro context: Objectives" (2 tests); `part-b.spec.ts` "click to filter on Objectives"; T0's "Objectives: the control wards share is x/n wards and at most 100%" |
| 4 | Vision and fights: kinds, views, phases, zoom, areas, cells table, estimated ward spots. The copy counts every cell with a spot (M26), and areas follow the new grid (M31) | T0, L5 | `flows.spec.ts` map tests (2); `spec.spec.ts` Vision tests (2; T0 rewrites the kills test for M26); `part-b.spec.ts` Vision tests (3; T0 edits one assertion for M26); `areas.test.ts`; new L5 test: the Control wards view says spots are estimated; `grep -n RIFT_AREAS src/components/map` gives a hit |
| 5 | Economy with recharts; outer plates as one line (M17) | T0, L6 | `part-b.spec.ts` "surfaced fields"; `grep recharts package.json` gives a hit |
| 6 | Accuracy content. The league facts went with main (M27); the win-gate card reads `tests` (M28) | T0, L9 | New L9 test for the heading and the chart with `x/n`; `pages.spec.ts` accuracy |
| 7 | Start "more on their draft": champion lean and ban cards, champion pool, how they open, Fearless shift, bans aimed at them (M5). Ban phase 1 and the first pick stay as "Banned first" and "Picked first" (M1, M2). The slot card, the phase section, specials, blind picks, pick order and the early-ban tooltip went with main. The Head-to-head tile reads `banned_against` in the matchup's window (M24). | T0, L1 | `spec.spec.ts` judge question 1 (3 tests, one renamed by T0 for M1 and M5); `part-b.spec.ts` "Start:" tests (2); L1's tile window test |
| 8 | Head to head `gone` chips; bans, first picks and banned-against remapped (M10 to M12), each `/habits` call in the matchup's window | T0, L7 | `spec.spec.ts` "Head to head"; new L7 test for `gone`; new L7 test that both `/habits` requests carry the matchup's `scope.window` |
| 9 | Report champion tray, list block, Draft plan board, lineup, saved layouts (with their badges, D15), the stand-in team when the coach's team is not in the data (D16) | L8a, L8b | `report.spec.ts` (all, with the board config "Draft plan", "Our bans", "Our picks"); `report-print.spec.ts`; L8a seed test; L8b layout-id and print tests |
| 10 | Champion art from Data Dragon, CDN `16.24.1`, one splash per screen | S3 (move), L2 | `grep -n "16.24.1" src/components/shared/champion-icon.tsx`; new L2 test: at most one splash or HeadArt splash on the Draft board |
| 11 | Fallback-window note | T0 (`scope.window`), S6b | S6b unit test; L1 test that rewrites `scope.window` in the API answer with `page.route` and expects the note |
| 12 | Game filter and click to filter | S6b, L1 | `spec.spec.ts` "judge question 2: the game-in-series filter", "filters: a game place with no games is greyed"; `part-b.spec.ts` "click to filter" (2) |
| 13 | `confident()` gate on the "What we're sure of" cards (first pick and first ban; M3 folded the first-phase list into the first-pick card; M4 went with main) | S6a | Unit test (S6a); `part-b.spec.ts` "every 'What we're sure of' card carries 30% or more of 10 or more games" |
| 14 | Pixel map with snow | S5b keeps (`SNOW` in `pixel-map.tsx`); S4 stacks the grain | `grep -n "SNOW = true" src/components/app/pixel-map.tsx`; G4 z-index check |
| 15 | Default team on first visit | Changed by 02-diff §8.1 #3: saved team, else `/teams` | Ported `n-nav.spec.ts` "with no team and none saved, / opens the team list" and "with a saved team, / and an old page link open that team" (C2) |
| 16 | Team dialog for switching | S5b (`teams/team-dialog.tsx`), L2 (Us and Them fields) | `start.spec.ts` "the sidebar team card opens the same dialog" (rewritten in E1); `fixes.spec.ts` "the team search box takes focus"; S5b scratch check of the Us field |
| 17 | First-visit dialog | Retired by 02-diff §8.1 #3, replaced by `/teams` | E1 replacement test; `grep -rn team-dialog-seen src` gives no hits |
| 18 | Legal notices and data cut. LoL's Riot notice line stays in every footer (D10) | S5b (footer line, `/terms`, `notices.ts`), L3 (player places credit), L8b (sheet) | E1 "the footer links About, Privacy and Terms and carries the Riot notice" and "/terms carries the Riot notice, the licence line, the credit and the data cut"; `report.spec.ts` "sheet prints with its colours and the notices" |
| 19 | `draftbook-own-team` migration | S5b (`lib/teams/my-team.ts`) | Unit test; `draft.spec.ts` "the older own-team key moves to my-team once" |
| 20 | TeamCard on phones | S5b (drawer) | `start.spec.ts` team card test at 375 px, rewritten in E1 to open the drawer |
| 21 | Redirects `/brief`, `/reference`, `/summary` | S5a (`$` splat) | `start-overview.spec.ts` redirect tests (rewritten in E1) |
| 22 | "Reset all" with `confirm()`, `report-templates:lol` | L8a | `report.spec.ts` "checklist: ... gone after reset"; L8a seed test |
|  | Player flags on Players (the only page with flags) from `/api/players`, Russia and Belarus hidden; the credit names the API's `source` and `fetched` | L3 | Unit test on `flags.ts` (hidden list; handle trimmed and lowercased); new L3 test: no `ru` or `by` flag on Players; E1's `/terms` test (the credit's licence) |
| 23 | Lane answers popover (`LaneLeaders`, `/lane-counters`) on Start, the Draft board, Players and Head to head | T0 (`stronger`), L1, L2, L3, L7 | T0's "Players: a lane answers popover asks the API and shows x/n"; `z-api-coverage.spec.ts` with no `/lane-counters` allowlist row |

Storage keys (02-diff §3):

| Key | Kept by | Proof |
| -- | -- | -- |
| `theme` | S5b theme store | `fixes.spec.ts` "blocked storage: the page still gets a theme" |
| `my-team` (slug or `none`) | S5b | ported `n-vs.spec.ts` "a remembered team refills vs ... and my-team keeps its key" (C2) |
| `report-sheet-theme` | L8b | `report.spec.ts` "<theme> sheet prints with its colours" |
| `report-draft:lol:<team>:<opponent or none>:<window or default>` | L8a (store), L8b (route passes raw `window` and `vs ?? 'none'`) | L8a seed test with and without an opponent and with a real window id, rerun through the final route in L8b and V1; unit test on `draftKey`; L8b layout-id test |
| `report-templates:lol` | L8a | L8a seed test |
| `intro-seen` | S5b (`lib/app/intro-seen.ts`) | `flows.spec.ts` intro tests |
| `team-dialog-seen` | retired in S5b | grep gives no hits; S5b drops it from capture |
| `draftbook-own-team` | S5b migration | row 19 |
| `team` (new) | S5a | S5b acceptance; ported `n-nav.spec.ts` "the last team is saved once its page has opened" |

## 10. Approved visual changes

Visual reviewers: these are intended. Do not report them as bugs.

1. Grain over the pixel map, strength 0.05 dark and 0.1 light, hidden in print.
1. Row stripe `bg-stripe`, built from LoL's `--muted`.
1. Team badges (shape and tag on `--badge-*` or the API colour). No team logos.
1. Card drop shadow in light only: `rgb(var(--shadow-ink) / 100%) 5px 5px 20px -5px`. No card shadow in dark. Light `--shadow-1` is none. A hovered `.lift` card keeps its idle shadow: LoL shows no shadow change on hover today.
1. Cards have a top border only (`1px 0 0`), except cards with a state border (draft game tabs including the dashed ones, the Draft side cards and the next-step card with their 2 px side-colour top edge, the feature tiles with the lead tile's `--brand` edge, team cards in the dialog and on `/teams`, ringed and selected cards). Those keep LoL's full border.
1. Radii: chips 999 px (pill chips), small and medium 8 px, large 12 px.
1. Mono headings and labels with -0.04em tracking. The report paper keeps Inter.
1. Body text 14 px with 1.45 line height.
1. Page heading 35 px on phones and 56 px on desktop, with the animated heading words, the Horizon line, HeadArt with its mask, the `{ name, league }` team line and TeamKpis. Horizon and the mask are approved under 02-diff §8.1 #8 and #12, against the "no decorative strips" line in `frontend/AGENTS.md`. The map image inside HeadArt keeps LoL's `opacity-60 saturate-50` (light `opacity-40`). The braces of the team line are `text-brand`, a Val part on a LoL token. The scope line ("<window>, N games") and the fallback note stay visible under the team line (D6).
1. Sidebar 252 px with `nav-on`; the active item takes the `--accent-tint` fill. The glide marker is gone. The featured Draft board item keeps LoL's border and active colors.
1. A phone drawer replaces the tab row. The TeamCard sits in the drawer.
1. The footer holds the About, Privacy and Terms links and LoL's Riot notice line, word for word (D10). The licence line, the credits and the data cut move to `/terms`. The report sheet keeps its notices.
1. Skeletons pulse on LoL's `bg-accent-tint`, with `late-in`. The page skeleton is 520 px tall.
1. Thin scrollbars and the PageScrollbar.
1. Cards reveal on scroll. This is the user's exception to `rules.md` §5.
1. Val's motion classes. The `motion` library and `MotionConfig` are removed, against the library advice in `rules.md` §5. Reduced motion is handled in CSS.
1. Print adds top margin boxes.
1. Table cell padding from Val's `Table`.
1. Filters: a "Filters N" button, a quick bar and a searchable select (cmdk).
1. A first visit with no saved team lands on `/teams`. No dialog opens by itself.
1. Val's error screens: the API banner and "Team not found".
1. `.lift` tiles keep LoL's hover colors (`--line-strong`, `--lift-bg`) and, as today, no shadow change on hover. Val's transition list (it adds `translate`) comes over.
1. Val's intro.
1. Idle filter chips ("Season: Any", "Patch: Any") are `border-input text-muted-foreground`. New state on an existing token.
1. The highlighted option in a searchable select is `bg-accent` (`data-[selected=true]`). It replaces LoL's focus outline on options, which cannot show because cmdk keeps focus in the search box. New state on an existing token.
1. "Load more" on `/teams` is Button `secondary`: `bg-raised hover:bg-accent`. New state on an existing token.
1. The TeamKpis strip in the page heading sits on `bg-raised` with `border-border` dividers and `text-faint` labels. New state on existing tokens.
1. Segmented controls: each button has its own 1 px border, `--input` idle and `--primary` selected, where LoL drew one `--input` border round the group. LoL's colors on Val's shape.
1. Card titles use Val's `Block` heading (h2, `text-base font-bold`) in place of LoL's h3 `text-section font-semibold`. The `sub` line under it stays visible.
1. The scouting chip and team badges show main's `TeamEntry.tag` ("CK" for Cloud9 Kia, was "C9K"), as T0's "Team tags" step sets; `teamTag(name)` fills only an empty tag.
1. Start's "Which start do they take?" shows a "won x/n" line under every start. LoL's code always had it; the privacy floor hid it until main dropped the floor (M32). A record, with no verdict word.
1. Design-system text sizes apply where LoL's `cn` dropped them; colours unchanged. `text-label` and `text-caption` are 12 px (were 13 px): filter chips on Start, Players, Objectives, Vision and fights, Economy, Head to head and Match report; the Vision and fights map controls; the Draft board step numbers and side tags; Head to head's faint labels; Match report's sheet buttons. `text-kpi` is 20 px (was 13 px) on a thin-sample KPI value on Economy and Head to head.
1. Vision and fights: the minute chart is a `Block` with a card heading (Val's `Block` look), where LoL had a small figure caption; the peak line sits beside the heading. Colours unchanged.
1. Draft board: Undo and Start over leave the right of the `h1` and sit at the end of the page heading's control row, after the Us, Them and series fields, because `PageHead` takes page controls as `children` under the scope line (S6b). Their LoL markup and colours stay (§4a).
1. Players: on phones the "won x/n" line under each champion bar sits on its own line, so champion names do not break mid-word. The x/n is unchanged.
1. BarList and the Vision and fights "Which area do they favour?" list on phones: the value column is a fixed 6.5rem as in Val, so a long value wraps and the bar keeps its width.
1. Segmented controls: an unselected button is filled with `--background`, the page background, so its label keeps LoL's contrast where the control sits on HeadArt (Vision and fights, Draft board). On the plain page nothing changes. New state on an existing token.
1. Draft board and Head to head on phones (below 640 px): the comfort and lineup tables stack, Fearless champion names get their own row above the game cells, All options reasons get their own line, and the meetings table fits 375 px. The cell padding of §10 #18 and every x/n stay.

Not changes, for reviewers: popovers, the Draft top pick row and the map frame keep LoL's full border and shadow (D26); focus rings stay LoL's (2 px `outline-ring`, no offset); selected segments stay filled `bg-primary`; chip borders, bar fills, `CompareBars` and heat hatches keep LoL's tokens (§4a); the sidebar TeamCard stays `bg-background/60`; filter reasons, card subs, KPI notes, the Last N kept label and the default-patch link stay visible text (D6); KPI strips keep one column per tile and bar labels wrap, as in LoL (D21).

## 11. Working rules for lanes

- **Worktree:**
  - `git worktree add ../wt-<task> -b refactor/<task> origin/refactor/lol-frontend`, after a `git fetch`.
  - Link dependencies: `New-Item -ItemType Junction -Path ..\wt-<task>\frontend\node_modules -Target ..\wt-lol-frontend\frontend\node_modules`. Do this only when `package.json` equals the head's. Otherwise run `npm ci` in the worktree.
  - The junction shares the Vite cache and the `tsbuildinfo` file. If `tsc` reports a stale error, run `npx tsc -b --force`.
  - `package.json` is frozen from the S2 merge until C3. C2 adds one script and no dependency.
- **Branch and merge:**
  - Branch `refactor/<task>`. PR into `refactor/lol-frontend`. Never into `main`, never a commit on `main`.
  - Rebase on the latest head and wait for green CI. Then squash merge.
- **Commits:** `type(scope): summary`, for example `refactor(draft): rebuild the Draft board on the page kit`. No Claude attribution in commits or PRs. No code comments.
- **Junie review:**
  - Every PR gets a read-only Junie Lite review and one short row in `docs/jetbrains.md`: date, who, tool, task, what it did (1 or 2 sentences), result, evidence.
  - On a rebase conflict in that file, keep both rows.
  - Tick the tools used in the PR template.
- **Legacy files:**
  - A `legacy/` file is deleted by the task that removes its last importer outside `legacy/` (directly or through another legacy file).
  - Known now: S5a deletes `error-screens.tsx`; S5b deletes `shell.tsx`. `team-picker.tsx`, `opponent-select.tsx` and `team-tag.tsx` go with the last of L2, L7 and L8b to merge. `lol-filters.tsx`, `page-head.tsx`, `viz.tsx`, `section.tsx` and `rate.tsx` go with the last lane that imports them.
  - Check before the delete: `grep -rln "legacy/<name>" src` lists only files inside `legacy/`. If another open lane still imports it, leave it. C3 deletes whatever is left.
- **Frozen proof tests:** a change to a test listed in `docs/refactor/proof-tests.md` needs one PR-body line: the test title, the reason, and the plan row (a §9 row, an M row, or a red-list row). A renamed test updates its title in `proof-tests.md` in the same PR.
- **Lint warnings** (D14): there is no baseline file and no checker script; oxlint has no baseline feature. G1 gates errors only, and Val's size limits stay warnings.
  - Every PR body gives the oxlint warning count over the files it touched, new files included, at its base and at its head (`npx oxlint <files>`).
  - In a lane the head count is never higher. A lane that splits a file counts the old path and the new split files together.
  - S2 may raise the count (the format lengthens files). Spine tasks that copy Val files (S4 to S6b) may raise it by the warnings those files bring, naming each Val source in the PR. S6b's own `PageHead` adds no `complexity` warning.
  - The files and functions a lane must split are named in §5, "Must split".
- **Colors:** a task that ports a part follows §4a and adds the pair to G9 if it is not there yet. `screens/states.json` holds one probe per line; on a rebase conflict, keep both sides' lines.
- **Route tree:**
  - Only S5a, S5b and C3 commit `routeTree.gen.ts`.
  - Everywhere else, run `git checkout -- frontend/src/routeTree.gen.ts` before a commit. CRLF churn shows it as changed.
  - After a rebase or a route change, run `npx vite build` first, because `npm run build` runs `tsc -b` before Vite regenerates the tree. On a conflict, take either side and run `npx vite build`, then `npm run build`.
- **Files and limits:**
  - Scratch files go in the session scratchpad: logs, e2e output, Junie output, PR drafts, screenshots. Never in the Hackathon root or in git.
  - At most 10 tasks at once. Agents, servers, Vite, e2e, Junie and watchers all count. Stop idle servers first. One e2e suite at a time on the machine. The full suite runs only before a PR. e2e and Junie share one slot: never run both at once.
  - GRID files are never committed or pasted. Screenshots of results are fine (licence §4(b)).

## 12. Running the app

The API serves the v71 data. Run one API server per machine, started from `wt-lol-frontend`:

```powershell
$env:LOL_DRAFT_APP_DB = 'C:\Users\FSOS\AppData\Local\Temp\claude\s\439815540883\scratchpad\lol-data\after-app.duckdb'
$env:LOL_DRAFT_RATE_LIMIT = '100000'
$env:PYTHONPATH = 'C:\Users\FSOS\AppData\Local\Temp\claude\s\439815540883\scratchpad\lol-data\shim'
$env:PYTHONUTF8 = '1'
uv run lol-draft serve
```

- **Port:** it listens on `127.0.0.1:8100`.

- **Check:** `GET /api/teams` gives 44 teams, each with `tag`, and `GET /api/players` answers.

- **The shim:** a stub for the Unix-only `resource` module. Only a log line uses it. `PYTHONUTF8=1` and the shim are needed on Windows for every server below, the hosted check included.

- **If the scratchpad was cleared,** rebuild with the same four variables set, from `wt-lol-frontend`, GRID data in `STL_DATA_DIR`:

  1. `uv run lol-draft ingest --out <lol-data>\after-build.duckdb`
  1. `uv run lol-draft export --build <lol-data>\after-build.duckdb --out <lol-data>\after-app.duckdb`

  Recreate `shim\resource.py` with a `getrusage` stub first.

**Before server (P1 only).** The same four variables, with `LOL_DRAFT_APP_DB` set to `<lol-data>\before-app.duckdb` (v25), and `uv run lol-draft serve` started from `..\wt-lol-before` (`86118f8`). It takes port 8100, so no after API runs at the same time. Its Vite: `npm run dev -- --port 5099 --strictPort` in `..\wt-lol-before\frontend`. Stop both when P1's captures are done.

Each lane runs its own Vite: `npm run dev -- --port 51NN --strictPort`, with NN the lane number (L1 is 5101, L8a is 5108). Vite already proxies `/api` to 8100. Start Vite only while checking, and stop it after.

e2e:

```powershell
$env:E2E_BASE_URL = 'http://localhost:51NN'
$env:CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npx playwright test e2e/<spec>.spec.ts
```

**Hosted check (V1 only).** It serves the built app the way the Railway image does. Keep the four variables above and add the password:

```powershell
cd frontend; npm run build; Copy-Item dist\index.html dist\404.html; cd ..
$env:LOL_DRAFT_PASSWORD = 'v1-check'
uv run lol-draft serve --port 8110
curl.exe -s -o NUL -w "%{http_code}`n" -u ":v1-check" "http://127.0.0.1:8110/teams/cloud9-kia/draft?vs=lyon"
curl.exe -s -u ":v1-check" "http://127.0.0.1:8110/teams/cloud9-kia/draft?vs=lyon" | Select-String 'id="root"'
curl.exe -s -o NUL -w "%{http_code}`n" "http://127.0.0.1:8110/teams"
```

- The server serves `frontend/dist` of the checkout it starts from (`Settings.web_dir` is `<repo>/frontend/dist`, read at start), so start it from `wt-lol-frontend` after the build.
- `serve` holds the shell, so start it in the background or in a second shell, then run the checks. Repeat the first two `curl` lines for each V1 path; the third, with no password, gives 401.
- Port 8110 leaves the plain API on 8100 alone. The Basic user name is ignored; only the password counts.
- Afterwards stop the server by its PID and run `Remove-Item Env:LOL_DRAFT_PASSWORD`.

Concurrency during the fan-out:

| Item | Slots |
| -- | -- |
| Lane agents (L8a counts while open) | 4 |
| Lane Vite servers | up to 4 |
| API server | 1 |
| One e2e run or one Junie review | 1 |
| Total | 10 |

§7 gives the count for every wave.

## 13. Risk register

| # | Risk | Mitigation |
| -- | -- | -- |
| 1 | T0 removes a feature without a compile error (a hidden branch, a field that became optional). | T0's "Removed with main's API" table, with a source per row. Frozen proof tests (`proof-tests.md`): every edit needs a PR-body line. The full e2e suite gives E0. §9 is walked row by row at T0 and again at V1. |
| 2 | Saved report drafts or templates stop loading (`none` against an empty string in `draftKey`, a resolved window, a filled-in `vs`). | L8a seed test with old-format keys from a fixture of real ids, with and without an opponent, with a real window id and with each case's `my-team` precondition. Templates keep their badges (D15). L8b passes the raw `window` and `vs ?? 'none'` and reruns the seed test through the final route. A unit test on `draftKey`. V1 reruns both. |
| 3 | Old links and bookmarks break (`?team=`, `opponent`, `/brief`). | One `$` splat with a tested map (§8c). The S5a acceptance prints every before and after pair. C1 unit-tests the map. C2 ports `n-nav` and `n-vs`. |
| 4 | Lanes collide on shared files or the route tree. | `components/legacy/` keeps old and new parts apart. Each lane has a file list. Shared part owners keep props stable. The route tree is committed by three tasks only. Junie rows and probe lines: keep both. Each moved test file has one owner. |
| 5 | Color drift: a Val literal or a palette class slips in. | G2 and G3 run on every PR that touches styles or components. Allowed new values are pinned to exact values in the script. |
| 6 | Val's VALORANT map files overwrite LoL's map explorer, heat layer or zoom. | S3 puts LoL's files under `components/map/` first. L5 owns them. A grep for `minimap`, `agent` and `spike` in `components/map` must give no hits. Nobody copies Val's `map/` folder. |
| 7 | The machine runs out of slots or memory (agents, Vite, e2e, Junie). | §7 counts every wave. 4 lane slots. Vite only while checking. One e2e suite at a time; e2e and Junie share one slot. Stop idle servers. |
| 8 | S2 and S3 make rebase pain for any open branch. | Nothing else is in flight during S1 to S4. They are serial and merge in a row. |
| 9 | State colors drift under LoL token names (selected segment, chip borders, bar tones, heat hatch, skeleton, focus offset). G2 and G3 cannot see this. | §4a fixes each state. G9 diffs class tokens per replaced part; G10 probes computed styles against the before build with exact pinned values. |
| 10 | Val's card rule cuts state borders or the light hover shadow. | S4 edit 6, `data-border="full"` on every state-border card, G4 and G10 on tabs, lead tile, team cards and `.lift:hover`. |
| 11 | Report layouts lose hidden tiles, order or edited text when tile ids change. | L8b keeps every tile and `Ed` id byte for byte, reserves the ids of removed rows, and tests a seeded layout. |
| 12 | A legacy file is deleted while still imported, or a second dialog context leaves legacy callers dead. | The last-importer rule (§11) with a grep before each delete; G1 fails on a missing import. S5b keeps one dialog context and proves the Draft board Us field still opens it. |
| 13 | A shared `npm ci` deletes `node_modules` under running tasks. | No dependency change from S1 to C3, and `package.json` frozen from S2 (which only reorders keys). `motion` leaves in C3, which runs alone. |
| 14 | Deep links on the hosted app answer HTTP 404 with the app HTML, because the Dockerfile copies `index.html` to `404.html`. LoL's flat paths already do this today, but after S5a every shared link is a deep path, and a build without the copy answers plain "Not Found". | No backend change (D9). V1's hosted check repeats the Docker steps with the password set and opens four deep paths. C4 records in `frontend/AGENTS.md` that deep links depend on the `cp` line. |
| 15 | A field keeps its name but changes meaning, and nothing fails: control wards per minute, the map floor and grid, comfort pools, league baselines, `won` records, new `WhyCode` and `Unit` values that print "undefined" or a raw key. | T0 step 2 "Same name, changed meaning" and "Every enum value has copy" (measured on 80 paired requests), rows M25, M26, M31 and M32, T0's control wards test, its grep over the Vision files, the `WhyCode`, `Unit` and `areaOf` unit tests, and the lead's check of the rendered text. |
| 16 | e2e reads raw JSON that no type check sees (`part-b.spec.ts` read `opponents[].games`). | T0 renames it and greps `e2e` for `.games`; any later contract change greps `e2e` too. |
| 17 | S2 grows files by 40 to 80 percent, so lane sizes and warning counts jump (129 to 143 warnings in the dry run). | §5 "Must split" names each file and function by its measured post-format size; S2's PR gives the final ones. Each lane PR gives its warning count over touched files, before and after, and it may not go up (§11). |
| 18 | `/habits` and `/matchup` default to different windows, so Head to head mixes windows (17 of 23 pairs for `cloud9-kia`). | Every such `/habits` call passes `m.scope.window` (M10, M11, M24). L1 and L7 test the request. |
| 19 | A Val part hides LoL text (`sr-only`, Hint), and Playwright's `toBeVisible` passes on an `sr-only` node, so a proof test stays green while the coach sees nothing. | D6. S5b, S6a and S6b unit tests check the text is in the document with no `sr-only` ancestor and no Hint. LA "Visible text". `BarList` labels wrap instead of cutting (D21). |
| 20 | Splitting the 753-line Draft board loses a series reset or leaves a stale closure, and the two happy-path tests miss it (missed ban, undo across games, the other team winning). | D22: the series steps in `lib/draft/series.ts` and a hook, with unit tests; five new e2e tests; the effect keyed as today; no `vs` field in the Draft board's filter bar. |
| 21 | The report breaks with no opponent: v71 `/sheet` requires `opponent`, and Val's route and test call it without one. | D16: L8b keeps LoL's stand-in and fetch gate; C2 inverts Val's test. L8a's seed test covers the `none` draft with its precondition. |
| 22 | T0's five workers edit the same file or break each other's imports. | Disjoint file groups checked by reading imports; the lead's shared set and contract memo come first; the lead's checklist diffs each sub-branch against its list; the lead fixes seams after the merge. |

Also considered: the scratchpad database and the before `/maps` answers can vanish on a reboot (rebuild steps in §12; P1 saves the answers again). Val's size warnings stay warnings, counted per PR (row 17).
