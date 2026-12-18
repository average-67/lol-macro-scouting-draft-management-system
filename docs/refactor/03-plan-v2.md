# 03 Plan v2: port Val's frontend into LoL

Date: 2026-12-18. Base: `refactor/lol-frontend` at `7fd2525` (its `frontend/` equals `c4bc668`). Val source: `../wt-val-src` at `7549fe08`. Before app: `../wt-lol-before` at `86118f8` on the v25 data. Inputs: `03-plan.md` (v1), the four phase 4 reviews (completeness, order, risk, colors), `PROGRESS.md`, `01-val-analysis.md`, `02a-lol-analysis.md`, `02-diff.md` (with the §8.1 answers), `docs/features.md` ("Removed"), `AGENTS.md`, `frontend/AGENTS.md`, `../rules.md`.

This plan replaces v1. It stands alone.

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

## 1. Goal and limits

- LoL ends with Val's frontend layout: folders, shell, routing, shadcn parts, page kit, styling and patterns.
- Every LoL feature keeps working. The checklist in §9 names the proof for each one.
- Data that main's API removed follows main (D3). T0's "Removed with main's API" table lists every widget removed or remapped, with its source.
- Every LoL color stays. State colors in ported parts are LoL's (§4a). The only new colors are the approved additions in 02-diff §6.10 and the card shadow drawn with `--shadow-ink`.
- No backend change. No new feature pages (flags, history, protect, replay stay out: 02-diff §8.1 #10).
- Team marks are badges only. No logos (02-diff §8.1 #7).

## 2. Phases at a glance

| Phase | Tasks | Count | Runs |
| -- | -- | -- | -- |
| Prep | P1 | 1 | first, alone (it holds port 8100 with the before API) |
| Contract | T0 | 1 | after P1 |
| Spine | S1, S2, S3, S4, S5a, S5b, S6a, S6b, E1 | 9 | one after another, except S6a and E1 (§6) |
| Fan-out | L1 to L9, with L8 split into L8a and L8b | 10 | at most 4 lane slots at once |
| Closing | C1, C2, C3, C4, V1 | 5 | C1 with C2 |

26 tasks. One PR each. v1's C5 is folded into S5a.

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
| 9 | Match report split: L8a (store and editor) and L8b (sheet and page). L8a starts after S5b and S6a. | LoL's editor alone is 1132 lines. L8a touches no route and no page-search file, so it runs beside S6b and E1. Its `panel` and `own-blocks` import `filter-panel` (S5b). |
| 10 | Jungle joins Objectives (L4). About joins Accuracy (L9). | Jungle is 65 lines and reads `ObjectivesOut.jungle`. About is 82 lines. Both are too small for their own lane. |
| 11 | S5a writes the URL map (`pages-after.json`) and the capture keys. | The URLs are final at S5a (§8c). Lanes need the map for G2, G8 and G10. |
| 12 | `against` is not ported. Legacy `opponent` maps to `vs` on Start, Draft board, Head to head and Match report, and is dropped on the other pages. | In the v71 contract only `/history` takes an opponent filter, and no LoL page calls it. `/habits` lost `opponent` (its params are `window`, `game_number`, `side`). Start's only opponent reader after T0 is `useMatchup`, which is the `vs` meaning. This matches 02-diff §8.1 #2 and Val's `VERSUS_PAGES`. |
| 13 | The team dialog stays for switching (TeamCard, Draft board Us and Them fields). The first-visit auto-open goes. | 02-diff §8.1 #3: `/` goes to the saved team or `/teams`; the dialog stays for switching. |
| 14 | `package.json` is frozen from the S1 merge until C3. `motion` leaves `package.json` in C3. S5b only removes its imports. | Lane worktrees share `node_modules` through a junction. An `npm ci` in S5b would delete `node_modules` under running Vite and `tsc` in S6a, L8a and E1. An installed package with no importer is harmless. |
| 15 | Fan-out runs 4 lane slots at once, not 5 or 6. | The cap is 10 tasks. 4 lane agents, up to 4 Vite servers and 1 API server make 9. The tenth slot is one e2e run or one Junie review, never both. |
| 16 | T0 applies main's removals with a "Removed with main's API" table. | 02-diff §7.3 missed `slots`, `phases`, `blind`, `pick_order`, `specials` and fields outside `/habits` (R3-01). The user decided: follow main (D3). |
| 17 | T0 freezes the list of LoL-only proof tests (`docs/refactor/proof-tests.md`). Any later edit to a frozen test needs a PR-body line. V1 checks the list. | A dropped widget plus an edited spec would pass every gate (R3-02, D4). |
| 18 | §4a fixes the state colors of every ported part, and G9 and G10 check them. | Val's parts bring other state colors under LoL token names (C-01 to C-06, C-09 to C-14). G2 and G3 cannot see that (C-07). |

Conflict with `rules.md` §5, recorded for reviewers: Val drops the `motion` library and `MotionConfig`, and its cards reveal on scroll. The user's standing rule allows card reveal on scroll. Both are listed in §10.

## 4. Shared checks

Tasks cite these by ID.

| ID | Check | Command or method | Pass |
| -- | -- | -- | -- |
| G1 | Gates | `npm run lint`, `npm test`, `npx tsc -b`, `npm run build` in `frontend/`. From S2 on, also `npm run format:check`. | Lint 0 errors. All unit tests pass. Build exits 0. Warnings from Val's size rules are allowed and listed in the PR. |
| G2 | Token diff | `node docs/refactor/screens/tokens.mjs <base> <scratch>/tokens-<theme>.json <theme> frontend <pages file>`, then `node docs/refactor/screens/tokens-diff.mjs docs/refactor/screens/before/tokens-<theme>.json <scratch>/tokens-<theme>.json`, for `dark` and `light`. The pages file is `screens/before/pages.json` before S5a and `screens/pages-after.json` from S5a on. | Exit 0. Pages pair by name. Every custom property whose before value is a color is unchanged. Added or changed keys are only those on the pinned allowlist (P1), each at its exact value. `body` `color` and `backgroundColor` are unchanged. Light `--positive` is `#1f8a55`. |
| G3 | Color set | `node docs/refactor/screens/colors.mjs frontend/src --compare docs/refactor/screens/before/colors.json` | Exit 0. No color literal that is not in the before set, except the 10 badge hexes and `#16181d` (`--badge-ink`). `rgb(0 0 0 / 100%)` never appears. |
| G4 | Shadow, borders and stacking | `node docs/refactor/screens/shadows.mjs <base> <theme> frontend` | Light: a plain `.bg-card.rounded-lg` has `box-shadow: rgb(10, 20, 40) 5px 5px 20px -5px` and `border-width: 1px 0px 0px`. Dark: the shadow is `none` or fully transparent. Both themes: the ringed cards (selected team in the dialog, the next draft step) show their `--brand` ring; the draft game tabs (selected, unselected, dashed unreached), the feature tiles (lead and plain) and the dialog team cards have `border-width: 1px` on all sides with the before border colors and style; a hovered light `.lift` card has the before `--shadow-2` value, and a hovered ringed `.lift` card keeps its ring. Grain `body::before` z-index is `-5`; the pixel map canvas is `-10`. |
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
| `Seg` (`shared/layout.tsx`) | idle | `border-border text-muted-foreground hover:border-input hover:text-foreground` on Val's chip shape | S6a |
| `Seg` | selected | `aria-pressed="true"`, `border-primary bg-primary text-primary-foreground` | S6a |
| `FilterChip`, chips in `filters/select.tsx`, `map/map-zoom.tsx`, the maps route | idle / hover / off hover / selected | `border-border` / `hover:border-input` / `hover:border-border` / `border-brand bg-accent-tint font-medium text-foreground` | S5b, L5 |
| `Skeleton` (`ui/skeleton.tsx`) | loading | `animate-pulse bg-accent-tint` | S4 |
| `BarList`, `BarItem` | fill | `var(--chart-1)` by default; a `tone` prop gives `var(--chart-3)` (Draft detail, ban bars, Accuracy; Jungle's `chart-3` card went with M16) | S6a |
| `BarList`, `BarItem` | thin sample | hatch `repeating-linear-gradient(45deg, var(--chart-3) 0 3px, transparent 3px 6px)`, full opacity | S6a |
| `PairBars`, `PairItem` | bars and legend swatches | first series `--chart-1`, second `--chart-3` | S6a |
| `HeatCell`, `HeatCellLegend` | thin cell | hatch on `var(--track)`. After T0 the one user is Head to head's "side and pick order by game" card (`side_by_game`); M8 and M14 removed the others. | S6a |
| every ported part | focus | `focus-visible:outline-2 focus-visible:outline-ring`, no `outline-offset-*`. LoL's own offsets stay (`map-explorer` point, `report-editor.css`). | every task that ports a part |
| `Button` | disabled | the LoL site's own opacity, passed in `className` (`disabled:opacity-40` on Draft board Undo, `opacity-45` on an off filter, 50 and 60 where LoL has them) | lanes |
| `Button` | LoL's outlined secondary | `variant="outline"` (`border-border bg-card hover:border-brand`), never Val's `secondary` | lanes |
| team cards (dialog and `/teams` list) | hover / current team | `.lift` (`--line-strong`, `--lift-bg`, light `--shadow-2`) / `border-brand ring-1 ring-brand` | S5b |
| featured Draft board nav item | idle / active | `border border-border` / `border-brand bg-accent-tint` on Val's NavItem shape | S5b |
| `HeadArt` map image | default | `opacity-60 saturate-50`, light `opacity-40`, under Val's mask | S6b |
| `.bg-card.rounded-lg` | card | `--card-shadow`; top border only, except `data-border="full"` (all four borders, LoL's colors) | S4 |
| `.bg-card.rounded-lg.lift` | hover, fine pointer | `--shadow-2` (light value as before, none in dark); a ringed card keeps its ring | S4 |
| report `DARK_PAGE` | dark sheet | `lol` key only; the `val: '#0f1923'` key goes | L8b |
| `TeamTag`, `TeamBadge` (`components/teams`) | badge | `TeamEntry.colour` and `ink`, else `--badge-N` and `--badge-ink` (approved, §10 #3) | S5b |

`data-border="full"` goes on every card with a state border: the draft game tabs, the feature tiles (the lead tile's `border-brand/50` is its state; the plain tiles share the component and keep their full `border-border`, as today), the team cards in the dialog and on `/teams`, and any lane card LoL draws with `border-brand`.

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
    - It skips `src/api/generated.ts` and `src/routeTree.gen.ts`.
    - `--compare` fails on any literal not in the given set, apart from the badge values.

  - **shadows.mjs:** opens Start, Draft board (Best of 3, so the game tabs show) and the team dialog. It prints the computed `box-shadow`, border widths, colors and style of: a plain card, a ringed card, the three kinds of game tab, the lead and a plain feature tile, a dialog team card, and a light `.lift` card and a ringed `.lift` card under hover. It prints the `body::before` and pixel-map z-index.

  - **class-tokens.mjs (G9):** reads each pair in `part-pairs.json`: a LoL original (`<path at c4bc668>#<export>`) and a port (`<path>#<export>`). It extracts the export's source, collects the color-bearing tokens (G9), and diffs the multisets. Each pair has an allowlist of exact tokens, and each entry names the §4a or §10 row that allows it. Initial pairs:

    | LoL original (`c4bc668`) | Port | Lands in |
    | -- | -- | -- |
    | inline skeletons (`feature-tile.tsx:63`, `shell.tsx:288`) | `ui/skeleton.tsx` `Skeleton` | S4 |
    | `scout/error-screens.tsx` | `errors/{api-down,error-notice,not-found}.tsx` | S5a |
    | `scout/filter-panel.tsx` chip | `filters/filter-panel.tsx` `FilterChip`, `filters/select.tsx` | S5b |
    | `scout/team-picker.tsx` `TeamGrid` card | `teams/team-list.tsx` card, `teams/team-dialog.tsx` card | S5b |
    | `scout/team-tag.tsx` `TeamTag` | `teams/team-tag.tsx` `TeamTag` (allow: §10 #3) | S5b |
    | `scout/shell.tsx` nav link and featured link | `app/shell.tsx` NavItem (allow: §10 #10) | S5b |
    | `scout/viz.tsx` `Segmented` | `shared/layout.tsx` `Seg` (allow: `border-border`, `hover:border-input`, `border-primary`, §4a) | S6a |
    | `scout/viz.tsx` `BarRows` | `shared/bars.tsx` `BarList`, `BarItem` | S6a |
    | `scout/viz.tsx` `CompareBars` | `shared/bars.tsx` `PairBars`, `PairItem` | S6a |
    | `scout/viz.tsx` `HeatCell`, `HeatLegend` | `shared/viz.tsx` `HeatCell`, `HeatCellLegend` | S6a |
    | `scout/viz.tsx` `VerdictBand`, `KpiStrip`, `Kpi`, `KpiStat` | `shared/layout.tsx` and `shared/viz.tsx` `Verdict`, `KpiStrip`, `Kpi` | S6a |
    | `scout/section.tsx` `Panel`, `Card`, `Section`, `EmptyState` | `shared/layout.tsx` `Block`, `shared/section.tsx` `Section`, `EmptyState` | S6a |
    | `scout/rate.tsx` `RateText`, `RateBar` | `shared/rate.tsx` `RateText`, `RateBar` | S6a |
    | `scout/shell.tsx` `PageHead`, `Status` | `page-head/*`, `Status` | S6b |

  - **states.mjs and states-diff.mjs (G10):** each probe in `states.json` names a page (by name), a locator for the before build, an optional locator for the after build, an action (with an optional per-build route pattern) and the props to read. Props: `color`, `backgroundColor`, `backgroundImage`, the four border colors and widths, `borderStyle`, `boxShadow`, `outlineColor`, `outlineWidth`, `outlineStyle`, `outlineOffset`, `opacity`. Hover uses `locator.hover()`. Focus is reached with the keyboard (`Tab`), so `:focus-visible` applies. One probe per line in the file. Probes:

    | Probe | Page | Element and state |
    | -- | -- | -- |
    | chip | players | a window chip in the filter panel: idle, hover, selected, off (greyed), focus |
    | seg | accuracy | the toggle (`aria-pressed`): idle, hover, pressed, focus |
    | bar | start | a ban bar fill (`--chart-1`) and a thin bar (hatch) |
    | bar3 | accuracy | a `chart-3` bar fill |
    | pair | objectives | the two `CompareBars` fills and the legend swatches |
    | heat | matchup | a thin cell and the legend hatch in the "side and pick order by game" card (`side_by_game`) |
    | skeleton | start, with the habits call held by `page.route`: `**/api/teams/*/draft-habits*` on the before build, `**/api/teams/*/habits*` after | the skeleton fill |
    | card | start | a plain card: borders and shadow |
    | lift | start | a plain feature tile, idle and under hover |
    | lead | start | the lead feature tile |
    | tab | draft (Best of 3) | selected, unselected and unreached game tabs |
    | ring | team dialog | the current team card, idle and hover |
    | disabled | draft | Undo at step 1 |
    | nav | any page | the active nav item and the featured Draft board item |

    Pinned allowlist at P1, keyed on the element kind, not the probe name:

    - any probed `.bg-card.rounded-lg` without `data-border="full"`: `border-width` `1px 0px 0px` (§10 #5)
    - any probed `.bg-card.rounded-lg` at idle, light: `box-shadow` `rgb(10, 20, 40) 5px 5px 20px -5px`; dark: unchanged from before (§10 #4)
    - a ringed card at idle, light: `box-shadow` `<before ring shadow>, rgb(10, 20, 40) 5px 5px 20px -5px`; dark: unchanged (§10 #4)
    - an unringed `.lift` card under hover: the before `--shadow-2` value (§10 #4, #22)
    - active nav item `backgroundColor`: the before `--accent-tint` (§10 #10, the marker becomes the item's own fill)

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

### T0. Move every page onto the v71 contract

- **Files:**
  - new `docs/refactor/proof-tests.md`
  - `frontend/orval.config.ts`
  - `frontend/src/api/generated.ts` (regenerated)
  - `frontend/src/routes/*.tsx`
  - `frontend/src/components/scout/*.tsx`
  - `frontend/src/lib/{rate,window,team-tag,flags}.ts` and their `*.test.ts`
  - `frontend/e2e/app.ts`
  - spec files, only for the rows of the "Removed with main's API" table
  - `docs/refactor/PROGRESS.md` (Removed table and e2e baseline)
- **What:** 0. **Freeze the proof tests.** First commit of the branch: `docs/refactor/proof-tests.md`, one row per proof test of §9 and its storage table, with spec file, exact title at `c4bc668` and §9 row. Generic entries in §9 ("`part-b.spec.ts` Start tests (2)") become exact titles here.
  1. **Rename `Record`.** In `orval.config.ts`, add an inline `input.override.transformer` function that renames `components.schemas.Record` to `TeamRecord` and rewrites every `$ref: '#/components/schemas/Record'`. orval 8.50 types it as `InputTransformerFn = (spec) => spec` (`node_modules/@orval/core/dist/index.d.mts:1921-1925`). Then run `npm run api`.
  1. **Fix every compile error** with this map (02-diff §7.3 plus fields found since):
     - `useLanes` becomes `useLaneCounters`; lane answers read `LaneCounters.stronger`.
     - `useDraftHabits` now targets `/habits`, and its body is `HabitsOut`.
     - The Fearless history comes from `HabitsOut.fearless`.
     - `useLedger` becomes the POST `useFearless`.
     - `useJungle` is replaced by `ObjectivesOut.jungle`.
     - `usePreviewRoute` becomes `useForecastRoute`.
     - Every `Rate.hidden` branch is deleted, `games` becomes `played`, and `window` becomes `scope.window`. The fallback note reads `scope`.
     - `Filters.game_numbers` is replaced by `slices`. `macro_sides` is gone.
     - The `below_privacy_floor` sentence is removed.
     - `ChampionStat.league_picked` becomes `league`.
     - `FirstSide` and `FirstTake` `league_for_sides` become `league`. `ObjectivesOut.league` becomes `competition`.
     - `MapOut.estimated` becomes `evidence === 'estimated'`. `MapOut.window.games` becomes `scope.played`; `window.value` becomes `scope.window`.
     - `ReferenceOut.win_gate` becomes the win-gate rows of `evaluation`. `league_facts`: remap to `notes` (`Note.code`, worded by the client) if they carry the same facts, else add a Removed row.
     - `SheetOut.bans_on_us` becomes `our_bans` (same description: the team's 5 most frequent bans against `opponent`). Its tile ids (`aimed:<champion>`) stay.
  1. **Team tags:** use `TeamEntry.tag`. Keep `lib/team-tag.ts` and its test: Val's `use-teams.ts` falls back to `teamTag(t.name)` when a tag is empty.
  1. **Player countries:** keep `player-countries.json` for now. L3 switches to `/api/players`.
  1. **Coverage allowlist** in `e2e/app.ts` `unusedEndpoints`:
     - Remove `GET /api/champions/{champion}/lanes`.
     - Add `GET /api/teams/{team}/flags`, `/history`, `/protect`, `/replay` and `GET /api/players`.
  1. **Removed with main's API.** Apply the table below. Complete it from the compiler: every widget, filter or sentence that loses its field gets a row. A row's source is a `docs/features.md` "Removed" row, or "contract only" when main dropped the field with no such row. Contract-only rows follow main too: removed, or rebuilt from the field the contract's own description names. The T0 PR lists the contract-only rows in one block, so the user sees them. The table goes into the PR body and `PROGRESS.md`.
  1. **Proof test edits.** Each edit to a frozen test cites its table row in the PR body (D4).

#### Removed with main's API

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
| M10 | Head to head "Banned against <team>" (`routes/matchup.tsx:108`) | `MatchupOut.bans_aimed` | features.md: `champions[].banned_against` | Remapped: reads the team's `/habits` `champions[].banned_against` | none |
| M11 | Head to head "<opponent> first picks" (`matchup.tsx:107`) | `preview.their_first_picks` | features.md: the opponent's own `/habits` `first_picks` | Remapped | none |
| M12 | Head to head "<team> banned", "<opponent> banned" (`matchup.tsx:97-101`) | `preview.our_bans`, `preview.their_bans_on_us` | moved in the contract | Remapped to `MatchupOut.our_bans`, `their_bans` | none |
| M13 | Head to head mirror bans (`matchup.tsx:111-120`) | `mirror_bans` | features.md: duplicate of `our_bans`, `their_bans` | Removed | none |
| M14 | Head to head by game number (`matchup.tsx:125-140`) | `head_to_head.by_game_number` | features.md: no coach question; `side_by_game` stays | Removed | none |
| M15 | Head to head "<team> wins their meetings" (`matchup.tsx:69`) | `HeadToHead.word` | features.md: the rating again; the record stays | Removed; the record line stays. `SeasonStrength.word` (line 58) stays. | none |
| M16 | Jungle "Where does the first scuttle follow?" and the two follow-up KPIs (`jungle.tsx:37-38,50-51,59`) | `Jungle.follow_up` | features.md: does not repeat | Removed | `spec.spec.ts` "macro context: Jungle shows the start side and scuttle follow-up with x/n": the follow-up line goes; renamed "macro context: Jungle shows the start side with x/n" |
| M17 | Economy "Do they win or lose turret plates?" and "Turret plates per game" (`economy.tsx:82-86,146-160`) | `plates`, `plates_lost` | features.md: one history line, `/economy` `outer_plates` | Remapped to one `outer_plates` line with x/n | none |
| M18 | Filter panel "Not offered: it differs from a longer window by one game" (`filter-panel.tsx:251-253`) | `Filters.hidden` | contract only (privacy floor dropped, `docs/decisions.md`) | Replaced by the `Filters.unavailable` reasons | none |
| M19 | Report "Fearless: top champion by game" row and the "Fearless game N" tendency (`routes/report.tsx:91-93,99-113,127`) | `SheetOut.fearless_tracker` | contract only | Removed. Tile ids `game:<n>` stay unused (L8b). | none |
| M20 | Report "Bans to make: their staples" row (`routes/report.tsx:83,123`) | `SheetOut.priority_by_role` | contract only | Removed. Tile ids `staple:<role>:<champion>` stay unused (L8b). | none |
| M21 | Draft board coverage "short: ..." suffix (`routes/draft.tsx:496`) | `Coverage.short` | contract only | Removed | none |
| M22 | Draft board lane answers: meetings and games in the role (`routes/draft.tsx:419-423,470`) | `LaneAnswer.met`, `lane_games` | contract only | Removed; the lead in gold reads `LaneCounters.stronger` | none |
| M23 | Head to head empty pools band column (`matchup.tsx:201`) | `EmptyPool.band` | contract only | Removed | none |

T0 adds rows for what the compiler finds beyond these (for example `ComfortLeft.band`, `PlayerLine.off`, `StageSummary.league`, `StreakEnded.baseline`, `EvalRow.scope`).

- **Depends on:** P1.
- **Parallel:** none.
- **Acceptance:**
  - `docs/refactor/proof-tests.md` is the branch's first commit and lists every §9 proof test with an exact title.
  - `grep -c "export interface Record " src/api/generated.ts` gives `0`.
  - `grep -c "export interface TeamRecord" src/api/generated.ts` gives `1`.
  - `grep -rnE "useLanes\b|useLedger|usePreviewRoute|useJungle\b|DraftHabitsOut|below_privacy_floor|game_numbers|macro_sides|league_for_sides|fearless_tracker|priority_by_role|bans_on_us" src --exclude=generated.ts` gives no hits.
  - `grep -rnE "What repeats in their draft|By draft phase|Their specials|pick blind|When does each role get picked|scuttle follow|turret plates|Turret plates per game|Not offered" src` gives no hits.
  - No schema in the v71 contract has a `hidden` property, so `tsc` rejects every rate read of it. `grep -rnE "\.hidden\b|hidden\?:" src --exclude=generated.ts` may hit only `document.hidden` (pixel map), the report editor's own section list (`draft.hidden`, a real feature) and the filter panel's own `hidden` prop if T0 still feeds it. The `hidden?:` field in the editor's `rateBadge` type goes.
  - Every Removed row is in the PR body and `PROGRESS.md` with its source. Contract-only rows are in one block.
  - Every edited frozen test has a PR-body line with its M row.
  - G1 passes. G3 passes.
  - G7: the full suite passes against the v71 API. `z-api-coverage.spec.ts` passes.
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
  - Run `npm ci` after the merge in every worktree. From here until C3, `package.json` is frozen.
- **Depends on:** T0.
- **Parallel:** none. It changes `package.json`.
- **Acceptance:**
  - `npm ci` exits 0.
  - `node -e "const p=require('./package.json');const all={...p.dependencies,...p.devDependencies};process.exit(['ai','@ai-sdk/react','react-markdown','remark-gfm','zod','d3-scale','d3-scale-chromatic','class-variance-authority'].some(k=>k in all)?1:0)"` exits 0.
  - `npm ls cmdk oxfmt` lists both.
  - `diff .oxlintrc.json ../../wt-val-src/frontend/.oxlintrc.json` is empty. The same holds for `.oxfmtrc.json`.
  - G1 passes.
- **Risk:** low. Removed packages have no importer (checked in 02-diff §2).

### S2. One formatting pass

- **Files:**
  - every file under `frontend/src` and `frontend/e2e` that oxfmt formats (not `api/generated.ts`, `routeTree.gen.ts`, `*.md`, `*.css`)
  - `frontend/*.config.ts`
  - `.github/workflows/ci.yml`
  - `prek.toml`
- **What:**
  - Run `npm run format` once. Commit it as `style(frontend): format with oxfmt`, with no other change.
  - Add `npm run format:check` to the `frontend-test` job after lint.
  - Add the prek `oxfmt` hook (`npm --prefix frontend run format:check`).
  - Set `SKIP: no-commit-to-branch,oxfmt` in the checks job, as Val does.
- **Depends on:** S1.
- **Parallel:** none. It touches every file.
- **Acceptance:**
  - `npm run format:check` exits 0.
  - G1 passes.
  - Build both heads. After removing hashes from the file names, the list of `dist/assets` chunks is the same. Each JS chunk that differs differs only in JSX text spacing, and the PR names each such spot.
  - `pages.spec.ts` and `flows.spec.ts` pass.
- **Risk:** low. Formatting is mechanical, and the build comparison catches spacing changes.

### S3. Folder move into Val's layout

- **Files:** the table below, plus every importer, `frontend/components.json` (css path), `frontend/src/main.tsx` and `frontend/vite.config.ts` (if a path changes).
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
| `lib/*.test.ts` | `tests/lib/<area>/<same name>.test.ts`, with `@/` imports |

- **Depends on:** S2.
- **Parallel:** none.
- **Acceptance:**
  - `git diff -M --name-status <S2 head>` shows `R` for every file in the table.
  - `git diff -M -U0 <S2 head> -- frontend/src frontend/tests | grep -E '^[+-][^+-]' | grep -vE "import|from '|components.json"` gives no output.
  - `ls src/components/scout` fails. `ls src/lib/*.ts` lists only `utils.ts`. `find src -name "*.test.*"` gives no output.
  - G1 passes.
  - G7: the full suite gives the E0 count.
- **Risk:** medium. About 50 paths change, but the check proves it is a pure move.

### S4. Styles, shadcn parts and data-free parts

- **Files:**
  - `frontend/src/styles/{index,motion}.css`
  - `frontend/src/components/report/report-editor.css`
  - `frontend/src/lib/utils.ts`
  - `frontend/src/lib/text/format.ts` (add Val's `capitalise`, which S5a's `error-notice.tsx` and L8a's `panel.tsx` import; S4 owns it so the two tasks do not both add it)
  - new `frontend/src/components/ui/{button,card,collapsible,command,sheet,sidebar,skeleton,table,toggle-group,toggle}.tsx`
  - new `frontend/src/components/shared/hint.tsx`
  - new `frontend/src/hooks/{use-stagger,use-media}.ts`
  - new `frontend/src/lib/app/leave.ts`
  - `frontend/src/components/draft/draft-board.tsx`, `frontend/src/components/start/feature-tile.tsx`, `frontend/src/components/legacy/team-picker.tsx` (add `data-border="full"` only)
  - new `frontend/tests/components/shared/hint.test.tsx`, `frontend/tests/hooks/use-stagger.test.tsx`, `frontend/tests/lib/app/leave.test.ts`
- **What:**
  - **`styles/index.css`:** take Val's file, then make exactly these edits:
    1. Delete the `[data-game="val"]` blocks (02-diff §6.3 allows it). The lol blocks stay byte-identical to Val's, which are identical to LoL's.
    1. In Val's `[data-theme="light"]` block, change `--positive: #187a47` to `#1f8a55`. The computed value is LoL's, and `#187a47` never enters the file, so G3 stays clean.
    1. Add `--card-shadow: rgb(var(--shadow-ink) / 100%) 5px 5px 20px -5px` in `[data-theme="light"]` and `--card-shadow: 0 0 #0000` in `:root`. Use it in the card rule: `.bg-card.rounded-lg { border-width: 1px 0 0; box-shadow: var(--card-shadow) }`. Dark keeps no card shadow, because `--shadow-ink` exists only in light themes.
    1. Add `.bg-card.rounded-lg:is(.ring-1, .ring-2) { box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--card-shadow) }`. Reason: the card rule is outside every layer, so it beats Tailwind's `ring-*` utilities and would hide the selected team and the next draft step.
    1. Grain `body::before` `z-index: -5`, so it sits over the pixel map canvas (`-z-10`) and under the content (02-diff §8.1 #6).
    1. Add `.bg-card.rounded-lg[data-border="full"] { border-width: 1px }` after the card rule. Cards with a state border keep LoL's full border (D2).
    1. Add `@media (hover: hover) and (pointer: fine) { .bg-card.rounded-lg.lift:not(.ring-1, .ring-2):hover { box-shadow: var(--shadow-2) } }`. Light `.lift:hover` keeps LoL's shadow; the unlayered card rule would otherwise hide it. Ringed cards keep their ring on hover, as in LoL today.
  - **Data-border:** add `data-border="full"` to the draft game tab (`draft-board.tsx:275`), the feature tile (`feature-tile.tsx:49`) and the picker card (`legacy/team-picker.tsx:52`).
  - **Parts:**
    - `ui/skeleton.tsx`: Val's file with `bg-accent-tint` in place of `bg-track` (§4a).
    - `ui/command.tsx`, `ui/toggle.tsx`: drop Val's `outline-offset-*` classes (§4a).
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
  - new `frontend/src/lib/nav/{nav,page-search}.ts`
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
  - new `frontend/tests/lib/nav/{nav,page-search}.test.ts`, `frontend/tests/lib/query/api.test.ts`, `frontend/tests/components/errors/{error-notice,error-copy}.test.tsx`; edit `frontend/tests/lib/query/query.test.ts` (S5a is its only owner)
- **What:**
  - **Root and index:**
    - Root drops `validateSearch`.
    - `main.tsx` takes Val's router options: `parseSearchWith`, `scrollRestoration` and `NotFound` with LoL's tools. It imports `NotFound`, `RouteError` and `setApiDown` from `components/errors`.
    - `/` redirects in this order: `?team=<x>` to `/teams/<x>/` with its other filters (the before Start URL; `spec.spec.ts` and `part-b.spec.ts` open other teams this way), else the saved team, else `/teams/cloud9-kia/`. S5b changes the last fallback to `/teams`.
  - **`$` splat:**
    - Takes `?team=` into the path. An old link without `team` falls back to the saved team, then to `cloud9-kia` until S5b.
    - Maps `summary` to Start, `brief` to report, `reference` to `/accuracy`, and each flat page name to its team page. The empty path belongs to the index route, not the splat. Unknown names stay a 404.
  - **`teams.$team.tsx`:** renames `opponent` to `vs` on Start, `draft`, `matchup` and `report`, and drops it elsewhere. It loads the team list and throws `notFound` for an unknown team. It does no overview prefetch (LoL has no overview).
  - **`use-teams.ts`:** Val's file, with LoL's `useFilters` where Val calls `useFilterValues` (02-diff §7.4). It imports `lib/teams/team-tag` (moved in S3) and `lib/teams/team-option` (new here).
  - **Page search keys:** each page route gets `validateSearch: pageSearch([...])`, with the keys that page reads today. Readers cover `window`, `vs`, `side` (blue or red), `game` (number 1 to 5), `role` and `gone` (csv).
  - **Errors:**
    - The error `CODES` hold every value of the generated `ErrorCode` enum, worded with LoL's text.
    - `CUTS` and `REASONS` take LoL's entries from `legacy/error-screens.tsx`: `opponent` read from `vs`, `game_number` from `game` ("Game in series"), `side`; Val's `map` and `weapon` cuts go; LoL's `last_window` and `last_with_opponent` reasons stay. `spec.spec.ts` "errors name the filter that emptied the answer and a button removes it" stays green at S5a.
    - `legacy/shell.tsx` takes `ApiDownBanner` and `ErrorNotice` from `components/errors`, so one `setApiDown` drives the banner. `legacy/error-screens.tsx` has no importer left and is deleted.
  - **Compat hook:** `useLegacySearch()` returns the old `Search` shape (`team` from params, `opponent` from `vs`). `useLegacyNavigate()` turns `{ team, opponent, ... }` into a team path and `vs`. Every old reader switches to it. `useTeamOptions`, `useTeamOption` and `useChooseTeam` move from `legacy/shell.tsx` into this file, and the routes `teams.$team.{index,matchup,report}.tsx` import them from here. C3 deletes the file.
  - **Links:** internal links such as `to="/draft"` become `to="/teams/$team/draft"` with params.
  - **Dialog:** `TeamDialogProvider` stays mounted, because the draft, matchup, report and error screens call `ask()`.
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
  - Redirects: each of the 12 URLs in `screens/before/pages.json`, plus `/summary?team=cloud9-kia`, `/brief?team=cloud9-kia&opponent=lyon` and `/reference?team=cloud9-kia`, ends on the URL in §8c. A scratch script prints the before and final URL pairs into the PR.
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
  - `frontend/src/routes/{__root,index}.tsx`
  - `frontend/src/main.tsx`
  - `frontend/src/lib/nav/nav.ts`
  - `frontend/src/styles/motion.css`
  - `frontend/src/components/legacy/team-picker.tsx` (dialog context and my-team from their new homes)
  - delete `frontend/src/components/legacy/shell.tsx`
  - `frontend/src/routeTree.gen.ts`
  - `docs/refactor/screens/{capture,tokens}.mjs` (drop the `team-dialog-seen` init)
  - new `frontend/tests/lib/teams/my-team.test.ts`, `frontend/tests/components/teams/need-opponent.test.tsx`, `frontend/tests/components/app/intro.test.tsx`, `frontend/tests/components/filters/{filter-panel,window-fields}.test.tsx`; edit `frontend/tests/lib/nav/window.test.ts` (S5b is its only owner)
- **What:**
  - **Shell:**
    - Val's shell: 252 px sidebar, phone drawer, footer with About, Privacy and Terms, and the zustand theme store on the `theme` key.
    - App name Draftbook with the LoL logos.
    - NAV: Draft board (featured). Scout: Start, Players, Jungle, Objectives, Vision and fights, Economy. Prepare: Head to head, Match report. Other: Accuracy, About.
    - The featured Draft board item keeps LoL's border and active colors (§4a).
    - `PageScrollbar` is hidden in print (`no-print` or the `aside` rule).
    - `index.html` stays as it is: its bootstrap script reads the same `theme` key the zustand store writes.
  - **Team card and dialog:**
    - TeamCard (sidebar and drawer) opens LoL's team dialog, now `teams/team-dialog.tsx` built on `ui/sheet` and `ui/button`.
    - `TeamDialogProvider` and `useTeamDialog` live in `teams/team-dialog.tsx`. `legacy/team-picker.tsx` re-exports them from there, so legacy callers (Draft board Us and Them, Head to head, Match report) use the same mounted context. `rememberMyTeam` and `useMyTeam` in `legacy/team-picker.tsx` delegate to `lib/teams/my-team.ts`.
    - Team cards in the dialog and on `/teams` keep LoL's states: `.lift` hover, current team `border-brand ring-1 ring-brand`, `data-border="full"` (§4a).
    - The first-visit auto-open and `team-dialog-seen` go (02-diff §8.1 #3).
    - `/` falls back to `/teams`.
  - **Filter parts:** Val's `filter-panel`, `select` and `window-fields`, with LoL's chip colors and no `outline-offset-*` (§4a). Pages still use `legacy/lol-filters` until S6b and the lanes.
  - **Team marks:**
    - `TeamBadge` and `TeamTag` read `colour`, `ink` and `tag` from `TeamEntry`, with no `team-info.json`.
    - Badges only, no logo `<img>`.
    - `team-list` groups by `TeamEntry.region`.
  - **Remembered teams:**
    - `OpponentField` writes `vs`.
    - `my-team` keeps the `none` sentinel. It also runs the `draftbook-own-team` migration once at import.
  - **Flags:** `PlayerFlag` and `Flag` keep the rule that Russia and Belarus are never shown.
  - **Notices:** `notices.ts` holds LoL's Riot notice, Data Dragon credit, GRID licence line, author credit, Liquipedia credit and data cut. `/terms` shows them and `/privacy` gets Val's text with LoL names. Decision recorded in the PR and in C4: the Riot notice is "shown in the app" (root `AGENTS.md`) through the Terms link in every page's footer and on the report sheet.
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
  - `git diff <S5a head> -- frontend/index.html frontend/package.json frontend/package-lock.json` is empty.
  - G1 to G5 pass on `/teams`, `/teams/cloud9-kia/`, `/terms` and `/privacy`.
  - G9 passes for the filter chip, team card, `TeamTag` and nav pairs. G10 passes (nav, ring and focus probes as the main ones).
  - At 375 px the drawer opens and contains the TeamCard.
  - With empty storage, `/` lands on `/teams`. After opening `/teams/lyon/`, `localStorage.team` is `lyon` and `/` lands on `/teams/lyon/`.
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
  - new `frontend/src/hooks/use-top.tsx`
  - `frontend/src/lib/stats/rate.ts`
  - edit `frontend/tests/lib/stats/rate.test.ts` (S6a is its only owner)
  - new `frontend/tests/components/shared/{bars,layout,viz}.test.tsx`; Val's tests for these parts where they exist
- **What:**
  - Val's `Line`, `Verdict`, `KpiStrip`, `Grid2`, `Block`, `Note`, `Seg`, `Section`, `EmptyState`, `RateText`, `BarItem`, `BarList`, `PairItem`, `PairBars`, `Kpi`, `HeatCell` and `HeatCellLegend`, with every `hidden` branch removed.
  - State colors per §4a: `Seg` selected `bg-primary text-primary-foreground` with `aria-pressed`; `BarList` `tone` prop and `--chart-3` hatch at full opacity; `PairBars` `--chart-1` and `--chart-3`; heat hatch on `--track`; no `outline-offset-*`.
  - LoL-only parts join those files: `RateBar` in `shared/rate.tsx`; `Limited` and `TableWrap` in `shared/viz.tsx`.
  - `hooks/use-top.tsx`: Val's "Show all N" toggle (18 lines, no data). L3 and L7 may use it.
  - `shared/icons.tsx`: `SideDot` only, on LoL sides (`blue` gives `bg-side-1`, `red` gives `bg-side-2`). L2 and L8b may use it.
  - Not ported: `shared/counter-lines.tsx` (it words Val's `/flags` rows, out of scope) and `hooks/use-pin.ts` (no LoL user; L5 keeps its own pin state).
  - `lib/stats/rate.ts` takes Val's helpers and keeps LoL's `percent`, `solid` and `confident` with their current meaning. Legacy callers compile unchanged.
  - Lanes use this map:

| LoL part (legacy) | Val part |
| -- | -- |
| `Panel`, `Card` | `Block` |
| `VerdictBand` | `Verdict` |
| `Segmented` | `Seg` (LoL's selected colors) |
| `BarRows` | `BarList` (with `tone`) |
| `CompareBars` | `PairBars` (`--chart-1`, `--chart-3`) |
| `HeatLegend` | `HeatCellLegend` |
| `KpiStrip`, `Kpi`, `KpiStat` | `KpiStrip`, `Kpi` |
| `Limited`, `TableWrap`, `RateBar` | kept, moved into the shared files |

- **Depends on:** S4.
- **Parallel:** with S5a and S5b.
- **Acceptance:**
  - `grep -rnE "\.hidden\b" src/components/shared/{layout,section,rate,bars,viz}.tsx src/lib/stats/rate.ts` gives no hits. Val's `rate.hidden` branches (`shared/rate.tsx:18`, `shared/viz.tsx:92`) are gone. `aria-hidden` and the `hidden` class stay.
  - `grep -rn "outline-offset\|bg-chart-2\|var(--input) 0 3px" src/components/shared` gives no hits.
  - Unit tests:
    - `confident`: (10 games, 30%) is true; (9, 50%) is false; (10, 29%) is false.
    - `BarList` with `tone="chart-3"` paints `var(--chart-3)`; a thin rate paints the `--chart-3` hatch with no opacity below 1.
    - `Seg` marks the chosen option `aria-pressed="true"` with `bg-primary`.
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
  - **PageHead with LoL props:**
    - `HeadArt` shows the Rift map image (`MAP_IMAGE`) with Val's mask and LoL's image treatment: `opacity-60 saturate-50`, light `opacity-40` (§4a).
    - A page may pass one splash instead, only when nothing else on screen is a splash.
    - `TeamKpis` read `HabitsOut.record` (`TeamRecord`) and show each figure as `x/n games`.
    - The team line is `{ name, league }`, with the league from the last of `TeamEntry.events`.
    - The fallback-window note (feature #11) reads `scope.window` against the requested window: "Using X: Y has too few games for this team or the opponent."
    - `Status` is Val's 520 px skeleton, on `bg-accent-tint`.
  - **`page-filters` with LoL fields:**
    - `window` (seasons, events, patches, last N) through `window-fields` (S5b). Windows in `Filters.unavailable` show greyed with the contract's reason as text.
    - `side` (blue, red) and `game` (1 to 5 from `slices`, greyed with the reason as text). Side and game exclude each other.
    - `vs` through `OpponentField`, and `role`.
    - The quick bar, and click to filter (`FilterBy`).
    - The "Filters N" button.
  - **`hooks/use-teams.ts`** adds `usePageSearch`, `useRouteTeam` and `useScouting` on LoL filters.
  - **Pilot:** `/teams`, `/terms` and `/privacy` move to the new PageHead.
- **Depends on:** S5b, S6a.
- **Parallel:** with E1 and L8a.
- **Acceptance:**
  - `grep -rnE "useMaps|weapons|agent-icon|usePageMap|useOperator|useOverview" src/components/{page-head,filters} src/hooks` gives no hits.
  - Unit tests:
    - side and game exclude each other
    - a greyed game place shows its reason
    - a window in `Filters.unavailable` renders greyed with the contract's reason
    - `last-N` window chips still show
    - the fallback note text for a requested `w1` answered with `w2`
    - TeamKpis render `x/n`
  - G9 passes for the PageHead pair.
  - G1 to G5 and G10 pass on the pilot pages.
- **Risk:** high. Every lane builds on it, and a wrong prop shape costs rework in nine lanes.

### E1. e2e harness on the new URLs

- **Files:**
  - `frontend/e2e/{app,helpers}.ts`
  - `frontend/e2e/{flows,fixes,start,start-overview,spec,draft}.spec.ts` (only the tests in red lists A and B, §8a and §8b)
  - new `frontend/e2e/{reveal,errors}.spec.ts`
  - `docs/refactor/proof-tests.md` (renamed titles only)
- **What:**
  - **`app.ts`:**
    - `routes` become `/teams/cloud9-kia/<page>`. Accuracy and About stay `/accuracy` and `/about`.
    - `redirects` hold the old flat URLs and their targets.
    - `anyPage` becomes `/teams/cloud9-kia/players`.
  - **`helpers.ts`:** `openFilters` accepts both labels with `/^Filters( \(|\s?\d)/`. C2 removes the old form.
  - **Rewrite each test in red lists A and B** to the new URL model and keep its intent. Two tests are replaced one for one:
    - The first-visit dialog test becomes "with no team and none saved, / opens the team list".
    - The footer test becomes "the footer links About, Privacy and Terms" plus "/terms carries the Riot notice, the licence line, the credit and the data cut".
  - Each rewritten frozen test gets a PR-body line with its reason and plan row (D4).
  - **`reveal.spec.ts`:** `test.use({ reducedMotion: 'no-preference' })`. On every page of `APP.routes` at 1440 px, and on Start and Players at 375 px:
    - on Start and Players only (pages long enough to have one), a card below the fold starts with computed `opacity` below 1;
    - on every page, after scrolling to the bottom in steps and waiting 1.5 s, every `.bg-card.rounded-lg` and `.reveal` has `opacity` 1, and none is left at 0.
  - **`errors.spec.ts`:**
    - unknown team: `/teams/zzz/` shows "Team not found" with a way to the team list;
    - team list down: `/teams` with `**/api/teams` answered 500 shows the team-list-down screen with a retry; after `unroute`, retry shows the list;
    - layout error: `/teams/cloud9-kia/` with `**/api/teams` answered 500 shows `TeamLayoutError`'s team-list-down screen, not a blank page;
    - page error: `/teams/cloud9-kia/players` with its `/api/teams/cloud9-kia/players*` call aborted shows the error notice and the API banner with a retry; after `unroute`, retry shows the page.
- **Depends on:** S5b.
- **Parallel:** with S6a (if still open), S6b and L8a.
- **Acceptance:**
  - G7: the full suite passes on the S5b head with no allowed reds.
  - `npx playwright test --list` count equals E0 plus the new tests in `reveal.spec.ts` and `errors.spec.ts`. Retired tests are replaced one for one, and the PR lists the pairs and the new tests.
- **Risk:** medium. Wrong rewrites could hide a real regression, so the PR lists old and new assertions side by side.

### Fan-out lanes

All lanes share this acceptance (call it LA) on top of their own:

- **Page kit:**
  - The page uses PageHead, `page-filters`, `Block`, `Verdict`, `KpiStrip` and the S6a parts.
  - Cards are `Block` (`.bg-card.rounded-lg`) or carry `.reveal`, so they reveal. `reveal.spec.ts` passes for the page.
  - `grep -n "components/legacy\|use-legacy-search" <lane files>` gives no hits.
- **Colors:**
  - Every ported part follows §4a. Cards with a state border carry `data-border="full"`.
  - `grep -n "outline-offset" <lane files>` hits only LoL's own sites (`map-explorer.tsx` point).
  - G9 passes for the pairs the lane uses. G10 passes on the lane's page.
- **Numbers and size:**
  - Every number shows `x/n games`. `pages.spec.ts` "puts a sample beside every percentage" passes for the page.
  - No lane file is over 400 lines. `npm run lint` shows no `max-lines` warning in lane files.
- **Checks:**
  - G1, G2 (on the lane's page), G3, G5 and G8 pass.
  - G7: the lane's named specs pass, and before the PR the full suite passes.
- **Lane rules:**
  - Files outside the lane's list are read-only, apart from deleting a `legacy/` file whose last importer the lane removed (§11) and adding the lane's probe locators to `screens/states.json`.
  - A shared part's owner keeps its exported names and props stable. A needed change goes in its own small PR, merged first.
  - A lane edits only tests that open its page. An edit to a frozen proof test needs a PR-body line (§11).
  - No lane changes `package.json`.

| ID | Lane | Files (`frontend/src/` unless noted) | Features (§9) | Named specs | Depends on | Risk |
| -- | -- | -- | -- | -- | -- | -- |
| L1 | Start | `routes/teams.$team.index.tsx`, `components/start/*` | 7, 11, 12, 13 | `spec.spec.ts` judge questions 1 and 2, side, window and evidence tests; `part-b.spec.ts` Start tests; `start.spec.ts`; `start-overview.spec.ts`; `fixes.spec.ts` "Start links carry its all-games window" | S6b, E1 | medium: densest page, reads map parts it does not own |
| L2 | Draft board | `routes/teams.$team.draft.tsx`, `components/draft/*` (new split files included), `components/shared/{champion-icon,lane-leaders,why-text}.tsx` | 1, 10, 16 (Us and Them fields), 19 | `draft.spec.ts`; `spec.spec.ts` "Draft board:" tests and "counter-strategy"; `part-b.spec.ts` "light theme: a banned champion"; new: one splash at most on the Draft board | S6b, E1 | high: 533-line route, 20-step Fearless series, mutations |
| L3 | Players | `routes/teams.$team.players.tsx`, `components/players/*`, `lib/game/{flags.ts,player-countries.json}`, new `hooks/use-player-places.ts`, `components/shared/player-flag.tsx` (internals only, props stable), `tests/lib/game/flags.test.ts`, `e2e/app.ts` (remove the `GET /api/players` allowlist line) | flags from `/api/players`, Russia and Belarus hidden | `spec.spec.ts` "champion pools", "filters: a game place"; new: no `ru` or `by` flag on Players; unit: the API-fed lookup trims and lowercases the handle | S6b, E1 | medium: switches the flag source (Players is the only page with flags) |
| L4 | Objectives and Jungle | `routes/teams.$team.{objectives,jungle}.tsx`, `components/objectives/*` | 2, 3 | `spec.spec.ts` "macro context" Jungle and Objectives tests; `part-b.spec.ts` Objectives and Jungle tests | S6b, E1 | medium: hand-built SVG timeline must keep its token classes |
| L5 | Vision and fights | `routes/teams.$team.maps.tsx`, `components/map/{map-explorer,heat-layer,map-zoom}.tsx` | 4 | `flows.spec.ts` map tests; `spec.spec.ts` Vision tests; `part-b.spec.ts` Vision tests; new: the Control wards view says ward spots are estimated | S6b, E1 | high: Val's map files share names and must never land here |
| L6 | Economy | `routes/teams.$team.economy.tsx`, `components/economy/*` | 5 | `part-b.spec.ts` "surfaced fields"; `pages.spec.ts` economy | S6b, E1 | medium: recharts colors must stay on tokens |
| L7 | Head to head | `routes/teams.$team.matchup.tsx`, `components/matchup/*` (with `champion-lists.tsx`) | 8 | `spec.spec.ts` "Head to head"; `part-b.spec.ts` "Head to head without an opponent"; `start.spec.ts` "Head to head without your team"; new: a `gone` chip survives a reload and can be removed | S6b, E1 | medium: `gone` reader and forecast route |
| L8a | Report store and editor | `components/report/{report-editor.tsx,board.tsx,panel.tsx,own-blocks.tsx,dnd.ts,page-overflow.ts,use-templates.ts}`, `lib/report/report-store.ts`, edit `tests/lib/report/report-store.test.ts` (L8a is its only owner) | 9 (editor, tray, board), 22, storage keys | `report.spec.ts`; `flows.spec.ts` "report editor"; new seed test (details) | S5b, S6a | high: user data in localStorage, 1132-line editor |
| L8b | Report sheet and page | `components/report/{report,sheet}.tsx`, `routes/teams.$team.report.tsx` | 9 (sheet), 18 (sheet notices), report draft key | `report-print.spec.ts`; `part-b.spec.ts` Match report tests; `fixes.spec.ts` "report sheet"; `start.spec.ts` Match report tests; L8a's seed test; new layout-id test (details) | L8a, S6b, E1 | high: print, A4 measure and saved layouts |
| L9 | Accuracy and About | `routes/{accuracy,about}.tsx`, `components/{accuracy,about}/*` | 6 | `pages.spec.ts` accuracy and about; new: the "How often the real action was in our five" heading and the chart show with `x/n` | S6b, E1 | low: two light pages, recharts kept |

- **L1 details:**
  - T0 already removed M1 to M9 and remapped M5. L1 rebuilds what is left.
  - The Start map image keeps LoL's treatment (`opacity-60 saturate-50`, light `opacity-40`).
  - The feature tiles keep `data-border="full"`; the lead tile keeps `border-brand/50`.
- **L2 details:**
  - Split `draft.tsx` into `components/draft/*` files under 400 lines.
  - Keep the Fearless pool tabs, 20-step board, picker with greyed reasons, lane answers from `useLaneCounters`, winner buttons, and the Series, Plan and Ledger views from POST `useFearless`.
  - The Us and Them fields keep calling the team dialog.
  - Winner buttons and lane leaders use `Seg` with LoL's selected colors. Undo keeps `disabled:opacity-40`. Game tabs keep `data-border="full"`.
- **L5 details:**
  - Restyle only. `RIFT_AREAS`, contours, difference ramps and the busiest cells table stay.
  - Chips in `map-zoom.tsx` and the maps route keep LoL's chip colors (§4a).
  - Check: `grep -rnE "minimap|agent|spike" src/components/map` gives no hits.
  - L1 uses `MapExplorer` and `HeatLayer` read-only, so their props stay as they are.
- **L8a details:**
  - Rebuild on Val's 9-file editor shape with LoL's champion pool, "List of champions" block and "Draft plan" board (rows Our bans, Our picks).
  - Per feature, keep whichever editor is the superset. Val's adds template undo, `withoutBadges`, view transitions and `.ed-undo`. Keep LoL's templates, the A4 constants, print, "Reset all" with `confirm()` and localStorage drafts.
  - `report-editor.tsx` keeps its current exports and props, so the moved report route and `components/report/report.tsx` compile unchanged until L8b. L8a passes G1 without editing L8b's files.
  - `draftKey` keeps writing `none` for a missing opponent, as LoL does. Val writes an empty string, which would orphan saved drafts.
  - Seed test (`e2e/report.spec.ts`, kept by L8b and V1): seed, in the before format, `report-draft:lol:cloud9-kia:lyon:default`, `report-draft:lol:cloud9-kia:none:default`, one `report-draft:lol:cloud9-kia:lyon:<window>` with a real window id taken from `/api/teams/cloud9-kia/filters`, and `report-templates:lol`. Each draft and the template open at `/teams/cloud9-kia/report?vs=lyon`, `/teams/cloud9-kia/report` and `/teams/cloud9-kia/report?vs=lyon&window=<window>`.
  - Unit test on `draftKey`: a missing opponent gives `none`; a missing window gives `default`.
- **L8b details:**
  - The route passes the raw URL `window` (not a resolved one from `page-scope`) and `vs ?? 'none'` to the editor, which builds `draftKey`. A `vs` filled in by `NeedOpponent` counts only once it is in the URL.
  - Every tile id and `Ed` key of `routes/report.tsx` and `components/report/report.tsx` at `c4bc668` stays byte for byte (`title`, `none`, `ban:<champion>`, `pick:<champion>`, `aimed:<champion>`, `game:<n>`, `staple:<role>:<champion>` and the rest). Ids of rows T0 removed (M19, M20) stay reserved and unused.
  - Layout test: seed a draft with `hidden`, `order`, `text` and `off` entries that use the before ids. Open the report: the hidden tile is absent, the edited title shows, the tile order holds, and the off section stays off.
  - L8a's seed test passes through the final route.
  - `DARK_PAGE` keeps only the `lol` key (C-13).
  - Side marks may use `SideDot` from `shared/icons.tsx`.
- **L9 details:**
  - The Accuracy toggle uses `Seg` with LoL's selected colors. Bars at `accuracy.tsx:166,181` use `BarList` `tone="chart-3"`.
  - About drops Val's `outline-offset-*`.

### C1. Unit tests in Val's layout

- **Files:** `frontend/tests/**`
- **What:**
  - Port each Val test whose subject now exists in LoL.
  - Write tests for the LoL-only libraries not yet covered:
    - `lib/nav/page-search.ts` LoL keys and the `opponent` to `vs` rename
    - the `$` splat map
    - `lib/game/flags.ts`
    - `lib/teams/my-team.ts` migration
    - `lib/report/report-store.ts` keys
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
  - From `fix-review.spec.ts`, port the generic tests: "an empty ?window= does not crash a page", "<path> has the filter bar", "match report with no opponent asks /sheet with no opponent, even with a remembered team", "head to head: going back to no team renders nothing stale". The rest is Val data.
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

- **Files:** `frontend/AGENTS.md`, `docs/refactor/PROGRESS.md`
- **What:**
  - `frontend/AGENTS.md`:
    - the new folder layout (replace the "Structure" lines about `src/components/ui/` and a flat `lib/`)
    - the commands, including `format` and `format:check`
    - the oxlint layering and size rules
    - the URL model (`/teams/$team/<page>`, `vs`)
    - the storage keys
    - the Design bullets that Val's look overrides: the Horizon strip and HeadArt (§10 #9) against "no decorative strips", nested cards against "one box level"
    - the team list: badges from `TeamEntry`, no logo URL
    - the Riot notice: on `/terms`, linked from every footer, and on the report sheet
  - Replace "Team logos come from the API's `logo` URLs" with badge-only (02-diff §8.1 #7).
  - `PROGRESS.md`: one row per merged task.
- **Depends on:** C3.
- **Parallel:** with V1 preparation.
- **Acceptance:**
  - `grep -n "logo\` URLs" frontend/AGENTS.md\` gives no hits.
  - `grep -n "decorative strips\|one box level" frontend/AGENTS.md` shows the rewritten lines only.
  - Every path named in `frontend/AGENTS.md` exists (a scratch script checks).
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
- **Risk:** low.

## 6. Dependency graph

| Task | Depends on | Can run with |
| -- | -- | -- |
| P1 | none | none (before API on port 8100) |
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
| L1, L2, L3, L4, L5, L6, L7, L9 | S6b, E1 | each other, L8a, L8b; at most 4 lane slots |
| L8b | L8a, S6b, E1 | other lanes |
| C1 | all lanes | C2 |
| C2 | all lanes | C1 |
| C3 | C1, C2 | none |
| C4 | C3 | none |
| V1 | C4 | none |

Lane order when a slot frees: L2, L8b (once L8a has merged), L1, L5, then L7, L3, L4, L6, and L9 last. The large lanes and the L8a to L8b chain go first, so the last round holds a small lane.

## 7. Waves and critical path

| Wave | Tasks | Agents | Vite | API | e2e or Junie | Total |
| -- | -- | -- | -- | -- | -- | -- |
| 0 | P1 | 1 | 1 (before) | 1 (before, v25) | 1 | 4 |
| 1 | T0 | 1 | 1 | 1 | 1 | 4 |
| 2 to 5 | S1, S2, S3, S4, one at a time | 1 | 1 | 1 | 1 | 4 |
| 6 | S5a, S6a | 2 | 2 | 1 | 1 | 6 |
| 7 | S5b, S6a if still open | 2 | 2 | 1 | 1 | 6 |
| 8 | S6b, E1, L8a | 3 | 3 | 1 | 1 | 8 |
| 9 to 11 | 4 lane slots (L8a holds one while open) | 4 | 4 | 1 | 1 | 10 |
| 12 | C1, C2 | 2 | 1 | 1 | 1 | 5 |
| 13 to 15 | C3, C4, V1, one at a time | 1 | 1 | 1 | 1 | 4 |

Watchers (CI or PR watch) count against the cap. Before starting one in wave 9 to 11, stop an idle Vite.

Critical path: P1 → T0 → S1 → S2 → S3 → S4 → S5a → S5b → S6b (E1 beside it; the later of the two) → fan-out (9 lanes in 4 slots, about 3 rounds, L2 first) → C2 → C3 → C4 → V1.

L8a leaves the path: it starts after S5b and S6a and runs beside S6b and E1. S6a runs beside S5a and S5b.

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
| `flows` | the footer carries Riot notice, the licence line and the data cut | The footer is links only; the notices move to `/terms` |
| `start` | the sidebar team card opens the same dialog | New TeamCard |
| `start` | the dialog opens by itself once after the intro, not after a reload | Auto-open retired (02-diff §8.1 #3) |
| `start` | the dialog has no serious accessibility issue (may) | Depends on how the test opens the dialog |
| `fixes` | a new team shows loading, never the last team's numbers under the new name (may) | "Change team" path changes |
| `fixes` | the team search box takes focus when the team window opens (may) | Same |
| `draft` | the older own-team key moves to my-team once, and the board follows a team change (may) | Team change now moves the path |
| `flows` | intro plays on a fresh session, not after a reload (may) | Val's intro |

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
| accuracy | `/accuracy?team=cloud9-kia` | `/accuracy` |
| about | `/about?team=cloud9-kia` | `/about` |
| notfound | `/no-such-page?team=cloud9-kia` | `/no-such-page` (404 page) |
| (old) summary | `/summary?team=cloud9-kia` | `/teams/cloud9-kia/` |
| (old) brief | `/brief?team=cloud9-kia&opponent=lyon` | `/teams/cloud9-kia/report?vs=lyon` |
| (old) reference | `/reference?team=cloud9-kia` | `/accuracy` |

## 9. LoL-only features checklist

From 02-diff §3. Each row names the task that carries the feature and the proof that it survived. T0 freezes these proof tests in `docs/refactor/proof-tests.md` (D4); a later edit to one needs a PR-body line naming the reason and the plan row.

| # | Feature | Carried by | Proof |
| -- | -- | -- | -- |
| 1 | Draft board: fields, Best of 1/3/5, Fearless tabs, 20 steps, picker, recommendations, lane answers (`LaneCounters`), winners, Series, Plan and Ledger, 9 error sentences | T0, L2 | `draft.spec.ts` (4 tests); `spec.spec.ts` "Draft board:" (6 tests) and "counter-strategy"; `wc -l components/draft/*` ≤ 400 each |
| 2 | Jungle page: start side against the league (the scuttle follow-up went with main, M16) | T0 (`ObjectivesOut.jungle`), L4 | `spec.spec.ts` "macro context: Jungle shows the start side with x/n" (renamed by T0, M16); `part-b.spec.ts` "Jungle names the season it reads" |
| 3 | Objectives page | T0, L4 | `spec.spec.ts` "macro context: Objectives" (2 tests); `part-b.spec.ts` "click to filter on Objectives" |
| 4 | Vision and fights: kinds, views, phases, zoom, areas, cells table, estimated ward spots | T0, L5 | `flows.spec.ts` map tests (2); `spec.spec.ts` Vision tests (2); `part-b.spec.ts` Vision tests (3); new L5 test: the Control wards view says spots are estimated; `grep -n RIFT_AREAS src/components/map` gives a hit |
| 5 | Economy with recharts; outer plates as one line (M17) | T0, L6 | `part-b.spec.ts` "surfaced fields"; `grep recharts package.json` gives a hit |
| 6 | Accuracy content | T0, L9 | New L9 test for the heading and the chart with `x/n`; `pages.spec.ts` accuracy |
| 7 | Start "more on their draft": champion lean and ban cards, champion pool, how they open, Fearless shift, bans aimed at them (M5). Ban phase 1 and the first pick stay as "Banned first" and "Picked first" (M1, M2). The slot card, the phase section, specials, blind picks, pick order and the early-ban tooltip went with main. | T0, L1 | `spec.spec.ts` judge question 1 (3 tests, one renamed by T0 for M1 and M5); `part-b.spec.ts` "Start:" tests (2) |
| 8 | Head to head `gone` chips; bans, first picks and banned-against remapped (M10 to M12) | T0, L7 | `spec.spec.ts` "Head to head"; new L7 test for `gone` |
| 9 | Report champion tray, list block, Draft plan board, lineup, inverted `rp-opimg`, saved layouts | L8a, L8b | `report.spec.ts` (all, with the board config "Draft plan", "Our bans", "Our picks"); `report-print.spec.ts`; L8b layout-id test |
| 10 | Champion art from Data Dragon, CDN `16.24.1`, one splash per screen | S3 (move), L2 | `grep -n "16.24.1" src/components/shared/champion-icon.tsx`; new L2 test: at most one splash or HeadArt splash on the Draft board |
| 11 | Fallback-window note | T0 (`scope.window`), S6b | S6b unit test; L1 test that rewrites `scope.window` in the API answer with `page.route` and expects the note |
| 12 | Game filter and click to filter | S6b, L1 | `spec.spec.ts` "judge question 2: the game-in-series filter", "filters: a game place with no games is greyed"; `part-b.spec.ts` "click to filter" (2) |
| 13 | `confident()` gate on the "What we're sure of" cards (first pick and first ban; M3 folded the first-phase list into the first-pick card; M4 went with main) | S6a | Unit test (S6a); `part-b.spec.ts` "every 'What we're sure of' card carries 30% or more of 10 or more games" |
| 14 | Pixel map with snow | S5b keeps (`SNOW` in `pixel-map.tsx`); S4 stacks the grain | `grep -n "SNOW = true" src/components/app/pixel-map.tsx`; G4 z-index check |
| 15 | Default team on first visit | Changed by 02-diff §8.1 #3: saved team, else `/teams` | Ported `n-nav.spec.ts` "with no team and none saved, / opens the team list" and "with a saved team, / and an old page link open that team" (C2) |
| 16 | Team dialog for switching | S5b (`teams/team-dialog.tsx`), L2 (Us and Them fields) | `start.spec.ts` "the sidebar team card opens the same dialog" (rewritten in E1); `fixes.spec.ts` "the team search box takes focus"; S5b scratch check of the Us field |
| 17 | First-visit dialog | Retired by 02-diff §8.1 #3, replaced by `/teams` | E1 replacement test; `grep -rn team-dialog-seen src` gives no hits |
| 18 | Legal notices and data cut | S5b (`/terms`, `notices.ts`), L8b (sheet) | E1 "/terms carries the Riot notice, the licence line, the credit and the data cut"; `report.spec.ts` "sheet prints with its colours and the notices" |
| 19 | `draftbook-own-team` migration | S5b (`lib/teams/my-team.ts`) | Unit test; `draft.spec.ts` "the older own-team key moves to my-team once" |
| 20 | TeamCard on phones | S5b (drawer) | `start.spec.ts` team card test at 375 px, rewritten in E1 to open the drawer |
| 21 | Redirects `/brief`, `/reference`, `/summary` | S5a (`$` splat) | `start-overview.spec.ts` redirect tests (rewritten in E1) |
| 22 | "Reset all" with `confirm()`, `report-templates:lol` | L8a | `report.spec.ts` "checklist: ... gone after reset"; L8a seed test |
|  | Player flags on Players (the only page with flags) from `/api/players`, Russia and Belarus hidden | L3 | Unit test on `flags.ts` (hidden list; handle trimmed and lowercased); new L3 test: no `ru` or `by` flag on Players |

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
1. Card drop shadow in light only: `rgb(var(--shadow-ink) / 100%) 5px 5px 20px -5px`. No card shadow in dark. Light `--shadow-1` is none. A hovered light `.lift` card shows LoL's `--shadow-2` instead, as today.
1. Cards have a top border only (`1px 0 0`), except cards with a state border (draft game tabs including the dashed ones, the feature tiles with the lead tile's `--brand` edge, team cards in the dialog and on `/teams`, ringed and selected cards). Those keep LoL's full border.
1. Radii: chips 999 px (pill chips), small and medium 8 px, large 12 px.
1. Mono headings and labels with -0.04em tracking. The report paper keeps Inter.
1. Body text 14 px with 1.45 line height.
1. Page heading 35 px on phones and 56 px on desktop, with the animated heading words, the Horizon line, HeadArt with its mask, the `{ name, league }` team line and TeamKpis. Horizon and the mask are approved under 02-diff §8.1 #8 and #12, against the "no decorative strips" line in `frontend/AGENTS.md`. The map image inside HeadArt keeps LoL's `opacity-60 saturate-50` (light `opacity-40`).
1. Sidebar 252 px with `nav-on`; the active item takes the `--accent-tint` fill. The glide marker is gone. The featured Draft board item keeps LoL's border and active colors.
1. A phone drawer replaces the tab row. The TeamCard sits in the drawer.
1. The footer holds links only (About, Privacy, Terms). The notices are on `/terms` and on the report sheet. The Terms link in every footer is how the Riot notice is shown in the app.
1. Skeletons pulse on LoL's `bg-accent-tint`, with `late-in`. The page skeleton is 520 px tall.
1. Thin scrollbars and the PageScrollbar.
1. Cards reveal on scroll. This is the user's exception to `rules.md` §5.
1. Val's motion classes. The `motion` library and `MotionConfig` are removed, against the library advice in `rules.md` §5. Reduced motion is handled in CSS.
1. Print adds top margin boxes.
1. Table cell padding from Val's `Table`.
1. Filters: a "Filters N" button, a quick bar and a searchable select (cmdk).
1. A first visit with no saved team lands on `/teams`. No dialog opens by itself.
1. Val's error screens: the API banner and "Team not found".
1. `.lift` tiles keep LoL's hover colors and light shadow (`--line-strong`, `--lift-bg`, `--shadow-2`). Val's transition list (it adds `translate`) comes over.
1. Val's intro.

Not changes, for reviewers: focus rings stay LoL's (2 px `outline-ring`, no offset); selected segments stay filled `bg-primary`; chip borders, bar fills, pair bars and heat hatches keep LoL's tokens (§4a).

## 11. Working rules for lanes

- **Worktree:**
  - `git worktree add ../wt-<task> -b refactor/<task> origin/refactor/lol-frontend`, after a `git fetch`.
  - Link dependencies: `New-Item -ItemType Junction -Path ..\wt-<task>\frontend\node_modules -Target ..\wt-lol-frontend\frontend\node_modules`. Do this only when `package.json` equals the head's. Otherwise run `npm ci` in the worktree.
  - The junction shares the Vite cache and the `tsbuildinfo` file. If `tsc` reports a stale error, run `npx tsc -b --force`.
  - `package.json` is frozen from the S1 merge until C3. C2 adds one script and no dependency.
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

- **The shim:** a stub for the Unix-only `resource` module. Only a log line uses it.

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
| 2 | Saved report drafts or templates stop loading (`none` against an empty string in `draftKey`, a resolved window, a filled-in `vs`). | L8a seed test with old-format keys, with and without an opponent and with a real window id. L8b passes the raw `window` and `vs ?? 'none'` and reruns the seed test through the final route. A unit test on `draftKey`. V1 reruns both. |
| 3 | Old links and bookmarks break (`?team=`, `opponent`, `/brief`). | One `$` splat with a tested map (§8c). The S5a acceptance prints every before and after pair. C1 unit-tests the map. C2 ports `n-nav` and `n-vs`. |
| 4 | Lanes collide on shared files or the route tree. | `components/legacy/` keeps old and new parts apart. Each lane has a file list. Shared part owners keep props stable. The route tree is committed by three tasks only. Junie rows and probe lines: keep both. Each moved test file has one owner. |
| 5 | Color drift: a Val literal or a palette class slips in. | G2 and G3 run on every PR that touches styles or components. Allowed new values are pinned to exact values in the script. |
| 6 | Val's VALORANT map files overwrite LoL's map explorer, heat layer or zoom. | S3 puts LoL's files under `components/map/` first. L5 owns them. A grep for `minimap`, `agent` and `spike` in `components/map` must give no hits. Nobody copies Val's `map/` folder. |
| 7 | The machine runs out of slots or memory (agents, Vite, e2e, Junie). | §7 counts every wave. 4 lane slots. Vite only while checking. One e2e suite at a time; e2e and Junie share one slot. Stop idle servers. |
| 8 | S2 and S3 make rebase pain for any open branch. | Nothing else is in flight during S1 to S4. They are serial and merge in a row. |
| 9 | State colors drift under LoL token names (selected segment, chip borders, bar tones, heat hatch, skeleton, focus offset). G2 and G3 cannot see this. | §4a fixes each state. G9 diffs class tokens per replaced part; G10 probes computed styles against the before build with exact pinned values. |
| 10 | Val's card rule cuts state borders or the light hover shadow. | S4 edits 6 and 7, `data-border="full"` on every state-border card, G4 and G10 on tabs, lead tile, team cards and `.lift:hover`. |
| 11 | Report layouts lose hidden tiles, order or edited text when tile ids change. | L8b keeps every tile and `Ed` id byte for byte, reserves the ids of removed rows, and tests a seeded layout. |
| 12 | A legacy file is deleted while still imported, or a second dialog context leaves legacy callers dead. | The last-importer rule (§11) with a grep before each delete; G1 fails on a missing import. S5b keeps one dialog context and proves the Draft board Us field still opens it. |
| 13 | A shared `npm ci` deletes `node_modules` under running tasks. | `package.json` frozen from S1 to C3. `motion` leaves in C3, which runs alone. |

Also considered: the scratchpad database can vanish on a reboot (rebuild steps in §12). Val's size warnings may flood lint output (they are warnings; lanes keep their own files clean).
