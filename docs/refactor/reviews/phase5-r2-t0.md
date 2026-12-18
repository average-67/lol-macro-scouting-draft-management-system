# P5 round 2: T0 (every LoL page onto the v71 contract)

Method: before API (`wt-lol-before`, v25, port 8121) and after API (`wt-lol-frontend`, v71, port 8122), both started and stopped by PID (10 processes, none left). 80 paired requests (160 answers) for `cloud9-kia` (and `lyon` where an opponent is taken) over windows `all`, `2026`, `last-10`, default, and side, game number, phase cuts, plus the draft board POST. Pairs were matched by path with the T0 rename table. Scripts and raw answers: `scratchpad/p5r2/` (`collect.py`, `diff2.py`, `diff3.py`, `diff4.py`, `order.py`, folders `b/` and `a/`, `diff_all.txt`). Ports 8200, 5173, 5175, 8100 were not touched.

Checked and clean (no action): `champions[]` on `/habits` changed order (before roughly by pick weight, after by size of `lift`), but `draft-detail.tsx:19,26` sorts by `picked.x` and `banned.x` itself and `index.tsx` does not index it. Lane counters (`met`, `lane_games`, `own_games`, `edge_gold`) are byte-equal after the rename. `scope.played` equals the old `window.games` on every cut. `thin` still means n under 8. `first_bans`, `first_picks`, `our_bans` (old `bans_on_us`) have equal counts. Player champion lists are equal. The default window is identical in both APIs.

## 1. Silent meaning changes

Nine silent changes measured. The plan handles 3 fully, 2 partly, and misses 4.

| # | Endpoint | Field | Before sample | After sample | What changed | LoL file:line | In plan? | Fix |
|---|---|---|---|---|---|---|---|---|
| 1 | `/objectives` | `control_wards` | `team .3383, league .3236` (share past the halfway line) | `team 1.1011, league 1.1596` (bought per minute), `placed 1464/4506 wards` | share became per-minute rate; the share moved to `placed` | `routes/objectives.tsx:73,171` (`Math.round(v*100)%`) | yes, M25 and its test | none |
| 2 | `/maps/*` | `team`, `league` rows, `phases[].cells_kept`, `minutes` | wards all: 165 team rows, min cell count 8, `cells_kept [32,60,35]`; kills default window: 0 rows | wards all: 157 rows, min count 1, `cells_kept [89,123,142]`; kills default window: 44 rows | every cell with a spot is kept (8-spot floor and one-game minute cut gone) | `maps.tsx:54,85,126,141,171-181,233,239`, `maps.tsx:303` ("under 8 spots"), `map-explorer.tsx:122` | partly, M26 | add `maps.tsx:303` and `map-explorer.tsx:122` to M26; frozen test, see P5R2-T0-01 |
| 3 | `/maps/*` | `frame.grid`, `grid` | wards 20, kills 20, deaths 20 (up to 400 cells) | wards 10, kills 5, deaths 5 (25 cells, rows capped at 50) | cells are 4x (wards) and 16x (kills, deaths) larger; `u`, `v` are the new cell centres | `maps.tsx:37-43` `areaOf` (bands tuned to 0.05 cells), `maps.tsx:142-145,189-195`, `map-explorer.tsx:75,91,137-141` (`1.35/grid`), `routes/index.tsx:349-362` (Start Vision tile) | no | P5R2-T0-02 |
| 4 | `/teams/{t}/forecast`, `POST /draft/board` | `why[].code` | 3 codes: `player_plays, team_bans_phase, league_bans_phase` | + `banned_against_opponent, team_banned_versus, most_played`; 9 of 32 forecast reasons and 28 of 87 board reasons use a new code; `why[].phase` null 18% to 55% | new reason codes; `why-text.tsx:7` is `Record<string,string>` so a new code prints `undefined 8/15` | `components/scout/why-text.tsx:7-17`, used at `matchup.tsx:70,260`, `draft-board.tsx:217,241` | no | P5R2-T0-03 |
| 5 | all rates | `unit` strings | `team-games`, `player-games`, `games when open`, `first heralds`, `dragon 3 takes`, `soul takes` | `teamgames`, `playergames`, `chances`, `heralds`, `takes`, `souls`, new `picks`, `wards`, `snapshots` | strings printed raw after the count | `rate.tsx:23`, `viz.tsx:30,128,193`, `objectives.tsx:214`, `report-editor.tsx:219`; literal `League team-games` at `objectives.tsx:166`; e2e `spec.spec.ts:163` | no | P5R2-T0-06 |
| 6 | `/habits` | `starts[].won`, `after_win.combos[].won`, `after_loss.combos[].won` | hidden, `0/0` on all 4 starts | `33/46, 17/23, 16/31, 24/42` | `won` was always hidden, so `s.won.n > 0` never rendered; now every start card shows "won x/n" (doc: "A record: no test shows it repeats") | `habits-extra.tsx:91-95` | no | P5R2-T0-05 |
| 7 | all macro, habits, jungle | `league`, `league_games`, `league_*` | `league_games 882`; jungle `league.blue 17/32`, `red 24/32`; objectives `turrets[].league 792/882` | `740`; jungle `9/20`, `8/12`; `660/740` | comparison set now leaves out the team; n shrinks by the team's own games (jungle by half, its set is the split's meetings) | `objectives.tsx:112,148,166`, `jungle.tsx:33-34,48-49`, `economy.tsx` league bars | yes, one sentence in step 2 | add acceptance grep for hard-coded league counts in copy; no code change |
| 8 | all | `Rate.hidden` | habits 125 of 1760 rates hidden, players 69 of 320, sheet 73 of 494, fearless 4 of 160 | none; small-n rates show (Fearless game 5 cell `0/1`, `matchup.side_by_game` 3 rows to 5, `players.champions[].won` `1/1`) | privacy floor gone, thin rates now appear | `viz.tsx:19,121,175`, `rate.tsx:8`, `draft-calls.tsx:40`, `players.tsx:28-31,70,112` | yes (hidden branches deleted, M18) | none; keep `n === 0` guards when deleting `hidden` |
| 9 | `/economy` | `plates`, `plates_lost` to `outer_plates` | per lane, per game, took 2.55 / 2.35 / 2.64, lost 2.29 / 2.17 / 2.10 | one line `team 1.81, league 1.77`, `games 142/142` | not a rename: plates before 14:00, one number for all lanes, no "lost"; `x/n` is games with a value, not plates | `economy.tsx:82-86,146-160` | partly, M17 says "x/n" only | M17 text: label "Outer-turret plates before 14:00, per game"; show `games` x/n as the sample, not as the plate count |

Fields found only as measured noise (data version, not meaning): `reference.evaluation` hits moved (for example `ban_in_list` 2025 phase 1: 1712/2646 to 1762/2646) because the lists changed; `evaluation[].phase` is null for the two new kinds (`accuracy.tsx:213` already prints `—`, `KIND[e.kind]` needs the two labels, as r1 said).

## 2. T0 execution design

One PR, one branch `refactor/t0`, cut from `origin/refactor/lol-frontend`. The PR cannot go green piecemeal, so workers work in own worktrees off the lead's step 2 commit, on sub-branches `refactor/t0-a` to `refactor/t0-e`. Each worker touches files no other worker touches, so the lead merges them with `git merge --no-ff` and no conflicts. Sub-branches are never PRs. Slots: lead plus 5 workers is 6, under the limit of 10. No e2e and no Vite during the worker step (one suite at a time, run only by the lead at step 5).

Roles: lead and reviewer is Opus. Workers run in parallel on Sonnet or Opus. A worker finishes when `npx tsc -b 2>&1 | grep -E "<its files>"` prints nothing (tsc is project wide, so a worker never sees a green build, only its own files green), lint is clean on its files, and the greps of its M rows pass.

### Step 0 and 1 (lead)
1. First commit: `docs/refactor/proof-tests.md`.
2. Second commit: `orval.config.ts` transformer, `npm run api`, check `grep -c "export interface Record " generated.ts` is 0 and `TeamRecord` is 1. Commit `generated.ts`.
3. Third commit (shared set, below). After it, tsc shows only worker-file errors: 202 minus 31 equals 171 in wave 1, then 163 in wave 2 (193 minus 30).

### Step 2 (lead): shared set, 31 errors in wave 1, 30 in wave 2
These files are imported by many routes, so they must be final before the workers start.

| File | Errors | Imported by |
|---|---|---|
| `lib/rate.ts` | 1 | 12 files |
| `lib/rate.test.ts` | 1 | none |
| `lib/window.test.ts` | 1 | none |
| `components/scout/rate.tsx` | 2 | 15 files |
| `components/scout/viz.tsx` | 4 | 10 files |
| `components/scout/shell.tsx` (`useScouting`, `PageHead`, `TeamEntry.played`, `HealthOut.played`) | 5 | 9 routes |
| `components/scout/lol-filters.tsx` | 14 (13) | 8 files |
| `components/scout/opponent-select.tsx` | 1 | matchup, report |
| `components/scout/lane-leaders.tsx` | 2 | draft-detail, draft, matchup, players |
| silent, no tsc error: `components/scout/filter-panel.tsx` (M18, privacy copy), `error-screens.tsx` (M29, `last_*` reasons), `why-text.tsx` (P5R2-T0-03) | 0 | lol-filters, shell, draft, matchup |
| `lib/rate.ts` unit label map (P5R2-T0-06) | | |

Contract memo the lead writes in the PR description before the workers branch (their only coupling):
- `LolFilters` props: `kinds`, `answer?: ScopeOut | null`, `defaultWindow`, `quick`. `games` and `macro` are gone: D and E drop `macro` from their calls.
- `PageHead` `answer?: ScopeOut`; it reads `answer.window` and `answer.played`. `jungle.tsx:22` builds a `ScopeOut`-shaped object.
- `RateText`, `solid`, `confident`, `percent`, `LaneLeaders` props unchanged. `useLaneCounters` replaces `useLanes` inside `lane-leaders.tsx`.
- `WhyText` handles every `WhyCode`; the lookup is typed `Record<WhyCode,string>`.
- `map-explorer.tsx` exports `cellsOf` and `allSpots` keep their signatures (A uses them for the Start tile; E owns the file).

### Step 3: workers, disjoint file groups

| Worker | Files (tsc errors wave 1 / wave 2) | M rows and notes |
|---|---|---|
| A, Start | `routes/index.tsx` 15/14, `components/scout/habits-extra.tsx` 13/21, `components/scout/draft-detail.tsx` 16/11. Total 44/46 | M1 to M9, M24 (tile waits for `/matchup`, then `/habits` with `m.scope.window`), drop `opponent` at `index.tsx:119`, fallback note `:132,142`, `Jungle` card via `useObjectives(team,{window})` with no `side`, `starts[].won` decision (P5R2-T0-05), Vision tile at `:349-362` (grid, P5R2-T0-02) |
| B, Draft board, Players, Accuracy | `routes/draft.tsx` 6/5, `components/scout/draft-calls.tsx` 8/1, `routes/players.tsx` 10/10, `routes/accuracy.tsx` 14/13. Total 38/29. Silent: `components/scout/draft-board.tsx` | `useFearless` history to `HabitsOut.fearless`, then wire the POST mutation (two commits); M21, M30; `draft.tsx:487` reword; `Player.games` to `played`; M27, M28, `EvalRow.scope` to `lists`, 2 new `EvalKind` labels, `NoteCode` cases |
| C, Head to head, Report | `routes/matchup.tsx` 20/19, `components/scout/champion-lists.tsx` 1/0, `routes/report.tsx` 19/19. Total 40/38. Silent: `components/scout/report-editor.tsx` (`rateBadge` `hidden?`, lines 219, 222) | M10 to M15, M23, `Suggestion` empty state, both `/habits` calls with `m.scope.window`; M19, M20, `bans_on_us` to `our_bans`; no heading left without a tile (`part-b.spec.ts` "every printed heading has something under it") |
| D, Economy, Jungle | `routes/economy.tsx` 25/24, `routes/jungle.tsx` 2/4. Total 27/28 | M16, M17 with P5R2-T0-07, null `gd15`, `gold`, `closes_when_ahead` (15 errors, empty state), `PlayerLine.off`, drop `macro` |
| E, Objectives, Vision | `routes/objectives.tsx` 15/15, `routes/maps.tsx` 7/7. Total 22/22. Silent: `components/scout/map-explorer.tsx` | M25, `league_for_sides` to `league`, `competition`; M26 plus P5R2-T0-02 (grid) and P5R2-T0-07 (303, 122); drop `macro` |

Sum check: lead 31 + A 44 + B 38 + C 40 + D 27 + E 22 = 202 (wave 1). Wave 2: 30 + 46 + 29 + 38 + 28 + 22 = 193.

Disjointness checked by reading imports (script over all `src` files): among the 22 erroring files plus the silent ones, the only imports between worker groups are `index.tsx` to `map-explorer.tsx` (A uses `cellsOf`, `allSpots`; E owns the file; solved by the frozen exports above), and imports of lead files. Inside a group: A `index` to `draft-detail` to `habits-extra`; B `draft` to `draft-calls` and `draft-board`; C `matchup` to `champion-lists`. `rate.tsx`, `viz.tsx`, `shell.tsx`, `lol-filters.tsx`, `lib/rate.ts` are imported by 9 to 15 files, so they cannot belong to a worker. No two workers share a helper file. `routeTree.gen.ts` shows as modified from CRLF churn: every worker runs `git checkout -- frontend/src/routeTree.gen.ts` before a commit. `docs/refactor/PROGRESS.md` and the PR body are lead only.

### Step 4 (lead)
Merge A to E. Then `tsc -b` must be 0. If a residual error appears it is in a seam (a prop or an export): the lead fixes it, never the worker's file. Run G1 (lint, unit tests, tsc, build), and the T0 acceptance greps.

### Step 5 (lead only): e2e edits and run
e2e is outside every tsconfig, so tsc cannot guard it; one owner avoids edits to `part-b.spec.ts` from five hands. Frozen-test edits (each with its PR-body line):

| Test | Edit | Reason and row |
|---|---|---|
| `spec.spec.ts` "judge question 1: slot-by-slot repeats and bans against this opponent" | drop slot assertion, rename "judge question 1: bans aimed at them, with x/n games" | M1, M5 |
| `spec.spec.ts` "macro context: Jungle shows the start side and scuttle follow-up with x/n" | drop line 163, rename "...shows the start side with x/n" | M16 |
| `part-b.spec.ts` "Vision: a phase with no kept cell is greyed with its reason in view" | new asserted sentence (`:51`) | M26 |
| `spec.spec.ts` "Vision and fights: kills with no cell at 8+ say so instead of a verdict" (`:214`) | rewrite with `page.route` returning `team.rows: []` (as `part-b.spec.ts:42-46` does), new wording | P5R2-T0-01; add to M26 |
| `part-b.spec.ts:95` | `games` to `played` | contract rename, no M row |
| `e2e/app.ts` | remove `/lanes` row, add 5 rows (`flags`, `history`, `protect`, `replay`, `GET /api/players`) | step 5 of the plan |
| new `part-b.spec.ts` "Players: a lane answers popover asks the API and shows x/n" and "Objectives: the control wards share is x/n wards and at most 100%" | add to `proof-tests.md` | plan step 5 |
| `spec.spec.ts:163` unit text `team-games` | removed with M16 | M16 |

Then E0 and E0-spec baselines, full suite once.

### Step 6: review checklist (lead)
1. `git diff --stat` per worker branch touches only that worker's list: `git diff --name-only <base>..refactor/t0-X` compared with the table. Any extra file is a violation.
2. tsc 0, lint 0, unit tests, build; `generated.ts` has `TeamRecord` once, `Record` zero.
3. All acceptance greps of T0, plus new ones: `grep -rnE "\bhidden\b" src` only the allowed hits; `grep -rn "team-games\|games when open" src e2e` no hits; `grep -rnE "8\+|8 spots|under 8" src` no hit in `maps.tsx`, `map-explorer.tsx`, `index.tsx`; `Record<string, string>` in `why-text.tsx` gone.
4. Every M row (M1 to M30 except M22) has a diff hunk; every contract-only row is in the PR block.
5. Each worker's null cases: no `side` added to Jungle or Start jungle calls; `useDraftHabits` has no `opponent`.
6. Windows rule: every Head to head and Start tile `/habits` call carries `m.scope.window` (look for the call sites in C and A).
7. Silent files edited by their owner: `filter-panel.tsx`, `error-screens.tsx`, `why-text.tsx` (lead); `draft-board.tsx` (B); `report-editor.tsx` (C); `map-explorer.tsx` (E).
8. Numbers read on screen, not just compile: Objectives control wards label shows `placed` x/n (at most 100%); Vision area shares versus the cell grid; Start start cards; forecast reasons show no "undefined" (`grep -c undefined` on the rendered page text).
9. Visible-copy sweep: privacy, "one game", "8+", "league facts", "team-games", "pick blind", per r1 P5R1-09.
10. The second compile round: no `any` left from the 14 import errors (`grep -rn "noImplicitAny"` is not enough; check `tsc` at 0 after the shim names are gone).

## 3. Findings

| ID | Severity | Finding | Proposed plan change |
|---|---|---|---|
| P5R2-T0-01 | blocker | The frozen test `spec.spec.ts:214` "Vision and fights: kills with no cell at 8+ say so instead of a verdict" cannot pass after T0 and is not in M26 or any row. It opens `/maps?team=cloud9-kia` (default window, 22 games), clicks Kills, and expects a status "No cell has 8+ kills in N games". Measured: before, kills there had 0 team rows; after, 44 rows (grid 5, 19 to 34 cells per phase). The empty state at `maps.tsx:169-181` needs `team.rows.length === 0`, so it never shows. G7 "full suite passes" fails. | M26 frozen-test column: add this test; rewrite it with a `page.route` that returns `team.rows: []` (the pattern of `part-b.spec.ts:42-46`), new asserted wording; PR-body line cites M26. Add to the step 5 list. |
| P5R2-T0-02 | major | Map resolution changed with no sign in the types: grid 20 to 10 (wards) and 5 (kills, deaths). The Vision area shares come from `areaOf` on cell centres with bands tuned to 0.05 cells: the mid band `abs(u+v-1) < 0.2` holds 7 diagonals at grid 20, 3 at grid 10, 1 at grid 5. Same games, area shares move: wards jungle 26% to 40%, mid 41% to 38%; kills jungle 29% to 18%, top 9% to 15%; deaths jungle 34% to 23%, top 9% to 13% (computed from the two answers with the page's own function). Part of that is the cells now kept, so the page's sentence "Most of their ... are in the ..." and "More ... than the league" can flip. The same grid drives heat radius (`1.35/grid`, `map-explorer.tsx:137-141`) and the Start Vision tile (`index.tsx:349-362`). | Add row M31 (contract only): "Map cells are 10 wide (wards) and 5 wide (kills, deaths)". Action: areas computed from cell bounds (an area owns a cell when the centre is within the band widened by half a cell), or the band limits stated in cells; copy says "map cells 10 by 10 and 5 by 5"; unit test on `areaOf` with all three grids. Owners: E (Vision), A (Start tile). Acceptance: `areaOf` test; no area share moves more than 5 points between the old 20 grid re-binned and the new one on the cloud9 sample (script in the PR). |
| P5R2-T0-03 | major | Three new `WhyCode` values (`banned_against_opponent`, `team_banned_versus`, `most_played`) are not in `why-text.tsx:7-17`, a `Record<string,string>`, so the compiler is silent and the page prints `undefined 8/15`. Measured: 9 of 32 reasons in `/forecast` for cloud9 against lyon and 28 of 87 in the draft board answer after 3 bans use a new code; `matchup.tsx:70` puts the first reason in the sentence "Expect a first ban on X from Y", `draft-board.tsx:217` shows the first three. Also `why[].phase` is null in 55% of reasons (18% before): `why-text.tsx:6` already falls back to "any phase". `most_played` never appeared in my samples; its meaning is not in the old contract. | Add to T0 step 2 (lead, shared set): labels for the 3 codes ("This team banned it against this opponent:", "This opponent banned it against this team:", "Most played by them:" after reading each field's contract text), type the map `Record<WhyCode,string>` so the next code is a compile error. Acceptance: grep the rendered Head to head and Draft board text for `undefined`; a unit test that every `WhyCode` has a label. |
| P5R2-T0-04 | major | The plan sets T0 `Parallel: none` and lists files as one block, but the 202 errors sit in 22 files, 9 to 15 routes import each of 5 shared files, and 6 files need edits with zero tsc errors (`filter-panel.tsx`, `error-screens.tsx`, `why-text.tsx`, `map-explorer.tsx`, `report-editor.tsx`, `draft-board.tsx`), plus `e2e/` which no tsc covers. Run serially it is one long session with no review checkpoint. | Replace "Parallel: none" with the section 2 design: lead step (regen, transformer, shared 31 errors, silent shared files, contract memo), five disjoint worker groups (44, 38, 40, 27, 22 errors), lead merge, lead e2e step, lead review checklist. Record the file lists in T0 "Files". |
| P5R2-T0-05 | minor | `starts[].won` (and `combos[].won`, `league_won`) were hidden with `0/0` in every before answer, so `habits-extra.tsx:91` (`s.won.n > 0 &&`) never drew the line. After: all four starts show "won 33/46" and so on. It is new content under "Which start do they take?" with no row, and the contract doc calls it "A record: no test shows it repeats", so it carries no verdict. | Decide in the plan: keep as a "won x/n" record line (add to §10 approved changes) or gate it behind `s.won.thin`. Worker A's PR line states which. |
| P5R2-T0-06 | minor | Unit strings changed (`team-games` to `teamgames`, `games when open` to `chances`, `player-games` to `playergames`, `picks`, `wards`, `snapshots` new). `RateText` prints `rate.unit` raw (`rate.tsx:23`); `objectives.tsx:166` hard-codes "League team-games". Compact use hides most of it, but tooltips (`viz.tsx:128,193`) and the report badge (`report-editor.tsx:219`) print it. | Lead: one `unitLabel` map in `lib/rate.ts` ("team games", "player games", "chances") used by the five print sites, with a unit test over every `Unit` value. |
| P5R2-T0-07 | minor | M26 and M17 miss sites and meaning. M26 line list lacks `maps.tsx:303` ("under 8 spots" cell in the cells table) and `map-explorer.tsx:122`; after T0 the league cell exists for any cell with one spot, so these strings can only show for a cell the league never had. M17: `outer_plates` is plates before 14:00 per game, one number for all lanes, no "lost" side; the old lines were per lane, taken and lost (2.55 per lane). The remapped card must say "before 14:00" and its `x/n` is games with a value. | Add the two lines to M26's list and the Vision grep. M17 text: label "Outer-turret plates before 14:00, per game", sample line "142 of 142 games". |
| P5R2-T0-08 | minor | Workers cannot show a green build alone because `tsc -b` is project wide and `package.json` is frozen. Without a filter each worker sees 160+ errors from the others. | Worker definition of done in the plan: `npx tsc -b 2>&1 | grep -E "<own files>"` empty, lint on own files, own M-row greps. Wave 2 errors (the 193 count) appear inside each group, not across groups. |
| P5R2-T0-09 | minor | `map-explorer.tsx` is used by two groups (`index.tsx` imports `cellsOf`, `allSpots`; `maps.tsx` imports more). If E changes an export, A breaks and tsc names A's file. | Freeze both exports in the contract memo; E may add, never change a signature. |
| P5R2-T0-10 | minor | The jungle league baseline halves (`17/32` blue to `9/20`, `24/32` red to `8/12`) and objectives league n drops from 882 to 740: the set is the team's own games' opponents without the team. The plan says "league baselines leave out the team itself" but gives no check; `jungle.tsx:48-49` and the Start Jungle card would show a percent about 8 points lower for the same games. | One line in M-note "same name, changed meaning": the league lines on Jungle, Objectives, Economy and Start compare against other teams only; the PR shows one before and after number from the table above. No code change. |

Counts: 1 blocker, 3 major, 6 minor.
