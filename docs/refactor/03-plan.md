# 03 Plan: port Val's frontend into LoL

Date: 2026-12-18. Base: `refactor/lol-frontend` at `c4bc668`. Val source: `../wt-val-src` at `7549fe08`. Inputs: `PROGRESS.md`, `01-val-analysis.md`, `02a-lol-analysis.md`, `02-diff.md` (with the §8.1 answers), `AGENTS.md`, `frontend/AGENTS.md`, `../rules.md`.

## 1. Goal and limits

- LoL ends with Val's frontend layout: folders, shell, routing, shadcn parts, page kit, styling and patterns.
- Every LoL feature keeps working. The checklist in §9 names the proof for each one.
- Every LoL color stays. The only new colors are the approved additions in 02-diff §6.10 and the card shadow drawn with `--shadow-ink`.
- No backend change. No new feature pages (flags, history, protect, replay stay out: 02-diff §8.1 #10).
- Team marks are badges only. No logos (02-diff §8.1 #7).

## 2. Phases at a glance

| Phase | Tasks | Count | Runs |
| -- | -- | -- | -- |
| Prep | P1 | 1 | alongside T0 |
| Contract | T0 | 1 | alone, first |
| Spine | S1, S2, S3, S4, S5a, S5b, S6a, S6b, E1 | 9 | one after another, except S6a and E1 (see §6) |
| Fan-out | L1 to L9, with L8 split into L8a and L8b | 10 | at most 4 at once |
| Closing | C1, C2, C3, C4, C5, V1 | 6 | C1 with C2; C5 any time after S5b |

27 tasks. One PR each.

## 3. Changes to the brief

The order stays: T0, the spine (S1 to S5), the fan-out, then closing. These changes keep that order and make each step provable.

| # | Change | Why |
| -- | -- | -- |
| 1 | P1 added: token diff, color set and shadow check scripts, run alongside T0. | The brief's acceptance needs "token diff empty apart from approved additions" and "color grep finds only allowed sites". Neither tool exists. `tokens.mjs` writes snapshots but does not compare them. |
| 2 | The CI step `format:check` and the prek `oxfmt` hook move from S1 to S2. | CI runs on every pull request. S1's own PR would go red on code that is not yet formatted. |
| 3 | Unit tests move to `tests/` once, in S3. S1 only adds `tests` to `tsconfig.app.json`. | Git does not track an empty folder. Moving tests in S1 and again in S3 doubles the import churn. |
| 4 | S3 parks the parts Val replaces in a temporary `components/legacy/` folder. C3 deletes it. | Val's file names (`shared/rate.tsx`, `shared/section.tsx`, `teams/team-picker.tsx`, `filters/filter-panel.tsx`) collide with LoL's. With `legacy/`, the old and the new part live side by side until each lane switches. Lane file lists stay disjoint. |
| 5 | S4 also brings the data-free parts the shell and filters need: `shared/hint`, `filters/filter-panel`, `filters/select`, `hooks/use-stagger`, `hooks/use-media`, `lib/app/leave`. | S5b and S6b import them. They read no API data, so they belong with the styles and `ui/*` parts. |
| 6 | S5 split into S5a (URL model and routes) and S5b (shell UI). | One PR for both would touch about 60 files and mix a routing change with a visual change. Each half has its own test story. |
| 7 | S6a (shared blocks) and S6b (PageHead and filters) added before the fan-out. | Every lane "rebuilds its page with PageHead, per-widget filters and cards". Val's PageHead pulls in `page-filters`, which reads `useMaps`, weapons and agent icons. Without one owner, every lane would race on `components/{page-head,filters,shared}`, `lib/stats/rate.ts` and `lib/nav/window.ts`. |
| 8 | E1 (e2e harness on the new URLs) moved from closing to right after S5b. | Without it, 13 to 21 tests stay red through the whole fan-out (§8), and no lane can prove its page. |
| 9 | Match report split: L8a (store and editor) and L8b (sheet and page). L8a starts after S6a. | LoL's editor alone is 1132 lines. L8a touches no route and no page-search file, so it can run during S5 and S6b. That takes it off the critical path. |
| 10 | Jungle joins Objectives (L4). About joins Accuracy (L9). | Jungle is 65 lines and reads `ObjectivesOut.jungle`. About is 82 lines. Both are too small for their own lane. |
| 11 | C5 (URL map and capture keys) may run any time after S5b. | It only needs the final URLs. Early, it gives the "during" screenshots a URL list. |
| 12 | `against` is not ported. Legacy `opponent` maps to `vs` on Start, Draft board, Head to head and Match report, and is dropped on the other pages. | In the v71 contract only `/history` takes an opponent filter, and no LoL page calls it. `/habits` lost `opponent` (its params are `window`, `game_number`, `side`). Start's only opponent reader is `useMatchup`, which is the `vs` meaning. This matches 02-diff §8.1 #2 and Val's `VERSUS_PAGES`. |
| 13 | The team dialog stays for switching (TeamCard, Draft board Us and Them fields). The first-visit auto-open goes. | 02-diff §8.1 #3: `/` goes to the saved team or `/teams`; the dialog stays for switching. |
| 14 | `package.json` is frozen from the S5b merge until closing. | Lane worktrees share `node_modules` through a junction. One lane changing dependencies would break the others. `motion` leaves in S5b with its last importer. |
| 15 | Fan-out runs 4 lanes at once, not 5 or 6. | The cap is 10 tasks. 4 lane agents, up to 4 Vite servers and 1 API server make 9. The tenth slot is one e2e run or one Junie review. |

Conflict with `rules.md` §5, recorded for reviewers: Val drops the `motion` library and `MotionConfig`, and its cards reveal on scroll. The user's standing rule allows card reveal on scroll. Both are listed in §10.

## 4. Shared checks

Tasks cite these by ID.

| ID | Check | Command or method | Pass |
| -- | -- | -- | -- |
| G1 | Gates | `npm run lint`, `npm test`, `npx tsc -b`, `npm run build` in `frontend/`. From S2 on, also `npm run format:check`. | Lint 0 errors. All unit tests pass. Build exits 0. Warnings from Val's size rules are allowed and listed in the PR. |
| G2 | Token diff | `node docs/refactor/screens/tokens.mjs <url> <scratch>/tokens-<theme>.json <theme> frontend`, then `node docs/refactor/screens/tokens-diff.mjs docs/refactor/screens/before/tokens-<theme>.json <scratch>/tokens-<theme>.json`, for `dark` and `light`. | Exit 0. Every custom property whose before value is a color is unchanged. Added or changed keys are only those on the allowlist (P1). `body` `color` and `backgroundColor` are unchanged. Light `--positive` is `#1f8a55`. |
| G3 | Color set | `node docs/refactor/screens/colors.mjs frontend/src --compare docs/refactor/screens/before/colors.json` | Exit 0. No color literal that is not in the before set, except the 10 badge hexes and `#16181d` (`--badge-ink`). `rgb(0 0 0 / 100%)` never appears. |
| G4 | Shadow and stacking | `node docs/refactor/screens/shadows.mjs <url> <theme> frontend` | Light: a plain `.bg-card.rounded-lg` has `box-shadow: rgb(10, 20, 40) 5px 5px 20px -5px` and `border-width: 1px 0px 0px`. Dark: the shadow is `none` or fully transparent. In both themes, a ringed card (the selected team in the dialog, the next draft step) still shows its `--brand` ring. Grain `body::before` z-index is `-5`; the pixel map canvas is `-10`. |
| G5 | Phone fit | Playwright at 375, 768 and 1440 px, both themes. | `document.documentElement.scrollWidth <= clientWidth` on every page the task touches. Tap targets of new controls at least 44 px. |
| G6 | Route tree | See §11, "Route tree". | `routeTree.gen.ts` is committed only by S5a, S5b and C3. |
| G7 | e2e | `npx playwright test <specs>` against the task's Vite. | The named specs pass. Before a PR: the full suite passes, apart from the tests §8 allows red at that point. |
| G8 | Screenshots | `node docs/refactor/screens/capture.mjs <baseUrl> <scratch>/shots <pages.json> frontend` | Attached to the PR as a folder path in the session scratchpad, 375 and 1440 px, both themes, for the pages the task touches. |

## 5. Tasks

### P1. Comparison scripts

- **Files:**
  - new `docs/refactor/screens/tokens-diff.mjs`
  - new `docs/refactor/screens/colors.mjs`
  - new `docs/refactor/screens/shadows.mjs`
  - new `docs/refactor/screens/before/colors.json`, generated from `frontend/src` at `c4bc668`
- **What:**
  - **tokens-diff:** compares two `tokens.mjs` outputs.
    - Pages are paired by path. A `--pair before=after` option covers renamed URLs (used in V1).
    - It ignores `--tw-*` and keys that are empty in both files.
    - It fails when a key whose before value is a color changes or disappears.
    - It fails when a key is added or changed that is not on the allowlist:
      - `--badge-1` to `--badge-10`, `--badge-ink`, `--grain`, `--grain-strength`, `--stripe`, `--color-stripe`, `--card-shadow`
      - `--font-heading`, `--font-label`, `--tracking-heading`
      - `--radius*`, `--text-body*`
      - `--shadow-1` (light)
    - It compares the `body` sample on `color` and `backgroundColor` only. Other element samples are printed for reading, never gated, because the shell swap changes which nodes the selectors find.
  - **colors.mjs:** lists the distinct color literals per file type (`.css`, `.ts`, `.tsx`).
    - Literals counted: hex, `rgb()`, `rgba()`, `hsl()`, `oklch()` with literal channels, and palette classes such as `bg-black/50`, `text-white`, `bg-red-500`.
    - It skips `src/api/generated.ts` and `src/routeTree.gen.ts`.
    - `--compare` fails on any literal not in the given set, apart from the badge values.
  - **shadows.mjs:** opens Start, Draft board and the team dialog, and prints the computed `box-shadow` and `border-width` of a plain card, a ringed card and a `.lift` tile under hover. It also prints the `body::before` and pixel-map z-index.
- **Depends on:** none.
- **Parallel:** with T0. The files are disjoint.
- **Acceptance:**
  - Each script runs on the current head:
    - tokens-diff of `before/tokens-dark.json` against itself exits 0.
    - A copy with `--positive` edited exits 1.
    - `colors.mjs --compare` on the head exits 0.
  - `before/colors.json` lists the §6.6 sites:
    - `#586372`, `#d8dee5`, `#fff`
    - `#0a1428`, `#0f1923`, `#a7b0bc`, `#3c4a60`, `#0e1624`
    - `bg-black/50`, `rgb(0 0 0 / .25)`
    - the paper palette
- **Risk:** low. It only writes docs scripts.

### T0. Move every page onto the v71 contract

- **Files:**
  - `frontend/orval.config.ts`
  - `frontend/src/api/generated.ts` (regenerated)
  - `frontend/src/routes/*.tsx`
  - `frontend/src/components/scout/*.tsx`
  - `frontend/src/lib/{rate,window,team-tag,flags}.ts` and their `*.test.ts`
  - `frontend/e2e/app.ts`
  - spec files, only where the contract removed asserted data
  - `docs/refactor/PROGRESS.md` (casualty list and e2e baseline)
- **What:**
  1. **Rename `Record`.** In `orval.config.ts`, add an inline `input.override.transformer` function that renames `components.schemas.Record` to `TeamRecord` and rewrites every `$ref: '#/components/schemas/Record'`. orval 8.50 types it as `InputTransformerFn = (spec) => spec` (`node_modules/@orval/core/dist/index.d.mts:1921-1925`). Then run `npm run api`.
  1. **Fix every compile error** with the 02-diff §7.3 map:
     - `useLanes` becomes `useLaneCounters`.
     - `useDraftHabits` now targets `/habits`, and its body is `HabitsOut`.
     - The Fearless history comes from `HabitsOut.fearless`.
     - `useLedger` becomes the POST `useFearless`.
     - `useJungle` is replaced by `ObjectivesOut.jungle`.
     - `usePreviewRoute` becomes `useForecastRoute`.
     - Every `Rate.hidden` branch is deleted, `games` becomes `played`, and `window` becomes `scope.window`. The fallback note reads `scope`.
     - `Filters.game_numbers` is replaced by `slices`.
     - `macro_sides` is gone.
     - The `below_privacy_floor` sentence is removed.
  1. **Team tags:** use `TeamEntry.tag`. Delete `lib/team-tag.ts` and its test if nothing else needs them.
  1. **Player countries:** keep `player-countries.json` for now. L3 switches to `/api/players`.
  1. **Coverage allowlist** in `e2e/app.ts` `unusedEndpoints`:
     - Remove `GET /api/champions/{champion}/lanes`.
     - Add `GET /api/teams/{team}/flags`, `/history`, `/protect`, `/replay` and `GET /api/players`.
  1. **Casualty list:** write it in the PR body and in `PROGRESS.md`, one row per removed widget, filter or sentence, with the contract field that removed it. Examples: Start's per-opponent target bans (`TargetBan` gone), `league_picked`, `MatchupOut.preview`, `SheetOut.bans_on_us`.
- **Depends on:** none.
- **Parallel:** with P1 only.
- **Acceptance:**
  - `grep -c "export interface Record " src/api/generated.ts` gives `0`.
  - `grep -c "export interface TeamRecord" src/api/generated.ts` gives `1`.
  - `grep -rnE "useLanes\b|useLedger|usePreviewRoute|useJungle\b|DraftHabitsOut|below_privacy_floor|game_numbers|macro_sides" src --exclude=generated.ts` gives no hits.
  - No schema in the v71 contract has a `hidden` property, so `tsc` rejects every rate read of it. `grep -rnE "\.hidden\b|hidden\?:" src --exclude=generated.ts` may hit only `document.hidden` (pixel map), the report editor's own section list (`draft.hidden`, a real feature) and the filter panel's own `hidden` prop if T0 still feeds it. The `hidden?:` field in the editor's `rateBadge` type goes.
  - G1 passes.
  - G3 passes.
  - G7: the full suite passes against the v71 API. Each spec edit is listed in the casualty list.
  - `z-api-coverage.spec.ts` passes.
  - Two baselines are written to `PROGRESS.md`:
    - E0, the full suite's pass count and `test.fixme` count.
    - E0-spec, the same two counts for `npx playwright test --list e2e/spec.spec.ts` alone.
- **Risk:** high. This is the largest meaning change, and features can disappear without a compile error.

### S1. Dependencies and tooling

- **Files:**
  - `frontend/package.json`, `frontend/package-lock.json`
  - `frontend/.oxlintrc.json`
  - new `frontend/.oxfmtrc.json`
  - `frontend/tsconfig.app.json`
- **What:**
  - Remove `ai`, `@ai-sdk/react`, `react-markdown`, `remark-gfm`, `zod`, `d3-scale`, `d3-scale-chromatic`, `class-variance-authority`, `@types/d3-scale` and `@types/d3-scale-chromatic`.
  - Add `cmdk` `^1.1.1` and `oxfmt` `0.83.0` (exact pin, as Val).
  - Keep `motion` until S5b. Keep `recharts`.
  - Add the scripts `format` (`oxfmt`) and `format:check` (`oxfmt --check`).
  - Copy Val's `.oxlintrc.json` (layering and size rules) and `.oxfmtrc.json` byte for byte.
  - Add `tests` to `include` in `tsconfig.app.json`.
  - The vitest block already has Val's shape; no change there.
  - Run `npm ci` after the merge in every worktree.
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
| `lib/team-tag.ts` (if T0 kept it) | `lib/teams/team-tag.ts` |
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
  - `frontend/src/lib/text/format.ts` (add Val's `capitalise`, which S5a's `error-notice.tsx` and L8a's `panel.tsx` import; S4 owns it so the two parallel tasks do not both add it)
  - new `frontend/src/components/ui/{button,card,collapsible,command,sheet,sidebar,skeleton,table,toggle-group,toggle}.tsx`
  - new `frontend/src/components/shared/hint.tsx`
  - new `frontend/src/components/filters/{filter-panel,select}.tsx`
  - new `frontend/src/hooks/{use-stagger,use-media}.ts`
  - new `frontend/src/lib/app/leave.ts`
  - new `frontend/tests/components/shared/hint.test.tsx`, `frontend/tests/components/filters/filter-panel.test.tsx`, `frontend/tests/hooks/use-stagger.test.tsx`, `frontend/tests/lib/app/leave.test.ts`
- **What:**
  - **`styles/index.css`:** take Val's file, then make exactly these edits:
    1. Delete the `[data-game="val"]` blocks (02-diff §6.3 allows it). The lol blocks stay byte-identical to Val's, which are identical to LoL's.
    1. In Val's `[data-theme="light"]` block, change `--positive: #187a47` to `#1f8a55`. The computed value is LoL's, and `#187a47` never enters the file, so G3 stays clean.
    1. Add `--card-shadow: rgb(var(--shadow-ink) / 100%) 5px 5px 20px -5px` in `[data-theme="light"]` and `--card-shadow: 0 0 #0000` in `:root`. Use it in the card rule: `.bg-card.rounded-lg { border-width: 1px 0 0; box-shadow: var(--card-shadow) }`. Dark keeps no card shadow, because `--shadow-ink` exists only in light themes.
    1. Add `.bg-card.rounded-lg:is(.ring-1, .ring-2) { box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--card-shadow) }`. Reason: the card rule is outside every layer, so it beats Tailwind's `ring-*` utilities and would hide the selected team and the next draft step.
    1. Grain `body::before` `z-index: -5`, so it sits over the pixel map canvas (`-z-10`) and under the content (02-diff §8.1 #6).
  - **Other styles:**
    - `motion.css`: Val's file, plus LoL's `.nav-ind` until S5b removes the glide marker.
    - `report-editor.css`: Val's file without the val `.paper` blocks.
    - `lib/utils.ts`: Val's `createCn`, which knows the font-size class groups.
  - **Rule check:** every class that a `.tsx` file uses and that LoL's old `index.css` defined still has a rule. A script in the scratchpad lists old selectors that are missing. Each one is carried over or shown unused in the PR.
- **Depends on:** S3, P1.
- **Parallel:** none.
- **Acceptance:**
  - `diff ../../wt-val-src/frontend/src/styles/index.css src/styles/index.css` shows only edits 1 to 5.
  - The same holds for `motion.css`. `report-editor.css` differs only in the val blocks.
  - G2 passes on Start and Draft board in both themes. Light `--positive` is `#1f8a55`.
  - G3 and G4 pass.
  - G1 passes, including the four new unit tests.
  - `pages.spec.ts` passes.
  - G8 screenshots of Start and Draft board.
- **Risk:** medium. The card rule and the grain have stacking traps, but G2 to G4 test them mechanically.

### S5a. URL model and routes

- **Files:**
  - `frontend/src/routes/__root.tsx`
  - `frontend/src/routes/index.tsx` (new body: a redirect)
  - new `frontend/src/routes/$.tsx`
  - new `frontend/src/routes/teams.$team.tsx`
  - `git mv frontend/src/routes/index.tsx` (old body) `frontend/src/routes/teams.$team.index.tsx`
  - `git mv frontend/src/routes/{draft,players,jungle,objectives,maps,economy,matchup,report}.tsx frontend/src/routes/teams.$team.<same>.tsx`
  - delete `frontend/src/routes/{brief,reference,summary}.tsx`
  - new `frontend/src/lib/nav/{nav,page-search}.ts`
  - new `frontend/src/lib/teams/saved-team.ts`
  - new `frontend/src/lib/query/{api,load-teams}.ts`
  - `frontend/src/lib/query/query.ts` (Val's `ScoutClient`, keeping LoL's `isApi` and `teamsOf`)
  - new `frontend/src/hooks/use-teams.ts`
  - new `frontend/src/components/app/team-layout.tsx`
  - new `frontend/src/components/errors/{api-down,error-copy,error-notice,not-found}.tsx`
  - new `frontend/src/hooks/use-legacy-search.ts`
  - new `frontend/src/components/legacy/page-head.tsx` (LoL's `PageHead`, `Status` and fallback note, moved out of `legacy/shell.tsx`)
  - every file that reads search or navigates: `components/legacy/{shell,error-screens,lol-filters,opponent-select,team-picker}.tsx`, `components/start/{feature-tile,start-blocks}.tsx`, the moved routes
  - `frontend/src/main.tsx`
  - `frontend/src/routeTree.gen.ts`
  - new `frontend/tests/lib/nav/{nav,page-search}.test.ts`, `frontend/tests/lib/query/{query,api}.test.ts`, `frontend/tests/components/errors/error-notice.test.tsx`
- **What:**
  - **Root and index:**
    - Root drops `validateSearch`.
    - `main.tsx` takes Val's router options: `parseSearchWith`, `scrollRestoration` and `NotFound` with LoL's tools.
    - `/` redirects in this order: `?team=<x>` to `/teams/<x>/` with its other filters (the before Start URL; `spec.spec.ts` and `part-b.spec.ts` open other teams this way), else the saved team, else `/teams/cloud9-kia/`. S5b changes the last fallback to `/teams`.
  - **`$` splat:**
    - Takes `?team=` into the path. An old link without `team` falls back to the saved team, then to `cloud9-kia` until S5b.
    - Maps `summary` to Start, `brief` to report, `reference` to `/accuracy`, and each flat page name to its team page. The empty path belongs to the index route, not the splat. Unknown names stay a 404.
  - **`teams.$team.tsx`:** renames `opponent` to `vs` on Start, `draft`, `matchup` and `report`, and drops it elsewhere. It loads the team list and throws `notFound` for an unknown team. It does no overview prefetch (LoL has no overview).
  - **Page search keys:** each page route gets `validateSearch: pageSearch([...])`, with the keys that page reads today. Readers cover `window`, `vs`, `side` (blue or red), `game` (number 1 to 5), `role` and `gone` (csv).
  - **Errors:** the error `CODES` hold LoL's 20 error codes from the contract.
  - **Compat hook:** `useLegacySearch()` returns the old `Search` shape (`team` from params, `opponent` from `vs`). `useLegacyNavigate()` turns `{ team, opponent, ... }` into a team path and `vs`. Every old reader switches to it. C3 deletes it.
  - **Links:** internal links such as `to="/draft"` become `to="/teams/$team/draft"` with params.
  - **Dialog:** `TeamDialogProvider` stays mounted, because the draft, matchup, report and error screens call `ask()`.
- **Depends on:** S4.
- **Parallel:** with S6a and L8a (disjoint files).
- **Acceptance:**
  - `grep -rn "from: '__root__'" src` gives no hits.
  - `grep -rnE "to=[\"'{]+/(draft|players|jungle|objectives|maps|economy|matchup|report)\b" src` gives no hits.
  - `grep -rn "search\.team\b" src` hits only `hooks/use-legacy-search.ts`.
  - For each page file, every `search.<key>` it reads is in its `pageSearch` list. This is checked by a grep listed in the PR.
  - Redirects: each of the 12 URLs in `screens/before/pages.json`, plus `/summary?team=cloud9-kia`, `/brief?team=cloud9-kia&opponent=lyon` and `/reference?team=cloud9-kia`, ends on the URL in §8c. A scratch script prints the before and final URL pairs into the PR.
  - G1 and G6 pass. The new unit tests pass.
  - G7: the full suite passes, apart from red list A (§8a).
  - G2 is unchanged from S4.
- **Risk:** high. Every URL in the app changes, and bookmarks depend on the splat.

### S5b. Shell, team pages and theme store

- **Files:**
  - new `frontend/src/components/app/{shell,page-scrollbar}.tsx`
  - `frontend/src/components/app/{intro,theme-toggle}.tsx` (replaced by Val's)
  - `frontend/src/components/app/{pixel-map,pixel-field}.tsx` (kept)
  - new `frontend/src/lib/app/{intro-seen,theme,reveal}.ts`
  - new `frontend/src/lib/teams/{my-team,team-option}.ts`
  - `frontend/src/lib/teams/team-tag.ts`
  - new `frontend/src/lib/text/notices.ts`
  - new `frontend/src/components/teams/{team-badge,team-tag,team-list,team-picker,need-opponent,team-dialog}.tsx`
  - new `frontend/src/hooks/page-scope.ts`
  - `frontend/src/components/shared/player-flag.tsx`
  - new `frontend/src/routes/{teams.index,terms,privacy}.tsx`
  - `frontend/src/routes/{__root,index}.tsx`
  - `frontend/src/main.tsx`
  - `frontend/src/lib/nav/nav.ts`
  - `frontend/src/styles/motion.css`
  - `frontend/package.json`, `frontend/package-lock.json`
  - delete `frontend/src/components/legacy/{shell,team-picker,team-tag}.tsx` once unused
  - `frontend/src/routeTree.gen.ts`
  - new `frontend/tests/lib/teams/my-team.test.ts`, `frontend/tests/components/teams/need-opponent.test.tsx`, `frontend/tests/components/app/intro.test.tsx`
- **What:**
  - **Shell:**
    - Val's shell: 252 px sidebar, phone drawer, footer with About, Privacy and Terms, and the zustand theme store on the `theme` key.
    - App name Draftbook with the LoL logos.
    - NAV: Draft board (featured). Scout: Start, Players, Jungle, Objectives, Vision and fights, Economy. Prepare: Head to head, Match report. Other: Accuracy, About.
  - **Team card and dialog:**
    - TeamCard (sidebar and drawer) opens LoL's team dialog, now `teams/team-dialog.tsx` built on `ui/sheet` and `ui/button`.
    - The first-visit auto-open and `team-dialog-seen` go (02-diff §8.1 #3).
    - `/` falls back to `/teams`.
  - **Team marks:**
    - `TeamBadge` and `TeamTag` read `colour`, `ink` and `tag` from `TeamEntry`, with no `team-info.json`.
    - Badges only, no logo `<img>`.
    - `team-list` groups by `TeamEntry.region`.
  - **Remembered teams:**
    - `OpponentField` writes `vs`.
    - `my-team` keeps the `none` sentinel. It also runs the `draftbook-own-team` migration once at import.
  - **Flags:** `PlayerFlag` and `Flag` keep the rule that Russia and Belarus are never shown.
  - **Notices:** `notices.ts` holds LoL's Riot notice, Data Dragon credit, GRID licence line, author credit, Liquipedia credit and data cut. `/terms` shows them and `/privacy` gets Val's text with LoL names.
  - **Motion:**
    - Remove `motion` and `MotionConfig`.
    - Keep `PixelMap` with `SNOW = true`.
    - No `Backdrop`, no Konami.
    - Drop `.nav-ind`.
  - **Screenshots:** after this merge, take the "during" set with `capture.mjs` and `screens/before/pages.json` (old URLs redirect).
- **Depends on:** S5a.
- **Parallel:** with S6a and L8a.
- **Acceptance:**
  - `grep -rnE "from 'motion|MotionConfig|team-dialog-seen|logo_dark" src` gives no hits.
  - `grep -rn "logo" src/components/teams src/lib/teams` gives no hits. The app's own `.logo-dark` and `.logo-light` images in the shell stay.
  - `grep -n "SNOW = true" src/components/app/pixel-field.tsx` gives one hit.
  - `npm ci` exits 0.
  - G1 to G5 pass on `/teams`, `/teams/cloud9-kia/`, `/terms` and `/privacy`.
  - At 375 px the drawer opens and contains the TeamCard.
  - With empty storage, `/` lands on `/teams`. After opening `/teams/lyon/`, `localStorage.team` is `lyon` and `/` lands on `/teams/lyon/`.
  - G7: the full suite passes, apart from red lists A and B (§8a, §8b).
  - G8 "during" set.
- **Risk:** high. The whole visible frame changes, and three LoL-only features (#16, #18, #19) pass through it.

### S6a. Shared blocks

- **Files:**
  - new `frontend/src/components/shared/{layout,section,rate,bars,viz}.tsx`
  - `frontend/src/lib/stats/rate.ts`
  - `frontend/tests/lib/stats/rate.test.ts`
  - Val's tests for these parts where they exist
- **What:**
  - Val's `Line`, `Verdict`, `KpiStrip`, `Grid2`, `Block`, `Note`, `Seg`, `Section`, `EmptyState`, `RateText`, `BarItem`, `BarList`, `PairItem`, `PairBars`, `Kpi`, `HeatCell` and `HeatCellLegend`, with every `hidden` branch removed.
  - LoL-only parts join those files: `RateBar` in `shared/rate.tsx`; `Limited` and `TableWrap` in `shared/viz.tsx`.
  - `lib/stats/rate.ts` takes Val's helpers and keeps LoL's `percent`, `solid` and `confident` with their current meaning. Legacy callers compile unchanged.
  - Lanes use this map:

| LoL part (legacy) | Val part |
| -- | -- |
| `Panel`, `Card` | `Block` |
| `VerdictBand` | `Verdict` |
| `Segmented` | `Seg` |
| `BarRows` | `BarList` |
| `CompareBars` | `PairBars` |
| `HeatLegend` | `HeatCellLegend` |
| `KpiStrip`, `Kpi`, `KpiStat` | `KpiStrip`, `Kpi` |
| `Limited`, `TableWrap`, `RateBar` | kept, moved into the shared files |

- **Depends on:** S4.
- **Parallel:** with S5a, S5b and E1.
- **Acceptance:**
  - `grep -rnE "\.hidden\b" src/components/shared/{layout,section,rate,bars,viz}.tsx src/lib/stats/rate.ts` gives no hits. Val's `rate.hidden` branches (`shared/rate.tsx:18`, `shared/viz.tsx:92`) are gone. `aria-hidden` and the `hidden` class stay.
  - Unit tests for `confident`: (10 games, 30%) is true; (9, 50%) is false; (10, 29%) is false.
  - G1 and G3 pass.
- **Risk:** medium. Two rate libraries live side by side until C3.

### S6b. PageHead and filters on LoL data

- **Files:**
  - new `frontend/src/components/page-head/{page-head,heading,heading-state,horizon,head-art,team-kpis}.tsx`
  - new `frontend/src/components/filters/{page-filters,window-fields}.tsx`
  - `frontend/src/lib/nav/window.ts`
  - `frontend/src/hooks/{use-teams,page-scope}.ts`
  - `frontend/src/routes/{teams.index,terms,privacy}.tsx` (pilot)
  - new `frontend/tests/components/filters/{page-filters,window-fields}.test.tsx`
  - `frontend/tests/lib/nav/window.test.ts`
- **What:**
  - **PageHead with LoL props:**
    - `HeadArt` shows the Rift map image (`MAP_IMAGE`) with Val's mask.
    - A page may pass one splash instead, only when nothing else on screen is a splash.
    - `TeamKpis` read `HabitsOut.record` (`TeamRecord`) and show each figure as `x/n games`.
    - The team line is `{ name, league }`, with the league from the last of `TeamEntry.events`.
    - The fallback-window note (feature #11) reads `scope.window` against the requested window: "Using X: Y has too few games for this team or the opponent."
    - `Status` is Val's 520 px skeleton.
  - **`page-filters` with LoL fields:**
    - `window` (seasons, events, patches, last N) through `window-fields`.
    - `side` (blue, red) and `game` (1 to 5 from `slices`, greyed with the reason as text). Side and game exclude each other.
    - `vs` through `OpponentField`, and `role`.
    - The quick bar, and click to filter (`FilterBy`).
    - The "Filters N" button.
  - **`hooks/use-teams.ts`** adds `usePageSearch`, `useRouteTeam` and `useScouting` on LoL filters.
  - **Pilot:** `/teams`, `/terms` and `/privacy` move to the new PageHead.
- **Depends on:** S5b, S6a.
- **Parallel:** with E1, L8a.
- **Acceptance:**
  - `grep -rnE "useMaps|weapons|agent-icon|usePageMap|useOperator|useOverview" src/components/{page-head,filters} src/hooks` gives no hits.
  - Unit tests:
    - side and game exclude each other
    - a greyed game place shows its reason
    - the fallback note text for a requested `w1` answered with `w2`
    - TeamKpis render `x/n`
  - G1 to G5 pass on the pilot pages.
- **Risk:** high. Every lane builds on it, and a wrong prop shape costs rework in nine lanes.

### E1. e2e harness on the new URLs

- **Files:**
  - `frontend/e2e/{app,helpers}.ts`
  - `frontend/e2e/{flows,fixes,start,start-overview,spec,draft}.spec.ts` (only the tests in red lists A and B, §8a and §8b)
- **What:**
  - **`app.ts`:**
    - `routes` become `/teams/cloud9-kia/<page>`. Accuracy and About stay `/accuracy` and `/about`.
    - `redirects` hold the old flat URLs and their targets.
    - `anyPage` becomes `/teams/cloud9-kia/players`.
  - **`helpers.ts`:** `openFilters` accepts both labels with `/^Filters( \(|\s?\d)/`. C2 removes the old form.
  - **Rewrite each test in red lists A and B** to the new URL model and keep its intent. Two tests are replaced one for one:
    - The first-visit dialog test becomes "with no team and none saved, / opens the team list".
    - The footer test becomes "the footer links About, Privacy and Terms" plus "/terms carries the Riot notice, the licence line, the credit and the data cut".
- **Depends on:** S5b.
- **Parallel:** with S6a, S6b, L8a.
- **Acceptance:**
  - G7: the full suite passes on the S5b head with no allowed reds.
  - `npx playwright test --list` count equals E0 (retired tests are replaced one for one, and the PR lists the pairs).
- **Risk:** medium. Wrong rewrites could hide a real regression, so the PR lists old and new assertions side by side.

### Fan-out lanes

All lanes share this acceptance (call it LA) on top of their own:

- **Page kit:**
  - The page uses PageHead, `page-filters`, `Block`, `Verdict`, `KpiStrip` and the S6a parts.
  - `grep -n "components/legacy\|use-legacy-search" <lane files>` gives no hits.
- **Numbers and size:**
  - Every number shows `x/n games`. `pages.spec.ts` "puts a sample beside every percentage" passes for the page.
  - No lane file is over 400 lines. `npm run lint` shows no `max-lines` warning in lane files.
- **Checks:**
  - G1, G2 (on the lane's page), G3, G5 and G8 pass.
  - G7: the lane's named specs pass, and before the PR the full suite passes.
- **Lane rules:**
  - Files outside the lane's list are read-only.
  - A shared part's owner keeps its exported names and props stable. A needed change goes in its own small PR, merged first.
  - A lane edits only tests that open its page.
  - No lane changes `package.json`.

| ID | Lane | Files (`frontend/src/` unless noted) | Features (§9) | Named specs | Depends on | Risk |
| -- | -- | -- | -- | -- | -- | -- |
| L1 | Start | `routes/teams.$team.index.tsx`, `components/start/*` | 7, 11, 12, 13 | `spec.spec.ts` judge questions 1 and 2, side, window and evidence tests; `part-b.spec.ts` Start tests; `start.spec.ts`; `start-overview.spec.ts`; `fixes.spec.ts` "Start links carry its all-games window" | S6b, E1 | medium: densest page, reads map parts it does not own |
| L2 | Draft board | `routes/teams.$team.draft.tsx`, `components/draft/*` (new split files included), `components/shared/{champion-icon,lane-leaders,why-text}.tsx` | 1, 10, 16 (Us and Them fields), 19 | `draft.spec.ts`; `spec.spec.ts` "Draft board:" tests and "counter-strategy"; `part-b.spec.ts` "light theme: a banned champion"; new: one splash at most on the Draft board | S6b, E1 | high: 533-line route, 20-step Fearless series, mutations |
| L3 | Players | `routes/teams.$team.players.tsx`, `components/players/*`, `lib/game/{flags.ts,player-countries.json}`, new `hooks/use-player-places.ts`, `components/shared/player-flag.tsx` (internals only, props stable), `e2e/app.ts` (remove the `GET /api/players` allowlist line) | flags from `/api/players`, Russia and Belarus hidden | `spec.spec.ts` "champion pools", "filters: a game place"; new: no `ru` or `by` flag on Players | S6b, E1 | medium: switches the flag source used by Report and Draft |
| L4 | Objectives and Jungle | `routes/teams.$team.{objectives,jungle}.tsx`, `components/objectives/*` | 2, 3 | `spec.spec.ts` "macro context" Jungle and Objectives tests; `part-b.spec.ts` Objectives and Jungle tests | S6b, E1 | medium: hand-built SVG timeline must keep its token classes |
| L5 | Vision and fights | `routes/teams.$team.maps.tsx`, `components/map/{map-explorer,heat-layer,map-zoom}.tsx` | 4 | `flows.spec.ts` map tests; `spec.spec.ts` Vision tests; `part-b.spec.ts` Vision tests | S6b, E1 | high: Val's map files share names and must never land here |
| L6 | Economy | `routes/teams.$team.economy.tsx`, `components/economy/*` | 5 | `part-b.spec.ts` "surfaced fields"; `pages.spec.ts` economy | S6b, E1 | medium: recharts colors must stay on tokens |
| L7 | Head to head | `routes/teams.$team.matchup.tsx`, `components/matchup/*` | 8 | `spec.spec.ts` "Head to head"; `part-b.spec.ts` "Head to head without an opponent"; `start.spec.ts` "Head to head without your team"; new: a `gone` chip survives a reload and can be removed | S6b, E1 | medium: `gone` reader and forecast route |
| L8a | Report store and editor | `components/report/{report-editor.tsx,board.tsx,panel.tsx,own-blocks.tsx,dnd.ts,page-overflow.ts,use-templates.ts}`, `lib/report/report-store.ts`, `tests/lib/report/report-store.test.ts` | 9 (editor, tray, board), 22, storage keys | `report.spec.ts`; `flows.spec.ts` "report editor" | S6a (not S5 or S6b) | high: user data in localStorage, 1132-line editor |
| L8b | Report sheet and page | `components/report/{report,sheet}.tsx`, `routes/teams.$team.report.tsx` | 9 (sheet), 18 (sheet notices) | `report-print.spec.ts`; `part-b.spec.ts` Match report tests; `fixes.spec.ts` "report sheet"; `start.spec.ts` Match report tests | L8a, S6b, E1 | medium: print and A4 measure |
| L9 | Accuracy and About | `routes/{accuracy,about}.tsx`, `components/{accuracy,about}/*` | 6 | `pages.spec.ts` accuracy and about; new: the "How often the real action was in our five" heading and the chart show with `x/n` | S6b, E1 | low: two light pages, recharts kept |

- **L2 details:**
  - Split `draft.tsx` into `components/draft/*` files under 400 lines.
  - Keep the Fearless pool tabs, 20-step board, picker with greyed reasons, lane answers from `useLaneCounters`, winner buttons, and the Series, Plan and Ledger views from POST `useFearless`.
  - The Us and Them fields keep calling the team dialog.
- **L8a details:**
  - Rebuild on Val's 9-file editor shape with LoL's champion pool, "List of champions" block and "Draft plan" board (rows Our bans, Our picks).
  - Per feature, keep whichever editor is the superset. Val's adds template undo, `withoutBadges`, view transitions and `.ed-undo`. Keep LoL's templates, the A4 constants, print, "Reset all" with `confirm()` and localStorage drafts.
  - `report-editor.tsx` keeps its current exports and props, so the moved report route and `components/report/report.tsx` compile unchanged until L8b. L8a passes G1 without editing L8b's files.
  - `draftKey` must keep writing `none` for a missing opponent, as LoL does. Val writes an empty string, which would orphan saved drafts.
  - Test: seed `report-draft:lol:cloud9-kia:lyon:<default>`, `report-draft:lol:cloud9-kia:none:<default>` and `report-templates:lol` in the before format. Both drafts and the template open at `/teams/cloud9-kia/report?vs=lyon` and `/teams/cloud9-kia/report`.
- **L5 details:**
  - Restyle only. `RIFT_AREAS`, contours, difference ramps and the busiest cells table stay.
  - Check: `grep -rnE "minimap|agent|spike" src/components/map` gives no hits.
  - L1 uses `MapExplorer` and `HeatLayer` read-only, so their props stay as they are.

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
  - new `frontend/playwright.baseline.config.ts`
  - `frontend/.gitignore` (`e2e-baseline/`)
  - `frontend/package.json` (script `e2e:visual`)
- **What:**
  - Make `fixtures.ts` and `helpers.ts` match Val's, apart from `APP`-driven values.
  - Drop the dual `openFilters` regex.
  - Port Val's generic specs to LoL pages: `e-focus`, `m-tap`, `n-nav`, `n-vs`, `n-window`, `s-p7` and `baseline`.
- **Depends on:** all lanes.
- **Parallel:** with C1.
- **Acceptance:**
  - The full suite passes.
  - `npx playwright test --list e2e/spec.spec.ts` gives the E0-spec counts, with the same `test.fixme` titles, so `e2e/SPEC.md` still matches.
  - The total count is E0 plus the ported specs.
- **Risk:** medium. Val's specs assume VALORANT pages and need careful adaptation.

### C3. Remove dead code

- **Files:**
  - delete `frontend/src/components/legacy/`
  - delete `frontend/src/hooks/use-legacy-search.ts`
  - delete `frontend/src/lib/game/player-countries.json` if L3 covered every player
  - remove unused exports
  - `frontend/src/routeTree.gen.ts`
- **Depends on:** C1, C2.
- **Parallel:** none.
- **Acceptance:**
  - `grep -rnE "legacy|useLegacySearch|useLegacyNavigate" src` gives no hits.
  - `ls src/components/legacy` fails.
  - G1 to G3 pass, and G6 passes.
  - G7: the full suite passes.
- **Risk:** medium. A missed importer shows up only at build time, which the gates catch.

### C4. Docs

- **Files:** `frontend/AGENTS.md`, `docs/refactor/PROGRESS.md`
- **What:**
  - `frontend/AGENTS.md`:
    - the new folder layout
    - the commands, including `format` and `format:check`
    - the oxlint layering and size rules
    - the URL model (`/teams/$team/<page>`, `vs`)
    - the storage keys
  - Replace "Team logos come from the API's `logo` URLs" with badge-only (02-diff §8.1 #7).
  - `PROGRESS.md`: one row per merged task.
- **Depends on:** C3.
- **Parallel:** with V1 preparation.
- **Acceptance:**
  - `grep -n "logo\` URLs" frontend/AGENTS.md\` gives no hits.
  - Every path named in `frontend/AGENTS.md` exists (a scratch script checks).
- **Risk:** low.

### C5. URL map and capture keys

- **Files:**
  - new `docs/refactor/screens/pages-after.json`
  - `docs/refactor/screens/{capture,tokens}.mjs`
- **What:**
  - Write a 1:1 map with the same 12 names as `screens/before/pages.json` (§8c).
  - Init scripts:
    - Drop `sessionStorage['team-dialog-seen']`.
    - Keep `sessionStorage['intro-seen']`.
    - Set `localStorage.team = 'cloud9-kia'`.
- **Depends on:** S5b.
- **Parallel:** with anything after S5b.
- **Acceptance:**
  - The two files have the same set of names.
  - Each after URL opens with no redirect: the final URL equals the requested one.
  - Each page shows its `h1`, apart from `notfound`, which shows the 404 page.
- **Risk:** low.

### V1. Final gate and after screenshots

- **Files:** none in git. Output goes to the session scratchpad. `PROGRESS.md` gets a link.
- **What:** take the after screenshots and the after token snapshot.
- **Depends on:** C4, C5.
- **Acceptance:**
  - G1 to G5 pass on every page.
  - G2 runs with `--pair` from `pages-after.json`.
  - G7: the full suite passes.
  - `capture.mjs` with `pages-after.json` at 375, 768 and 1440 px in both themes.
  - Visual review uses §10 as its list of non-bugs.
- **Risk:** low.

## 6. Dependency graph

| Task | Depends on | Can run with |
| -- | -- | -- |
| P1 | none | T0 |
| T0 | none | P1 |
| S1 | T0 | none |
| S2 | S1 | none |
| S3 | S2 | none |
| S4 | S3, P1 | none |
| S5a | S4 | S6a |
| S6a | S4 | S5a, S5b, E1, L8a |
| L8a | S6a | S5a, S5b, S6b, E1, any lane |
| S5b | S5a | S6a, L8a |
| E1 | S5b | S6a, S6b, L8a, C5 |
| C5 | S5b | anything after S5b |
| S6b | S5b, S6a | E1, L8a, C5 |
| L1, L2, L3, L4, L5, L6, L7, L9 | S6b, E1 | each other, at most 4 lanes at once |
| L8b | L8a, S6b, E1 | other lanes |
| C1 | all lanes | C2 |
| C2 | all lanes | C1 |
| C3 | C1, C2 | none |
| C4 | C3 | none |
| V1 | C4, C5 | none |

Lane order when a slot frees: L2, L8a (if not done), L1, L7, L5, L8b, L3, L4, L6, L9. L2 goes first because it is the largest lane on the critical path.

## 7. Critical path

T0 → S1 → S2 → S3 → S4 → S5a → S5b → S6b → L2 → C2 → C3 → C4 → V1.

L8a leaves the path by starting after S6a. E1 runs beside S6b. C5 runs beside the lanes.

## 8. e2e states between S5a and E1

Derived from the specs at `c4bc668`. A test is listed when it asserts a pathname, `team=` or `opponent=` in the URL, a flat `href`, the auto-opened dialog or the footer notices. Any other red test blocks the merge. "May" marks tests that the task author confirms by running them. The `flows.spec.ts` filter loop stays green: `APP.filters` holds only `window` and `side`, whose names do not change.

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

From 02-diff §3. Each row names the task that carries the feature and the proof that it survived.

| # | Feature | Carried by | Proof |
| -- | -- | -- | -- |
| 1 | Draft board: fields, Best of 1/3/5, Fearless tabs, 20 steps, picker, recommendations, lane answers, winners, Series, Plan and Ledger, 9 error sentences | T0, L2 | `draft.spec.ts` (4 tests); `spec.spec.ts` "Draft board:" (6 tests) and "counter-strategy"; `wc -l components/draft/*` ≤ 400 each |
| 2 | Jungle page | T0 (`ObjectivesOut.jungle`), L4 | `spec.spec.ts` "macro context: Jungle shows the start side and scuttle follow-up with x/n"; `part-b.spec.ts` "Jungle names the season it reads" |
| 3 | Objectives page | T0, L4 | `spec.spec.ts` "macro context: Objectives" (2 tests); `part-b.spec.ts` "click to filter on Objectives" |
| 4 | Vision and fights: kinds, views, phases, zoom, areas, cells table | L5 | `flows.spec.ts` map tests (2); `spec.spec.ts` Vision tests (2); `part-b.spec.ts` Vision tests (3); `grep -n RIFT_AREAS src/components/map` gives a hit |
| 5 | Economy with recharts | T0, L6 | `part-b.spec.ts` "surfaced fields"; `grep recharts package.json` gives a hit |
| 6 | Accuracy content | T0, L9 | New L9 test for the heading and the chart with `x/n`; `pages.spec.ts` accuracy |
| 7 | Start "more on their draft" | T0, L1 | `spec.spec.ts` judge question 1 (3 tests); `part-b.spec.ts` "Start:" tests (2) |
| 8 | Head to head `gone` chips | T0, L7 | `spec.spec.ts` "Head to head"; new L7 test for `gone` |
| 9 | Report champion tray, list block, Draft plan board, lineup with flags, inverted `rp-opimg` | L8a, L8b | `report.spec.ts` (all, with the board config "Draft plan", "Our bans", "Our picks"); `report-print.spec.ts` |
| 10 | Champion art from Data Dragon, CDN `16.24.1`, one splash per screen | S3 (move), L2 | `grep -n "16.24.1" src/components/shared/champion-icon.tsx`; new L2 test: at most one splash or HeadArt splash on the Draft board |
| 11 | Fallback-window note | T0 (`scope.window`), S6b | S6b unit test; L1 test that rewrites `scope.window` in the API answer with `page.route` and expects the note |
| 12 | Game filter and click to filter | S6b, L1 | `spec.spec.ts` "judge question 2: the game-in-series filter", "filters: a game place with no games is greyed"; `part-b.spec.ts` "click to filter" (2) |
| 13 | `confident()` gate | S6a | Unit test (S6a); `part-b.spec.ts` "every 'What we're sure of' card carries 30% or more of 10 or more games" |
| 14 | Pixel map with snow | S5b keeps; S4 stacks the grain | `grep -n "SNOW = true"`; G4 z-index check |
| 15 | Default team on first visit | Changed by 02-diff §8.1 #3: saved team, else `/teams` | Ported `n-nav.spec.ts` "with no team and none saved, / opens the team list" and "with a saved team, / and an old page link open that team" (C2) |
| 16 | Team dialog for switching | S5b (`teams/team-dialog.tsx`), L2 (Us and Them fields) | `start.spec.ts` "the sidebar team card opens the same dialog" (rewritten in E1); `fixes.spec.ts` "the team search box takes focus" |
| 17 | First-visit dialog | Retired by 02-diff §8.1 #3, replaced by `/teams` | E1 replacement test; `grep -rn team-dialog-seen src` gives no hits |
| 18 | Legal notices and data cut | S5b (`/terms`, `notices.ts`), L8b (sheet) | E1 "/terms carries the Riot notice, the licence line, the credit and the data cut"; `report.spec.ts` "sheet prints with its colours and the notices" |
| 19 | `draftbook-own-team` migration | S5b (`lib/teams/my-team.ts`) | Unit test; `draft.spec.ts` "the older own-team key moves to my-team once" |
| 20 | TeamCard on phones | S5b (drawer) | `start.spec.ts` team card test at 375 px, rewritten in E1 to open the drawer |
| 21 | Redirects `/brief`, `/reference`, `/summary` | S5a (`$` splat) | `start-overview.spec.ts` redirect tests (rewritten in E1) |
| 22 | "Reset all" with `confirm()`, `report-templates:lol` | L8a | `report.spec.ts` "checklist: ... gone after reset"; L8a seed test |
|  | Player flags from `/api/players`, Russia and Belarus hidden | L3 | Unit test on `flags.ts`; new L3 test: no `ru` or `by` flag on Players |

Storage keys (02-diff §3):

| Key | Kept by | Proof |
| -- | -- | -- |
| `theme` | S5b theme store | `fixes.spec.ts` "blocked storage: the page still gets a theme" |
| `my-team` (slug or `none`) | S5b | ported `n-vs.spec.ts` "a remembered team refills vs ... and my-team keeps its key" (C2) |
| `report-sheet-theme` | L8b | `report.spec.ts` "<theme> sheet prints with its colours" |
| `report-draft:lol:<team>:<opponent or none>:<window>` | L8a | L8a seed test, with and without an opponent; unit test on `draftKey` |
| `report-templates:lol` | L8a | L8a seed test |
| `intro-seen` | S5b (`lib/app/intro-seen.ts`) | `flows.spec.ts` intro tests |
| `team-dialog-seen` | retired in S5b | grep gives no hits; C5 drops it from capture |
| `draftbook-own-team` | S5b migration | row 19 |
| `team` (new) | S5a | S5b acceptance; ported `n-nav.spec.ts` "the last team is saved once its page has opened" |

## 10. Approved visual changes

Visual reviewers: these are intended. Do not report them as bugs.

1. Grain over the pixel map, strength 0.05 dark and 0.1 light, hidden in print.
1. Row stripe `bg-stripe`, built from LoL's `--muted`.
1. Team badges (shape and tag on `--badge-*` or the API colour). No team logos.
1. Card drop shadow in light only: `rgb(var(--shadow-ink) / 100%) 5px 5px 20px -5px`. No card shadow in dark. Light `--shadow-1` is none.
1. Cards have a top border only (`1px 0 0`).
1. Radii: chips 999 px (pill chips), small and medium 8 px, large 12 px.
1. Mono headings and labels with -0.04em tracking. The report paper keeps Inter.
1. Body text 14 px with 1.45 line height.
1. Page heading 35 px on phones and 56 px on desktop, with the animated heading words, the Horizon line, HeadArt with its mask, the `{ name, league }` team line and TeamKpis. Horizon and the mask are approved under 02-diff §8.1 #8 and #12, against the "no decorative strips" line in `frontend/AGENTS.md`.
1. Sidebar 252 px with `nav-on`. The glide marker is gone.
1. A phone drawer replaces the tab row. The TeamCard sits in the drawer.
1. The footer holds links only (About, Privacy, Terms). The notices are on `/terms` and on the report sheet.
1. Skeletons pulse on `bg-track` with `late-in`. The page skeleton is 520 px tall.
1. Thin scrollbars and the PageScrollbar.
1. Cards reveal on scroll. This is the user's exception to `rules.md` §5.
1. Val's motion classes. The `motion` library and `MotionConfig` are removed, against the library advice in `rules.md` §5. Reduced motion is handled in CSS.
1. Print adds top margin boxes.
1. Table cell padding from Val's `Table`.
1. Filters: a "Filters N" button, a quick bar and a searchable select (cmdk).
1. A first visit with no saved team lands on `/teams`. No dialog opens by itself.
1. Val's error screens: the API banner and "Team not found".
1. `.lift` tiles respond to hover with a translate, a border colour and a background colour, not a shadow.
1. Val's intro.

## 11. Working rules for lanes

- **Worktree:**
  - `git worktree add ../wt-<task> -b refactor/<task> origin/refactor/lol-frontend`, after a `git fetch`.
  - Link dependencies: `New-Item -ItemType Junction -Path ..\wt-<task>\frontend\node_modules -Target ..\wt-lol-frontend\frontend\node_modules`. Do this only when `package.json` equals the head's. Otherwise run `npm ci` in the worktree.
  - The junction shares the Vite cache and the `tsbuildinfo` file. If `tsc` reports a stale error, run `npx tsc -b --force`.
- **Branch and merge:**
  - Branch `refactor/<task>`. PR into `refactor/lol-frontend`. Never into `main`, never a commit on `main`.
  - Rebase on the latest head and wait for green CI. Then squash merge.
- **Commits:** `type(scope): summary`, for example `refactor(draft): rebuild the Draft board on the page kit`. No Claude attribution in commits or PRs. No code comments.
- **Junie review:**
  - Every PR gets a read-only Junie Lite review and one short row in `docs/jetbrains.md`: date, who, tool, task, what it did (1 or 2 sentences), result, evidence.
  - On a rebase conflict in that file, keep both rows.
  - Tick the tools used in the PR template.
- **Route tree:**
  - Only S5a, S5b and C3 commit `routeTree.gen.ts`.
  - Everywhere else, run `git checkout -- frontend/src/routeTree.gen.ts` before a commit. CRLF churn shows it as changed.
  - After a rebase or a route change, run `npx vite build` first, because `npm run build` runs `tsc -b` before Vite regenerates the tree. On a conflict, take either side and run `npx vite build`, then `npm run build`.
- **Files and limits:**
  - Scratch files go in the session scratchpad: logs, e2e output, Junie output, PR drafts, screenshots. Never in the Hackathon root or in git.
  - At most 10 tasks at once. Agents, servers, Vite, e2e, Junie and watchers all count. Stop idle servers first. One e2e suite at a time on the machine. The full suite runs only before a PR.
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
| Lane agents | 4 |
| Lane Vite servers | up to 4 |
| API server | 1 |
| One e2e run or one Junie review | 1 |
| Total | 10 |

## 13. Risk register

| # | Risk | Mitigation |
| -- | -- | -- |
| 1 | T0 removes a feature without a compile error (a hidden branch, a field that became optional). | T0 writes the casualty list. The full e2e suite gives E0. §9 is walked row by row at T0 and again at V1. |
| 2 | Saved report drafts or templates stop loading (`none` against an empty string in `draftKey`). | L8a seed test with old-format keys, with and without an opponent. A unit test on `draftKey`. |
| 3 | Old links and bookmarks break (`?team=`, `opponent`, `/brief`). | One `$` splat with a tested map (§8c). The S5a acceptance prints every before and after pair. C1 unit-tests the map. C2 ports `n-nav` and `n-vs`. |
| 4 | Lanes collide on shared files or the route tree. | `components/legacy/` keeps old and new parts apart. Each lane has a file list. Shared part owners keep props stable. The route tree is committed by three tasks only. Junie rows: keep both. |
| 5 | Color drift: a Val literal or a palette class slips in. | G2 and G3 run on every PR that touches styles or components. Allowed new values are listed in the script. |
| 6 | Val's VALORANT map files overwrite LoL's map explorer, heat layer or zoom. | S3 puts LoL's files under `components/map/` first. L5 owns them. A grep for `minimap`, `agent` and `spike` in `components/map` must give no hits. Nobody copies Val's `map/` folder. |
| 7 | The machine runs out of slots or memory (agents, Vite, e2e, Junie). | 4 lanes at once. Vite only while checking. One e2e suite at a time. Stop idle servers. |
| 8 | S2 and S3 make rebase pain for any open branch. | Nothing else is in flight during S1 to S4. They are serial and merge in a row. |

Also considered: the scratchpad database can vanish on a reboot (rebuild steps in §12). Val's size warnings may flood lint output (they are warnings; lanes keep their own files clean).
