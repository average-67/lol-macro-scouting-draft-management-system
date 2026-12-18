# 01. Val frontend analysis

Source: `val-tactical-scouting-utility-placement-operator-profiler`, `frontend/`, analysed at `47187e2b` and re-pinned to `origin/main` @ `7549fe08` (the three commits in between change only `frontend/AGENTS.md`, `e2e/SPEC.md` and three e2e specs; `src/` is identical).

Three agents read the code in parallel, one slice each. Paths are relative to Val's `frontend/` unless they start with the repo root.

## Tech stack, build and tests

Source: `C:/Users/FSOS/Desktop/Hackathon/wt-val-src/frontend` (commit 47187e2b). Paths below are relative to `frontend/` unless they start with `../`.

### package.json (`package.json`)

ESM (`"type": "module"`), private, name `frontend`. Versions are the declared ranges.

| Purpose | Package | Range |
| -- | -- | -- |
| Framework | react, react-dom | ^19.3.1 |
| Framework types | @types/react, @types/react-dom | ^19.3.0 |
| Router | @tanstack/react-router | ^1.170.46 |
| Router plugin (dev) | @tanstack/router-plugin | ^1.169.0 |
| Data | @tanstack/react-query | ^5.108.4 |
| Client state | zustand | ^5.1.0 |
| API codegen (dev) | orval | ^8.50.0 |
| UI kit | radix-ui (single umbrella package) | ^1.8.1 |
| UI kit | shadcn (CLI, listed as a runtime dependency) | ^4.23.1 |
| UI kit | cmdk | ^1.1.1 |
| UI kit | lucide-react | ^1.83.0 |
| UI helper | cn | ^0.5.2 |
| Styling | tailwindcss, @tailwindcss/vite | ^4.3.5 |
| Styling | tw-animate-css | ^1.4.0 |
| Fonts | @fontsource-variable/inter, @fontsource-variable/jetbrains-mono | ^5.3.1 |
| Drag and drop | @dnd-kit/core ^6.3.1, @dnd-kit/sortable ^10.0.0, @dnd-kit/utilities ^3.2.2 | |
| Charts | none. No recharts or chart library in package.json (maps and bars are hand-built) | |
| Build (dev) | vite ^8.4.0, @vitejs/plugin-react ^6.3.0, typescript ~7.0.2, @types/node ^26.6.6 | |
| Lint and format (dev) | oxlint ^1.94.0, oxfmt 0.83.0 (pinned exact) | |
| Unit test (dev) | vitest ^5.1.2, jsdom ^29.1.1, @testing-library/react ^16.3.3, @testing-library/dom ^10.4.2 | |
| E2E (dev) | @playwright/test ^1.66.0, @axe-core/playwright ^4.14.1 | |

Scripts:

| Script | Command |
| -- | -- |
| dev | `vite` |
| build | `tsc -b && vite build` |
| lint | `oxlint` |
| format / format:check | `oxfmt` / `oxfmt --check` |
| preview | `vite preview` |
| api | `orval` |
| test | `vitest run --passWithNoTests` |
| e2e | `playwright test` |
| e2e:visual | `playwright test -c playwright.baseline.config.ts` |

### Build config

- `vite.config.ts`: plugins in order `tanstackRouter({ target: 'react', autoCodeSplitting: true })`, `react()`, `tailwindcss()` (the Tailwind v4 Vite plugin, no tailwind.config file; `components.json` has `"config": ""`). Alias `@` to `./src`. Dev proxy `/api` to `http://localhost:8200`. The vitest config lives in the same file under `test`.
- Router plugin writes `src/routeTree.gen.ts` (file routes in `src/routes/`); never edited by hand (`AGENTS.md`).
- `tsconfig.json`: solution file, `files: []`, references `tsconfig.app.json` and `tsconfig.node.json`, repeats `paths` `@/*` to `./src/*`.
- `tsconfig.app.json` (includes `src` and `tests`): target es2023, lib ES2023 + DOM, module esnext, moduleResolution bundler, `types: ["vite/client"]`, jsx react-jsx, noEmit, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `allowImportingTsExtensions`, `allowArbitraryExtensions`, `moduleDetection: force`, skipLibCheck, paths `@/*`. There is no `"strict": true` flag in this file or in `tsconfig.json`; strictness comes only from the flags listed.
- `tsconfig.node.json` (includes `vite.config.ts` only): same flag set, module nodenext, types node.
- `orval.config.ts`: one target `api`. Input `../contract/openapi.json`. Output `src/api/generated.ts`, `client: 'react-query'`, `mode: 'single'`. No overrides, no custom mutator, no baseUrl; requests use the default fetch client with relative `/api/...` URLs, which the Vite proxy serves. Generated file is excluded from format.
- `components.json`: shadcn style `radix-nova`, rsc false, tsx, tailwind css `src/styles/index.css`, baseColor neutral, cssVariables true, no prefix, iconLibrary lucide. Aliases: components `@/components`, utils `@/lib/utils`, ui `@/components/ui`, lib `@/lib`, hooks `@/hooks`. menuColor default, menuAccent subtle.
- `index.html`: `<html lang="en" data-game="val">`, title `Roundbook`, viewport meta, favicon `/favicon.png`. No font `<link>` tags; fonts come from the fontsource packages (imported in CSS/JS, not in index.html). Inline head script sets `document.documentElement.dataset.theme` from `localStorage.theme` (try/catch for blocked storage), else `prefers-color-scheme: light` gives `light`, otherwise `dark`. Entry `/src/main.tsx`, mount `#root`.
- `public/`: `bg-map.png`, `favicon.png`, `flags/`, `logo-val.png`, `logo-val-light.png`, `val/` (Riot public catalog images).

### Lint and format

- `.oxlintrc.json`: plugins react, typescript, oxc. Errors: `react/rules-of-hooks`. Warnings: `react/only-export-components` (allowConstantExport), `max-lines` 400 (skip blanks), `max-lines-per-function` 150, `max-statements` 30, `complexity` 20, `max-depth` 4, `max-params` 4, `max-nested-callbacks` 4. Overrides with `no-restricted-imports` as error:
  - `src/lib/**` may not import `@/hooks/**`, `@/components/**`, or `use*` names from `@/api/generated`, `@tanstack/react-query`, `@tanstack/react-router`.
  - `src/hooks/**` may not import components.
  - `e2e/**` and `**/*.test.ts(x)` have all size and complexity rules off.
- `.oxfmtrc.json`: `semi: false`, `singleQuote: true`; ignores `src/api/generated.ts`, `src/routeTree.gen.ts`, `**/*.md`, `**/*.css`.
- `.gitignore`: `test-results/`, `playwright-report/`, `e2e-baseline/` (visual baselines are never committed).
- Vale: no `.vale*` directory or config exists in the repo at this commit (`../` root checked). Copy rules are in `../rules.md`; the humanizer skill is the only Vale reference and its config is not in the repo.
- Repo hooks (`../prek.toml`): frontend hooks are `oxfmt` (`npm --prefix frontend run format:check`, files `^frontend/`) and `vitest` (pre-push, `npm --prefix frontend test`). Commit messages must be conventional commits.

### Unit tests (vitest)

- Config: the `test` block in `vite.config.ts`: `environment: 'jsdom'`, `globals: true`, `exclude: ['e2e/**', 'node_modules/**']`. No `setupFiles`, no setup or stub file, no separate `vitest.config`. Tests import from `vitest` explicitly and from `@/`.
- Mocking: `vi.mock` or `vi.fn` appears in tests such as `tests/components/errors/error-notice.test.tsx`, `tests/components/overview/overview-body.test.tsx`, `tests/components/teams/need-opponent.test.tsx`, `tests/hooks/page-scope.test.ts`, `tests/hooks/use-stagger.test.tsx`, backdrop `engine.test.ts`, `contour.test.ts`.
- Layout mirrors `src/`. 44 test files:

| Folder | Files | Covers |
| -- | -- | -- |
| `tests/components/app` | 4 | backdrop engine, contour and numbers scenes, intro |
| `tests/components/errors`, `filters`, `map`, `overview`, `shared`, `teams` | 1, 2, 1, 1, 1, 1 | error notice, filter panel and window fields, map legend, overview body, hint, need-opponent |
| `tests/hooks` | 4 | page-scope, use-pin, use-stagger, utility-view |
| `tests/lib/app` | 4 | konami, leave, page-thumb, reveal |
| `tests/lib/game` | 4 | agents, flags, val-assets, weapons |
| `tests/lib/map` | 3 | label-layout, layer, utility-marks |
| `tests/lib/nav` | 3 | nav, page-search, window |
| `tests/lib/query` | 2 | api, query |
| `tests/lib/report` | 1 | report-store |
| `tests/lib/stats` | 7 | buys, rate, role-share, site-read, start-cards, totals, veto |
| `tests/lib/teams` | 2 | my-team, team-tag |
| `tests/lib/text` | 3 | format, history-text, matchup-text |

Subtotals: components 11, hooks 4, lib 29. Total 44 files (counted from `find tests -type f`).

### Playwright

Two configs. Both need a running app and a running API; Playwright has no `webServer` entry in either config.

| Item | `playwright.config.ts` | `playwright.baseline.config.ts` |
| -- | -- | -- |
| testDir | `./e2e` | inherited |
| Selection | ignores `baseline.spec.ts` | `testMatch: 'baseline.spec.ts'`, ignore list emptied |
| baseURL | `E2E_BASE_URL` or `http://localhost:5174` | inherited |
| workers / retries | 1 / 0 | inherited |
| timeouts | test 60 s, expect 10 s | inherited |
| reporter | list | inherited |
| globalSetup | `./e2e/global-setup.ts` | inherited |
| use | `reducedMotion: 'reduce'`; Chrome at `CHROME` env or `/usr/bin/google-chrome-stable` (system Chrome, no bundled browser) | same, plus launch args `--disable-checker-imaging --disable-gpu --disable-gpu-rasterization --force-color-profile=srgb --disable-lcd-text` |
| Snapshots | none | `snapshotPathTemplate: '{testDir}/../e2e-baseline/{arg}{ext}'` (folder is gitignored) |
| projects | none (single default) | none |

- Viewports are set inside specs, not in config: `e2e/helpers.ts` `VIEWPORTS` = 1440x900 and 390x844; `THEMES` = dark, light; `baseline.spec.ts` uses widths 375, 768, 1440 and both themes, with frozen dates (`INSTALL`, `PAUSE`) and a 5 s settle.
- Data: live backend, not mocks. `e2e/fixtures.ts` extends `page` to route every `/api/` request: non-GET passes through; GET goes to the real API once, retries up to 6 times with 5 s waits on HTTP 429, and caches any answer below 400 in a module-level Map keyed by URL, replaying it for later tests. The API is expected at the Vite proxy target (`localhost:8200`, `uv run val-scout serve` per `AGENTS.md`). The dev server for e2e is expected at 5174 (not started by the config; `npm run dev` defaults to Vite's own port, so the e2e port is set externally).
- Global setup: `e2e/global-setup.ts` deletes the API-call log file `CALLS` (`<tmpdir>/e2e-api-calls-<port|default>.txt`). `helpers.ts` `watch(page)` appends every `/api/` request there and collects console errors and page exceptions; `z-api-coverage.spec.ts` reads it.
- Shared files: `e2e/app.ts` (`APP`: name Roundbook, team `cloud9`, opponent `sentinels`, 15 routes, 3 redirects, tool names), `helpers.ts` (`open`, `openFilters`, `setTheme`, `watch`, axe via `@axe-core/playwright`), `fixtures.ts`, `SPEC.md` (hackathon spec matrix, each row tied to a `spec.spec.ts` test).
- Hard-coded Valorant team names (`cloud9`, `sentinels`), `/teams/<team>` URLs and Roundbook strings run through specs, so a port needs a rewritten `APP`.

### E2E specs (`e2e/`, 33 files, 3,891 lines with helpers)

| Spec | Purpose |
| -- | -- |
| `a-map.spec.ts` | Spots map keyboard (one tab stop, arrows, Escape unpin), pin by row, side filter on verdict and KPIs |
| `b-start.spec.ts` | Start page wording: loading states, privacy-floor "hidden" totals, answer sentences and their sample ranges |
| `backdrop.spec.ts` | Konami code toggles backdrop, ignored inside search inputs, with and without reduced motion |
| `baseline.spec.ts` | Visual screenshots per route, 3 widths, 2 themes (only via `e2e:visual`) |
| `c-matchup.spec.ts` | Head to head with self-match and Last N window, side by side spots |
| `c-report.spec.ts` | Report editor: autosave, blocked storage notice, templates undo, outline and tile drag and drop (mouse and keyboard) |
| `c-veto.spec.ts` | Veto copy names first-ban team; no-record teams get a not-recorded message |
| `e-backdrop.spec.ts` | Backdrop resolution cap and no frames when idle |
| `e-focus.spec.ts` | Focus ring on team list and filter search, per theme and size |
| `fix-review.spec.ts` | Review fixes: request carries window and map, map picker counts, team switch resets filters, bad `?window=`, veto reset |
| `fixes.spec.ts` | Opponent clear sticks, Start links carry window, new team shows loading, report sheet head, blocked storage theme, search focus |
| `flows.spec.ts` | Sidebar nav keeps window in URL, team list, each filter changes URL and API request, map tooltip and pin, report editor draft, intro |
| `m-p8.spec.ts` | Pages ask overview without waiting for the team list |
| `m-tap.spec.ts` | 44 px tap targets on not-found, error notice, Start links |
| `n-nav.spec.ts` | Canonical team paths, old-link redirects with filters, saved-team behaviour on `/` |
| `n-vs.spec.ts` | `?opponent=` to `?vs=` migration, API still gets `opponent=`, report draft key lookups |
| `n-window.spec.ts` | Window in URL per page, default windows, report waits for team window |
| `operator.spec.ts` | Operator weapon switch, thin weapon empty state, cut with too few rounds, greyed maps |
| `pages.spec.ts` | Per route and viewport and theme: loads clean, sample beside every percentage, axe no serious issue |
| `part-b.spec.ts` | Click to filter (ability, side, agent, player chips), utility table layout, empty map card |
| `r-report.spec.ts` | Report names maps excluded by the privacy floor |
| `report-print.spec.ts` | Sheet prints on 1 to 3 A4 pages, compact cover, screen width equals print width |
| `report.spec.ts` | Checklist, planning board (search, arrows, drag, 390 px keyboard), keyboard drag live region, data tiles, pool tray |
| `s-b11.spec.ts` | Team picker search focus ring |
| `s-p7.spec.ts` | Each page asks `/filters` once per window |
| `spec.spec.ts` | Hackathon spec proof: judge sentences, utility order, utility verdict and heat map, utility filters (agent etc.) |
| `start-overview.spec.ts` | Old address redirects, Start leads with 0 to 3 findings with x/n, default window, "Not enough data yet" block, nav names |
| `start.spec.ts` | Start team card and picker, filter bar parity with Head to head, axe, tile heights, Match report opponent list |
| `wf-buys.spec.ts` | Round results by buy renders x/n cells at both viewports |
| `wf-history.spec.ts` | Overview series list and map filter; matchup chance and meetings |
| `wf-reads.spec.ts` | Habits flags carry x/n; Spots site read |
| `wf-veto.spec.ts` | Veto protect and replay counts as x/n; protect asks for your team |
| `z-api-coverage.spec.ts` | Every endpoint in the contract is called by some page (reads the call log) |

### CI (`../.github/workflows/`)

| Workflow, job | Trigger | Frontend steps |
| -- | -- | -- |
| `ci.yml` job `frontend-test` | pull_request, push to main | ubuntu-latest, working dir `frontend`; `actions/setup-node@v7` node 24 with npm cache on `frontend/package-lock.json`; `npm ci`; `npm run format:check`; `npm run lint`; `npm run build`; `npm test`. Any failure fails the job. |
| `ci.yml` job `checks` | same | `uv sync --locked`, `prek run --all-files` with `SKIP=no-commit-to-branch,oxfmt` (oxfmt is skipped here because `frontend-test` runs it), PR title must be a conventional commit |
| `ci.yml` job `backend-test` | same | no frontend steps except `val-scout openapi --check` (contract matches backend) |
| `code_quality.yml` (Qodana) | PR, push main, manual | JetBrains Qodana action; per project memory the frontend Qodana was dropped, so it does not gate frontend code |

- Playwright e2e does not run in CI (comment in `ci.yml`: "e2e runs locally"). Vitest runs in CI and on pre-push. `npm run build` includes `tsc -b`, so type errors gate CI. Concurrency group cancels in-progress runs per ref; permissions are `contents: read`.

## Structure, routing, state, API and features

Source: `wt-val-src/frontend` at 47187e2b (app name "Roundbook"). Paths below are relative to `frontend/` unless stated. 162 files under `src/`. Stack: Vite 8, React 19, TanStack Router (file routes, `autoCodeSplitting`) and Query v5, Tailwind 4, shadcn (radix-nova, hand-written parts, no cva), zustand 5, cmdk, dnd-kit, orval 8, oxlint/oxfmt, vitest, Playwright. Sibling LoL app is called "Draftbook" (`src/routes/about.tsx`); the code already has `data-game="val|lol"` theming hooks (`index.html`, `src/styles/index.css:139,167`, `src/components/report/report-editor.css`).

### 1. Folder tree of src

| Folder | Files | Purpose and key files |
|---|---|---|
| `src/` | 2 | `main.tsx` (entry: query client, router, providers), `routeTree.gen.ts` (generated, never edited) |
| `api/` | 1 | `generated.ts` (orval output, about 6200 lines: types, fetchers, `useX`, `getXQueryOptions`, `getXQueryKey`, `getXUrl`) |
| `routes/` | 20 | One file per route, see section 2 |
| `styles/` | 2 | `index.css` (tokens, themes, `[data-theme]`, `[data-game]`), `motion.css` |
| `hooks/` | 11 | Hooks that read router or API: `use-teams.ts` (team list, route team, page search, scouting), `page-scope.ts` (window, "your team" availability, page map), `utility-view.ts`, `use-start.ts`, `use-weapon-rounds.ts`, `use-no-map.ts`, `use-pin.ts`, `use-top.tsx`, `use-stagger.ts`, `use-media.ts`, `use-konami.ts` |
| `lib/` | 1 | `utils.ts` (`cn` only, for shadcn) |
| `lib/query/` | 3 | `query.ts` (`ScoutClient`, `isApi`, `staleUnlessOk`, `teamsOf`, `withoutUnset`), `api.ts` (`ok`, `errorOf`), `load-teams.ts` (`loadTeams`, `TeamListFailed`) |
| `lib/nav/` | 3 | `nav.ts` (page names, FEATURED/NAV/TABS/UNSCOUTED, `teamTarget`, `chooseTarget`, `pageOf`), `page-search.ts` (`PageSearch` type, per-key readers, `pageSearch(...)`, `renameOpponent`, `dropTeam`), `window.ts` (window labels and parsing) |
| `lib/stats/` | 9 | Pure stat helpers: `rate.ts`, `totals.ts`, `buys.ts`, `habits.ts`, `flags.ts`, `role-share.ts`, `site-read.ts`, `start-cards.ts`, `veto.ts` |
| `lib/game/` | 6 | Game entities and images: `agents.ts`, `weapons.ts`, `flags.ts`, `head-maps.ts`, `val-assets.ts`, `player-countries.json` |
| `lib/map/` | 3 | Minimap layers: `layer.ts`, `label-layout.ts`, `utility-marks.ts` |
| `lib/teams/` | 6 | `saved-team.ts`, `my-team.ts` (store), `team-info.ts` + `team-info.json`, `team-option.ts`, `team-tag.ts` |
| `lib/text/` | 4 | `format.ts`, `notices.ts` (Riot, GRID, licence text), `history-text.ts`, `matchup-text.ts` |
| `lib/app/` | 7 | `theme.ts` (zustand), `intro-seen.ts`, `konami.ts`, `leave.ts`, `page-thumb.ts`, `random.ts`, `reveal.ts` |
| `lib/report/` | 1 | `report-store.ts` (draft, templates, sheet theme, edit mode) |
| `components/ui/` | 10 | shadcn: button, card, collapsible, command, sheet, sidebar, skeleton, table, toggle-group, toggle |
| `components/app/` | 5 | `shell.tsx`, `team-layout.tsx`, `intro.tsx`, `theme-toggle.tsx`, `page-scrollbar.tsx` |
| `components/app/backdrop/` (+`scenes/`) | 4 + 2 | Canvas backdrop: `backdrop.tsx`, `engine.ts`, `scene.ts`, `store.ts`, scenes `contour.ts`, `numbers.ts` |
| `components/errors/` | 4 | `api-down.tsx` (banner + store + `TeamLayoutError`), `not-found.tsx` (`NotFound`, `TeamNotFound`, `RouteError`), `error-notice.tsx`, `error-copy.ts` (code to message map) |
| `components/filters/` | 4 | `filter-panel.tsx`, `page-filters.tsx`, `select.tsx` (cmdk based), `window-fields.tsx` |
| `components/page-head/` | 6 | `page-head.tsx` (`PageHead`, `scopeOf`, `Status`), `heading.tsx`, `heading-state.ts`, `head-art.tsx`, `horizon.tsx`, `team-kpis.tsx` |
| `components/shared/` | 11 | `layout.tsx` (`Block`, `Verdict`, `Note`, `Seg`, `Grid2`, `KpiStrip`), `rate.tsx`, `section.tsx`, `bars.tsx`, `viz.tsx`, `hint.tsx`, `icons.tsx`, `agent-icon.tsx`, `map-image.tsx`, `player-flag.tsx`, `counter-lines.tsx` |
| `components/start/` | 5 | `start-blocks.tsx`, `start-tiles.tsx`, `answers.tsx`, `feature-tile.tsx`, `no-map.ts` |
| `components/overview/` | 2 | `overview-body.tsx`, `buy-results.tsx` |
| `components/report/` | 10 | `report.tsx` (actions, print CSS), `sheet.tsx`, `report-editor.tsx` + `.css`, `board.tsx`, `panel.tsx`, `own-blocks.tsx`, `dnd.ts`, `page-overflow.ts`, `use-templates.ts` |
| `components/map/` | 5 | `map-view.tsx`, `heat-layer.tsx`, `map-legend.ts`, `map-zoom.tsx`, `use-map-view.ts` |
| `components/teams/` | 5 | `team-list.tsx`, `team-picker.tsx` (`OpponentField`, `useVersus`), `team-tag.tsx`, `team-badge.tsx`, `need-opponent.tsx` |
| `components/veto/` | 3 | `protect.tsx`, `replay.tsx`, `failed-note.tsx` |
| `components/history`, `matchup`, `habits`, `spots`, `about` | 2, 2, 1, 1, 1 | `history-list.tsx` + `series-row.tsx`; `head-to-head.tsx` + `win-chance.tsx`; `flags-block.tsx`; `site-read-block.tsx`; `about.tsx` |

Other folders in `frontend/`: `public/` (`val/` catalog images, `flags/`, `logo-val.png`, `logo-val-light.png`, `favicon.png`, `bg-map.png`), `tests/` (vitest, mirrors `src/`: components, hooks, lib), `e2e/` (about 37 Playwright specs plus `SPEC.md`), `components.json`, `orval.config.ts`, `.oxlintrc.json`, `.oxfmtrc.json`. API contract lives outside, at repo root `contract/openapi.json`. Refactor plans: `docs/plans/frontend-refactor.md`, `widgets-plan.md`, `design-tasks.md`.

Import rules (`AGENTS.md`, enforced by `.oxlintrc.json` `no-restricted-imports`, error level):
- `src/lib/**` never imports `@/hooks/**` or `@/components/**`, and never imports any `use*` name from `@/api/generated`, `@tanstack/react-query`, `@tanstack/react-router`.
- `src/hooks/**` never imports components.
- Components may import from lib, hooks, api. No `index.ts` barrels (they pull page code into the entry chunk). Cross-folder imports use `@/`.
- A file used by one page lives in that page's folder; two or more pages use `shared/`.
- Lint warnings: 400 lines per file, 150 per function, 30 statements, complexity 20, depth 4, 4 params, 4 nested callbacks. `react/only-export-components` warn.
- Tests import via `@/`, path mirrors source (`src/lib/x.ts` to `tests/lib/x.test.ts`).

### 2. Routing

Setup (`src/main.tsx`): `createRouter({ routeTree, context: { queryClient }, ... })` and `<RouterProvider>` inside `<QueryClientProvider>`, with `<Backdrop/>` and `<PageScrollbar/>` as siblings outside the router. Vite plugin `tanstackRouter({ target: 'react', autoCodeSplitting: true })` generates `src/routeTree.gen.ts`. Router options:
- `parseSearch: parseSearchWith((v) => v)` and `stringifySearch: stringifySearchWith(v => typeof v === 'string' ? v : JSON.stringify(v))`. This keeps values as plain strings (no JSON coercion, so `window=2025` stays the string `"2025"`; the `window` reader also accepts numbers).
- `scrollRestoration`: returns true only when the pathname changed (search-only changes do not restore scroll).
- `defaultNotFoundComponent: () => <NotFound tools={FEATURED}/>`, `defaultErrorComponent: RouteError`.
- Typed router registered through `declare module '@tanstack/react-router' { interface Register }`.

Root: `src/routes/__root.tsx` is `createRootRouteWithContext<{ queryClient }>()` with `component: AppShell`. No loader there.

Search validation: each route calls `validateSearch: pageSearch(...keys)` from `src/lib/nav/page-search.ts`. It builds an object by running a per-key reader over the raw search and drops invalid values (returns `undefined`, no throw). Readers: `window` (string or number to string, empty to undefined), `vs`, `against`, `map`, `player`, `agent`, `ability` (any string), `side` (`'attacker'|'defender'` only), `weapon` (must be a key of the generated `Weapon` enum and not `'operator'`; the Operator page defaults `weapon = 'operator'` itself). Multi values (player, agent) are comma-joined strings, split in `components/filters/page-filters.tsx` (`splitCsv`).

| Path | File | Search params | Loader / beforeLoad | Notes |
|---|---|---|---|---|
| `/` | `routes/index.tsx` | raw passthrough (`team?`, any) | `beforeLoad`: pick `search.team` or `getSavedTeam()`; `throw redirect(replace)` to `/teams/$team` with other search (via `dropTeam`, `renameOpponent`), or `/teams` if no team | Never renders |
| `/$` (splat) | `routes/$.tsx` | raw passthrough | `beforeLoad`: `/method` redirects to `/accuracy`; legacy `/maps/utility` to utility, `/summary` to start, `/sheet` to report; bare names in `PAGES` (`/operator`, `/spots` ...) redirect to `/teams/<team>/<page>` using `search.team` or saved team, else `/teams?from=/<page>`; anything else `throw notFound()` | Old-URL compatibility |
| `/teams/` | `routes/teams.index.tsx` | all 9 filter keys plus `from` (only if `/<page>` is a known page) | none | Team picker page; on pick navigates with `teamTarget(team, from, filters)` |
| `/teams/$team` | `routes/teams.$team.tsx` | none declared | `beforeLoad` (async): (1) if `opponent` in search, redirect to same path with `opponent` renamed to `vs` (only on start, matchup, veto, report); (2) on `spots` and `utility` with no `map` and no `against`, fire-and-forget `prefetchQuery(getOverviewQueryOptions(team, {window}))`; (3) `await loadTeams(queryClient)` and `throw notFound({ data: { team } })` if slug not in list | Layout route. `component: TeamLayout` (`Outlet` plus `saveTeam(team)` effect). `errorComponent: TeamLayoutError` (team-list failure shows the API-down card with Try again, else `RouteError`). `notFoundComponent`: `TeamNotFound` when `data` set, else `NotFound` |
| `/teams/$team/` | `routes/teams.$team.index.tsx` | `window, map, side, vs` | none | Start page. Window defaults to `'all'` (`hooks/use-start.ts`) |
| `/teams/$team/operator` | `teams.$team.operator.tsx` | `window, map, side, against, weapon` | none | |
| `/teams/$team/utility` | `teams.$team.utility.tsx` | `window, map, side, against, agent, player, ability` | none (prefetch in parent) | |
| `/teams/$team/spots` | `teams.$team.spots.tsx` | `window, map, side, agent, player, ability` | none (prefetch in parent) | |
| `/teams/$team/players` | `teams.$team.players.tsx` | `window, map, player, agent` | none | |
| `/teams/$team/habits` | `teams.$team.habits.tsx` | `window, map` | none | |
| `/teams/$team/overview` | `teams.$team.overview.tsx` | `window` | none | Labelled "Economy" in nav |
| `/teams/$team/veto` | `teams.$team.veto.tsx` | `window, vs` | none | |
| `/teams/$team/counters` | `teams.$team.counters.tsx` | `window` | none | |
| `/teams/$team/matchup` | `teams.$team.matchup.tsx` | `window, vs` | none | Labelled "Head to head" |
| `/teams/$team/report` | `teams.$team.report.tsx` | `window, vs` | none | Labelled "Match report" |
| `/accuracy` | `routes/accuracy.tsx` | none | none | Not team scoped |
| `/about` | `routes/about.tsx` | none | none | |
| `/privacy` | `routes/privacy.tsx` | none | none | |
| `/terms` | `routes/terms.tsx` | none | none | |

Shell nesting: `__root` (AppShell) wraps everything; `/teams/$team` adds `TeamLayout`; its children render inside `Outlet`. No pathless layout routes. All data fetching happens in components with hooks; the only router-level data work is `loadTeams` and the one overview prefetch. Page transitions: `<div className="page-in">` around `Outlet` in `shell.tsx`.

Nav model (`src/lib/nav/nav.ts`): `PAGES` list of 10 team pages; `FEATURED` (Operator, Utility, Economy, Match report, starred at top of sidebar), `NAV` groups Scout (Start, Spots, Players, Habits, Map veto), Prepare (Counters, Head to head), Other (Accuracy, About), `UNSCOUTED` (shown with no team: Choose team, Accuracy, About), `TABS` (flat list, used by `PageHead` for the title). Nav links forward the current `PageSearch` (`usePageSearch`) so filters persist across pages. `teamTarget()` and `chooseTarget()` build typed link targets.

### 3. State

React Query client (`src/main.tsx`, `src/lib/query/query.ts`):
- `class ScoutClient extends QueryClient`, overriding `defaultQueryOptions` to (a) strip `undefined` params from the query key (`withoutUnset`) so `{window: undefined}` and no params share a cache entry, and (b) add a default `placeholderData` that keeps the previous data only when the new key belongs to the same team, opponent (`opponent`/`against`), and `map` (`teamsOf`). Keys without a team (`/api/reference`) compare by their non-object parts.
- Defaults: `staleTime: staleUnlessOk(5 * 60_000)` (5 min, but 0 when the cached response has `status !== 200`, because the API returns 404 and similar as resolved values, not throws), `refetchOnWindowFocus: false`, `retry: 1`, `retryDelay: 400`.
- `QueryCache.onError/onSuccess` flip a global api-down flag, only for keys starting with `/api/` (`isApi`). `MutationCache` does the same (no mutations exist in the app).
- `startReveal({ isFetching, subscribe })` (`lib/app/reveal.ts`) ties the "cards reveal" animation to the query cache.
- Query keys come straight from orval: `['/api/teams/${team}/habits', params?]`, `['/api/teams']`, `['/api/reference']`, etc. No hand-written key factory.
- The orval fetchers never throw on HTTP errors: they return `{ data, status, headers }`. Components use `ok(res)` (returns data only when status 200) and `errorOf(res)` (returns `{code, params}` of a non-200) from `lib/query/api.ts`. So `isError` is only true for network failure or non-JSON.

Zustand stores (zustand 5, `create`):

| Store | File | Fields | Persistence |
|---|---|---|---|
| `useTheme` | `lib/app/theme.ts` | `theme: 'dark'|'light'`, `setTheme` (sets `documentElement.dataset.theme`) | `localStorage['theme']`; read first by inline script in `index.html` (falls back to `prefers-color-scheme`); a MutationObserver syncs store from the attribute |
| `useBackdrop` | `components/app/backdrop/store.ts` | `scene: 'contour'|'numbers'`, `toggle` | none; toggled by the Konami code (`hooks/use-konami.ts`) |
| `useEditMode` | `lib/report/report-store.ts` | `editing`, `set` | none |
| `useSheetTheme` | `lib/report/report-store.ts` | `theme: 'light'|'dark'` (printed sheet), `set` | `localStorage['report-sheet-theme']` |

Non-zustand stores and contexts:
- `lib/teams/my-team.ts`: `useMyTeam()` via `useSyncExternalStore` over `localStorage['my-team']` with in-memory fallback; `rememberMyTeam(slug)`; sentinel `NOT_IN_DATA = 'none'`. This is "your team" used as the opponent default.
- `components/errors/api-down.tsx`: module-level `down` boolean plus listener set, read with `useSyncExternalStore`.
- `components/page-head/heading-state.ts`: module variables for last heading and team (animation continuity).
- Contexts: `Portal` (`filters/filter-panel.tsx`), `InTip` (`shared/hint.tsx`), `Gaps` (`start/start-blocks.tsx`, collects "empty reason" entries via `useGap`), report editor `EditorCtx, SectionCtx, OrderCtx, ListCtx` (`report/dnd.ts`).

Storage keys:

| Key | Store | Written by |
|---|---|---|
| `theme` | localStorage | `lib/app/theme.ts` |
| `team` | localStorage | `lib/teams/saved-team.ts` (last scouted team; written by `TeamLayout`; read by `/`, `/$`, shell nav) |
| `my-team` | localStorage | `lib/teams/my-team.ts` |
| `report-sheet-theme` | localStorage | `lib/report/report-store.ts` |
| `report-draft:{game}:{team}:{opponent}:{window|default}` | localStorage | `draftKey`, `loadDraft`/`saveDraft`, sanitised by `cleanDraft` on read |
| `report-templates:{game}` | localStorage | `loadTemplates`/`saveTemplates` |
| `intro-seen` | sessionStorage | `lib/app/intro-seen.ts` (`claimIntro`, skipped under reduced motion) |

All storage access is wrapped in try/catch.

URL search state: the URL is the filter state. `window`, `map`, `side`, `vs`, `against`, `player`, `agent`, `ability`, `weapon` are written with `navigate({ search })` (filter components in `components/filters/`), read with `Route.useSearch()` in pages and `useSearch({strict:false})` in shared hooks (`usePageSearch`). Other `useState` local state: selected series, hovered/pinned map spot (`hooks/use-pin.ts`, keyed by `[team, window, map, weapon, against]`), history cuts in `HistoryList`, `theirs` toggle on Spots.

Derived defaults: `useScouting()` (`hooks/use-teams.ts`) resolves the default window from `useFilterValues(team).meta.value` unless the page is Start (then `'all'`). `usePageMap()` (`hooks/page-scope.ts`) picks `search.map` or the most played/most rounds map from `useOverview` (or from `useFilterValues` opponents when `against` set). `useYourTeamOff()` decides which teams are selectable as opponent (no maps in window, or window starts with `last-`).

### 4. API layer

- Generated by `npm run api` (`orval.config.ts`): input `../contract/openapi.json`, output single file `src/api/generated.ts`, `client: 'react-query'`, `mode: 'single'`. No custom mutator: it uses plain `fetch` with relative URLs (`/api/...`), no base URL variable, no auth header, no env vars (`VITE_*` / `import.meta.env` unused anywhere).
- Dev: `vite.config.ts` proxies `/api` to `http://localhost:8200`. Production must serve the API on the same origin (or add a rewrite). API CORS origins come from backend `VAL_SCOUT_CORS_ORIGINS`; the backend may sit behind HTTP Basic (`VAL_SCOUT_PASSWORD`) and rate limits per client (`VAL_SCOUT_RATE_LIMIT`, 429 `rate_limited`).
- Per endpoint orval emits: `getXUrl`, a fetcher `x(params, options)`, `getXQueryKey`, `getXQueryOptions`, `useX(team, params, { query, fetch })` with overloads. Responses are typed unions by status, so `res.status === 200` narrows `data`. Errors typed `ErrorOut {code, params}`.
- Pages call generated hooks directly. `src/hooks/` adds composition only (`useTeamList` maps `useTeams` to `TeamOption[]`, `useScouting`, `usePageMap`, `useYourTeamOff`, `useUtilityView` wrapping `useMapsUtility`, `useWeaponRounds`, `useNoMap`).
- Endpoints (all GET, all in `generated.ts`):

| Endpoint | Hook | Params | Used by |
|---|---|---|---|
| `/api/health` | `useHealth` | none | Terms (data cut, staleTime Infinity) |
| `/api/maps` | `useMaps` | none | `filters/page-filters.tsx` map choices |
| `/api/reference` | `useReference` | none | Start, Accuracy, `matchup/win-chance.tsx` (win bands) |
| `/api/teams` | `useTeams` / `getTeamsQueryOptions` | none | `useTeamList`, `loadTeams` in route `beforeLoad` |
| `/api/teams/{team}/filters` | `useFilterValues` | `window, map` | default window, map list, teams with maps, opponents |
| `/api/teams/{team}/overview` | `useOverview` | `window` | Overview, Start, `usePageMap`, prefetch |
| `/api/teams/{team}/operator` | `useOperator` | `weapon, window, opponent, map, agent, player` | Operator, Start |
| `/api/teams/{team}/maps/operator` | `useMapsOperator` | `weapon, window, opponent, map, side` | Operator timing, Start, report sheet |
| `/api/teams/{team}/maps/utility` | `useMapsUtility` | `window, opponent, map, side, agent, ability` | Utility |
| `/api/teams/{team}/maps/site-read` | `useMapsSiteRead` | `window, map, side` | Spots `SiteReadBlock` |
| `/api/teams/{team}/spots` | `useSpots` | `window, opponent, map, side, agent, ability` | Spots, Start, Matchup |
| `/api/teams/{team}/players` | `usePlayers` | `window, map` | Players |
| `/api/teams/{team}/habits` | `useHabits` | `window, map, side` | Habits, Start |
| `/api/teams/{team}/flags` | `useFlags` | `window` | Habits `FlagsBlock` |
| `/api/teams/{team}/counters` | `useCounters` | `window, opponent` | Counters |
| `/api/teams/{team}/veto` | `useVeto` | `window` | Veto, Start tile |
| `/api/teams/{team}/veto/plan` | `useVetoPlan` | `gone[], window, ...` | Veto |
| `/api/teams/{team}/protect` | `useProtect` | `window` | Veto `Protect` |
| `/api/teams/{team}/replay` | `useReplay` | `series` | Veto `Replay` (index, then one series) |
| `/api/teams/{team}/review` | `useReview` | `series` | generated, not called anywhere in src |
| `/api/teams/{team}/matchup` | `useMatchup` | `window, opponent, ...` | Matchup |
| `/api/teams/{team}/win-chance` | `useWinChance` | `opponent, ...` | Matchup `WinChance` |
| `/api/teams/{team}/history` | `useHistory` | `window, opponent, map, agent` | `HistoryList` (Overview, Matchup) |
| `/api/teams/{team}/sheet` | `useSheet` | `window, opponent` | Report |

- Team slug is a path segment; `window` is a string (`all`, season year, event slug, `last-N`, `patches-A-B`, `season~patches-A-B`; labels built in `lib/nav/window.ts`).
- Error and empty handling: the backend sends only values and codes. `components/errors/error-copy.ts` `CODES` maps `no_games_in_window, not_recorded, window_not_found, team_not_found, invalid_opponent, map_not_found, map_required, invalid_request, not_found, method_not_allowed, rate_limited, unauthorized` to `{text, fix: 'wider'|'reset'|'retry'|'start'|'none'}`. `Status` (`page-head.tsx`) renders a 520px skeleton while pending and `ErrorNotice` for a non-200. Rates follow the `Rate {x,n,unit,hidden,low,high,thin}` contract (`shared/rate.tsx`, `lib/stats/rate.ts`): `x/n unit`, thin shows count without verdict, hidden shows "hidden: too few games to publish", n=0 shows "none in this window", never 0%.
- API-down banner: `ApiDownBanner` in `shell.tsx` main area (role alert, title "API not reachable", button "Try again" does `refetchQueries({type:'active'})`). Set true on any `/api/` query error (network or JSON failure; HTTP error statuses are resolved values so they do not trigger it), cleared on any success. `loadTeams` throws `TeamListFailed` on failure, so `/teams/$team` shows `TeamListDown` card (retry invalidates the teams key then `router.invalidate()`).
- Route error component `RouteError`: "Something went wrong on this page", Try again (`reset`), Copy details (error, stack, URL to clipboard), Go to Start.

### 5. App shell (`components/app/shell.tsx`)

- Layout: flex row. Desktop (lg) sticky left `Sidebar` 252px (brand, TeamCard, nav groups, footer with `ThemeToggle`). Below lg: sticky top header with `PhoneNav` (hamburger opens a shadcn `Sheet` drawer with the same sidebar; closes on any link click), brand, `ThemeToggle`. `main` max 1360px with `ApiDownBanner` then `Page`. Footer links: About, Privacy, Terms. Print hides sidebar, header, footer (`print:hidden`).
- Brand: logo image `/logo-val.png` / `-light.png` swapped by theme CSS classes `logo-dark`/`logo-light`, text "Roundbook", links to current team Start or `/`.
- `TeamCard`: "Scouting" label plus `TeamTag`, links to `/teams` (`chooseTarget`) keeping the current page in `from` and window in search. This is the team picker entry; the picker itself is `routes/teams.index.tsx` with `components/teams/team-list.tsx`.
- Opponent/your-team pickers: `OpponentField` (`teams/team-picker.tsx`), a `Control` select with `rememberMyTeam`; used on Report (and via filters on Veto, Matchup, Operator `against`, Utility `against`).
- `Intro` (`app/intro.tsx`): splash with logo once per session. `Backdrop`: canvas scene behind the app (contour or numbers, Konami toggles). `PageScrollbar`: custom thin scroll thumb.
- Theme toggle: `app/theme-toggle.tsx` over `useTheme`.
- Dialogs: only the mobile nav `Sheet` and the filter panel (`filters/filter-panel.tsx`, uses `ui/sheet`). No modal dialogs.
- Command palette: none. `ui/command.tsx` (cmdk) exists only as the searchable select in `filters/select.tsx`.

### 6. Feature inventory

Shared page parts used by team pages: `PageHead` (title from `TABS`, team name, scope line "N maps", art, `TeamKpis`, optional `PageFilters` fed by `filters={[...]}` keys, children slot for page controls), `Status`, `Block` (titled card with sub and aside), `Verdict` (lead lines), `Note`, `Hint` tooltips, `MapView` with `HeatLayer`/`MapLegend`/`MapZoom` for minimap heat. Filter widgets live per page via `PageFilters` (window, map, side, player, agent, ability, weapon, vs/against).

| Page | Sections and widgets | Feed |
|---|---|---|
| Start `/teams/$team/` (`routes/teams.$team.index.tsx`, `components/start/*`) | Header "Scouting {team}" with map and side filters; "What we're sure of" `SureCards` (habit cards from `lib/stats/start-cards.ts`, with empty-reason `GapList` and "Try all maps" fix); `Answers`: "Where does their utility go?" and "How does the Operator player hold?"; "Tools" tile grid (Operator, Utility, Counter, Brief, Players, Maps, Habits, Veto, Spots, Matchup tiles); `HeldStrip` "Habits that held up in later maps" with league comparison | `useOverview`, `useOperator`, `useMapsOperator`, `useHabits` (top map), `useSpots`, `useVeto`, `useReference` (tests, evaluation) |
| Operator (`routes/teams.$team.operator.tsx`) | Weapon, map, side, opponent filters; KPI and verdict for Operator holders; "Who holds it?" player table; per-map list "Which maps do they hold it on?"; "When is the holder forward?" timing with pinned map view; side/round breakdowns; weapon rounds chip counts | `useOperator`, `useMapsOperator`, `useWeaponRounds` |
| Utility (`teams.$team.utility.tsx`, `hooks/utility-view.ts`) | Map, side, agent, player, ability, opponent filters; "Where do they cast from?" heat map; "Which abilities do they use?" list | `useMapsUtility` |
| Spots (`teams.$team.spots.tsx`, `components/spots/site-read-block.tsx`) | Map, side, agent, player, ability filters; "Where do their attackers stand, and where do they plant?" site read; "Where are the repeated spots?" map; "Which abilities, and are they habits?"; "theirs" toggle | `useSpots`, `useMapsSiteRead` |
| Players (`teams.$team.players.tsx`) | Map, player, agent filters; per player rows; "Which agents does each player use?"; "Which roles do they play?" | `usePlayers` |
| Habits (`teams.$team.habits.tsx`, `habits/flags-block.tsx`) | Map filter; "Plan against these first" flags; "Where do they differ from the league?"; "Which agents do they field here?"; "Which habits carry to later games?" | `useFlags`, `useHabits`, `useOverview` (map list) |
| Economy `/overview` (`teams.$team.overview.tsx`, `components/overview/*`, `history/*`) | Subtitle "Strongest on {map}" with map art; "Which maps win rounds?"; "Which buys win rounds?"; "Round results by buy" and "Pistol, Conv., Bonus" table; "Recent matches" `HistoryList` with opponent/map/agent cuts | `useOverview`, `useHistory` |
| Map veto (`teams.$team.veto.tsx`, `components/veto/*`) | Opponent filter; "Which maps do they ban and pick?"; "What order does the veto take?"; veto plan with `gone` maps; "Which of your maps will they ban first?" (`Protect`); "How would the plan have done in a past series?" (`Replay`) | `useVeto`, `useVetoPlan`, `useProtect`, `useReplay`, `useFilterValues` |
| Counters (`teams.$team.counters.tsx`) | `Verdict` of top 3 counters; "Every counter, strongest first" list; method note | `useCounters` |
| Head to head (`teams.$team.matchup.tsx`, `components/matchup/*`) | `TeamPair` header, `useVersus` missing-team prompt (`NotInData`); win chance "Chance on one map" with reference bands; per-map spots comparison for both teams; "How do their habits compare?"; "Which maps favour whom?"; "Past meetings" history | `useMatchup`, `useWinChance`, `useSpots` x2, `useReference`, `useHistory` |
| Match report (`teams.$team.report.tsx`, `components/report/*`) | Opponent field, report actions (print, edit mode, templates, light/dark sheet toggle); `Sheet` of printable pages: Main calls, Veto and comps, Maps (their comp, our setups, the Operator); drag-and-drop editor with own blocks (note, list, map, check, board), draft per team, opponent and window in localStorage; `@page` CSS written at print time | `useSheet`, `useFilterValues`, `useMapsOperator` (per map) |
| Teams `/teams` (`routes/teams.index.tsx`) | "Choose your team": `TeamList` of every team with maps played, competition, series record | `useTeams` |
| Accuracy `/accuracy` | "Which habits held up?"; "Operator rounds across the league" | `useReference` |
| About `/about` | `AboutTeam` (app name, sibling app) | static |
| Privacy `/privacy`, Terms `/terms` | Static cards; Terms adds data cut and counts | `useHealth` (Terms) |
| 404 / errors | `NotFound` (Start plus FEATURED tool buttons), `TeamNotFound`, `RouteError`, `ApiDownBanner` | router |

Porting notes drawn from the code:
- Replace `getSavedTeam`/`team` key semantics and the `/api/teams/{team}/...` shapes with the LoL equivalents; the fetchers return `{data,status}` unions, so any new generated client should keep that shape or the `ok`/`errorOf`/`staleUnlessOk` helpers need changes.
- `ScoutClient.teamsOf` parses the team from the key path string (`/api/teams/{slug}`), so key format matters for placeholder data.
- `lib/teams/team-info.json` holds team data; `public/flags/` and `public/val/` hold images (VALORANT catalog only, no team logos per `AGENTS.md`).

## Components, design system and styling

Source: `wt-val-src/frontend` at 47187e2b (read only). Paths below are relative to `frontend/` unless noted. Counts of class usage come from grep over `src/**/*.tsx`.

Key finding for the port: the Val source already carries a two-game token layer. `index.html:2` sets `data-game="val"` on `<html>`, and `src/styles/index.css` has `[data-game="lol"]` blocks (lines 139, 208) next to `[data-game="val"]` blocks (lines 167, 237). LoL values already exist for every game token. No `design-system/` folder or `tokens.css` exists in the repo. `docs/plans/frontend-refactor.md` and `docs/plans/design-tasks.md` mention shadcn but only in plan text.

### 1. Component library

#### 1.1 shadcn-style parts (`src/components/ui/`, 10 files, 341 lines)

`components.json`: style `radix-nova`, `rsc:false`, `tsx:true`, `tailwind.config:""`, css `src/styles/index.css`, baseColor `neutral`, `cssVariables:true`, icon library `lucide`, aliases `@/components`, `@/components/ui`, `@/lib/utils`, `@/lib`, `@/hooks`.

Writing style: hand-written, one function per part, `ComponentProps<'tag'>` for props, `data-slot="..."` attributes, `cn()` from `@/lib/utils`. No `class-variance-authority` anywhere (grep for `cva` finds nothing). `button.tsx:4-17` uses plain class maps (`variants`, `sizes`) and an exported `buttonVariants()` function. Radix is imported from the single `radix-ui` package (`import { Dialog as SheetPrimitive } from 'radix-ui'`), not `@radix-ui/*`. `asChild` only in `card.tsx:5` via `Slot` from `radix-ui`. `cmdk` is used directly in `command.tsx`. Table, skeleton, sidebar and button are plain HTML elements with no Radix.

| Part | File | Props shape | Radix/lib | Pages and components using it |
|---|---|---|---|---|
| Button | `ui/button.tsx` | `ComponentProps<'button'> & {variant: default\|outline\|secondary\|ghost\|link; size: default\|touch\|icon}`, `type` defaults to `button` | none | app/shell, theme-toggle, errors/*, filters/filter-panel, history-list, report, shared/section, start-blocks, need-opponent, team-list, team-picker, routes habits, operator, utility |
| Card | `ui/card.tsx` | `ComponentProps<'div'> & {asChild?}` | `Slot` | about, errors/*, overview-body, page-head, shared/layout, shared/section, shared/viz, feature-tile, start-blocks, team-list, routes accuracy, privacy, terms, habits, matchup, operator, players, veto |
| Collapsible (+Trigger, Content) | `ui/collapsible.tsx` | passthrough of Radix props | `Collapsible` | history/series-row |
| Command (+Input, List, Empty, Item) | `ui/command.tsx` | passthrough of cmdk props | `cmdk`, lucide `Search` | filters/select |
| Sheet (+Trigger, Close, Title, Content) | `ui/sheet.tsx` | passthrough of Radix Dialog props | `Dialog` | app/shell (mobile nav) |
| Sidebar (+Header, Content, Footer, Group, GroupLabel, Menu, MenuItem, MenuButton) | `ui/sidebar.tsx` | plain element props; MenuButton takes active state via `aria-current` | none | app/shell |
| Skeleton | `ui/skeleton.tsx` | `ComponentProps<'div'>` | none | flags-block, history-list, win-chance, page-head, site-read-block, feature-tile, start-blocks, veto/protect, veto/replay, routes matchup, report, veto |
| Table (+Header, Body, Row, Head, Cell) | `ui/table.tsx` | plain element props | none | buy-results, overview-body, shared/viz, routes accuracy, habits, matchup, players, spots, utility, veto |
| ToggleGroup (+Item) | `ui/toggle-group.tsx` | `Omit<ToggleGroupMultipleProps,'type'>` | `ToggleGroup` | filters/select, map-zoom, report, shared/layout |
| Toggle | `ui/toggle.tsx` | Radix `Toggle.Root` props | `Toggle` | filters/select |

Not present: Dialog, Popover, Tooltip, Select, Input, Badge, Tabs, Separator parts. Popover is imported straight from `radix-ui` in `filters/filter-panel.tsx` (`Popover.Trigger` at line 281). Tooltips are the house `Hint`/`Tip`. A native `<dialog>` with `backdrop:bg-black/50` is in `filters/filter-panel.tsx:362`.

#### 1.2 House components (`src/components/<area>/`)

| Area | Component (file) | Props shape (short) | Used by |
|---|---|---|---|
| app shell | `AppShell` (`app/shell.tsx`) | none, route-driven; sidebar on lg, Sheet on mobile | `routes/__root.tsx` |
| app shell | `TeamLayout` (`app/team-layout.tsx`) | none | `routes/teams.$team.tsx` |
| app shell | `Intro` (`app/intro.tsx`), `PageScrollbar` (`app/page-scrollbar.tsx`), `ThemeToggle` (`app/theme-toggle.tsx`), backdrop canvas (`app/backdrop/`) | none | shell and root |
| page-head | `PageHead` (`page-head/page-head.tsx`) | `scope, title, sub, filters, abilities, required, labels, artMap, artWait, yours, children` | 16 routes (every team page, about, accuracy, privacy, terms, teams index) |
| page-head | `Heading`, `HeadArt` (`{map, wait}`), `Horizon`, `TeamKpis` (`{team, series, still}`), `Status` | small | inside PageHead |
| filters | `PageFilters` (`filters/page-filters.tsx`) | `{search, team, required, labels, abilities, yours, set}` | `teams.$team.index.tsx`, PageHead |
| filters | `FilterPanel`, `FilterChip`, `Pick`, `Select`, `Control` (`filters/filter-panel.tsx`); `Segmented`, `Dropdown`, `Options`, `Reasons` (`filters/select.tsx`); `WindowChips` (`filters/window-fields.tsx`) | `Field` objects, `chipStyle` fn | PageFilters |
| shared | `Section {title, sub, children}`, `EmptyState {what, why, remove}` (`shared/section.tsx`) | | habits, matchup, spots, utility |
| shared | `Verdict {lines, empty, image, compact}`, `KpiStrip`, `Grid2`, `Block {title, sub, children, className, aside}`, `Note`, `Seg` (`shared/layout.tsx`) | | accuracy, counters, habits, matchup, operator, players, spots, utility, veto, plus 12 components |
| shared | `Kpi {label, rate, league, leaguePct, note, baseline}`, `HeatCell {rate}`, `HeatCellLegend` (`shared/viz.tsx`) | | habits, matchup, operator, players, spots, utility, veto, overview-body |
| shared (charts) | `BarList {items, hl, onHover, onPick, refName}`, `PairBars {items, names}` (`shared/bars.tsx`) | CSS bars, not a chart lib | accuracy, habits, matchup, operator, players, overview-body, site-read-block, answers |
| shared | `Hint {tip, children, side}`, `Tip {tip, children}` (`shared/hint.tsx`) | tooltip | 6 routes and 12 components |
| shared | `AgentIcon {name, size, className}`, `SideDot`, `AbilityIcon`, `RoleIcon`, `RoleGlyph`, `WeaponImage` (`shared/icons.tsx`), `MapImage`, `PlayerFlag`, `Flag`, `RateText {rate, className, compact, tip}`, counter-lines | | most data pages |
| map | `MapView` (`map/map-view.tsx`; props `map, points, max, unit, mode, side, onSide, hover, lit, onHover, selected, ...`), `HeatLayer {points, max, radius, className}`, `HeatLegend {max, unit, ramp}` (`map/heat-layer.tsx`), `ZoomFrame`, `MapTip {fx, fy}`, `useMapZoom` (`map/map-zoom.tsx`) | canvas heat plus DOM dots | matchup, operator, spots, utility, answers |
| teams | `TeamBadge {slug, tag}` (SVG), `TeamTag {tag, slug, name, current}`, `TeamPair`, `TeamList`, `OpponentField`, `NeedOpponent` | | matchup, shell, series-row, buy-results, report, teams index |
| matchup | `HeadToHead`, `WinChance {team, opponent}` | | matchup route |
| overview / history / veto / habits / spots | `Body`, `Strongest`, `BuyResults`, `HistoryList`, `SeriesRow`, `Protect`, `Replay`, `FailedNote`, `FlagsBlock`, `SiteReadBlock` | | overview, veto, habits, spots routes |
| start | `Answers`, `TileGrid`, `FeatureTile`, `Peek`, `SureCards`, `HeldStrip`, `GapList`, ten `*Tile`s (`start/start-tiles.tsx`) | | `teams.$team.index.tsx` |
| report | `Report`, `Paper`, `Cover`, `Tiles`, `Tendencies`, `Plan`, `Sheet`, `ReportEditor`, `Board`, `Panel` (+ `report-editor.css`) | | `teams.$team.report.tsx` |
| errors | `ErrorNotice`, `ApiDownBanner`, `NotFound`, `TeamNotFound`, `RouteError` | | page-head, win-chance, habits, spots, history, team route |
| about | `AboutTeam` | | about route |

Other libraries in `package.json`: `radix-ui`, `cmdk`, `lucide-react`, `@dnd-kit/*` (report editor), `zustand`, `@tanstack/react-query`, `@tanstack/react-router`, `tailwindcss ^4.3.5`, `tw-animate-css`, `shadcn ^4.23.1` (provides `shadcn/tailwind.css`). No chart library: charts are CSS bars (`bars.tsx`), CSS heat cells (`viz.tsx`), SVG team badge, and canvas layers (`heat-layer.tsx`, `app/backdrop/`).

### 2. Styling

#### 2.1 Tailwind v4 setup (`src/styles/index.css`, 314 lines)

- `index.css:1-3` `@import "tailwindcss"; "tw-animate-css"; "shadcn/tailwind.css"`. No `tailwind.config` (`components.json:6` is empty). No `@utility` rules anywhere.
- `index.css:5-6` fonts via `@fontsource-variable/inter` and `@fontsource-variable/jetbrains-mono`.
- `index.css:8` `@custom-variant dark (&:is(.dark *));`. This is the shadcn default and is dead: nothing sets a `.dark` class, and `dark:` appears in no component (the two grep hits are a `dark` variable in `report/report.tsx:82,92`).
- `index.css:10-14` `@theme` (not inline): `--shadow-1/2/3`. Shadows use `--shadow-ink` (set only in the light blocks, lines 209 and 238).
- `index.css:15` dark mode zeroes all three shadows and sets `--lift-bg: var(--raised)`.
- `index.css:17-83` `@theme inline`: font families, color aliases, radii, type scale.

#### 2.2 CSS files

| File | Holds |
|---|---|
| `src/styles/index.css` | imports, `@theme`, `@theme inline`, `:root` tokens (85-137), `[data-game]` and `[data-theme]` blocks (139-266), logo swap (268-270), `@layer base` (272-282), `@layer components` (283-289), card style (291-294), reduced motion (296-298), print (300-314) |
| `src/styles/motion.css` (70 lines) | entry animations, scroll reveal, view transitions, intro overlay, all keyframes |
| `src/components/report/report-editor.css` (216 lines) | the `.paper` report sheet and `.ed-*` editor panel; has its own hex palette (section 4.4) |

#### 2.3 Tokens other than color

| Token | Value | Where |
|---|---|---|
| `--font-sans` | `"Inter Variable", system-ui, sans-serif` | `index.css:18` |
| `--font-mono` / `--font-heading` / `--font-label` | `"JetBrains Mono Variable"` (headings and labels use mono) | `index.css:19-21` |
| `--tracking-heading` | `-0.04em`, applied to h1-h3 | `index.css:22`, `:277-ish` base rule; `.paper` resets to Inter and `normal` |
| Type scale | caption 12/16, label 12/16, body 14/1.45, section 15/22, kpi 20/24, page 28/34, answer 32/38 | `index.css:67-81` |
| Body | `bg-background text-foreground font-sans text-body antialiased`, `tabular-nums` | base layer |
| Radius | `--radius: 0.5rem` (`:131`); `chip 999px`, `sm 8`, `md 8`, `lg 12`, `xl 12` | `index.css:63-67` |
| Shadow | `shadow-1` none, `shadow-2` four stacked layers at 5% ink, `shadow-3` five layers | `index.css:11-13`; used 30+ times as `shadow-1` or `shadow-3` |
| Spacing | Tailwind default scale, no custom spacing tokens; `Sidebar` is `w-[252px]` | |
| Grain | `--grain` SVG noise on `body::before`, opacity `--grain-strength` 0.05 dark, 0.1 light | `index.css:100-101,200`, base layer |
| Lift | `.lift` hover raises shadow, border, background (`--lift-bg`) | `index.css:286-288` |
| Cards | `.bg-card.rounded-lg` gets `border-width: 1px 0 0` and a black drop shadow globally | `index.css:291-294` |
| Scrollbar | `* { scrollbar-width: thin; scrollbar-color: var(--input) transparent }`; on fine pointers `html { scrollbar-width: none }` and a custom `PageScrollbar` component draws it | `index.css:273-274`, `app/page-scrollbar.tsx` |

#### 2.4 Motion

- Everything animated is inside `@media screen and (prefers-reduced-motion: no-preference)` (`motion.css:2-40`). A global reduce rule clamps durations to 0.01ms (`index.css:296-298`). Print kills animation (`index.css:309`).
- Classes: `.nav-item`, `.menu-in`, `.chip-in`, `.word-in`, `.head-sub`, `.dot-in`, `.pop-in`, `.wipe-in`, `.late-in`, `.lift`, `.bar-fill`, `.row-live`, `.intro*`.
- Keyframes (`motion.css:41-68`): `nav-on`, `menu-in`, `sub-up`, `sheet-in`, `editor-in`, `editor-out`, `chip-in`, `dot-in`, `wipe-in`, `pop-out`, `pop-in`, `dot-fill`, `late-in`, `word-up`, `intro-mark`, `intro-run`. `pulse` is the Tailwind keyframe.
- Easing in use: `cubic-bezier(0.22,1,0.36,1)` (pops), `(0.2,0.7,0.2,1)` (reveal), `(0.4,0,1,1)` (exit), `(0.65,0,0.35,1)` (intro bar).
- View transitions: `report-sheet`, `report-editor`, `root` (`motion.css:15-21`).
- Scroll reveal: `src/lib/app/reveal.ts` adds `html.rv` (line 13) only when reduced motion is off and `IntersectionObserver` exists, and adds `.in` to each `.bg-card.rounded-lg`, `.reveal` or h2/h3 as it enters (rootMargin -8% bottom, stagger via `--i`, max 6). Held while fetches are in flight, max 1500ms. CSS side is `motion.css:28-39`.
- Intro overlay: `.intro` (`motion.css:59-68`) uses `--background`, `--track`, and gradient `--brand` to `--brand-2` to `--brand-3`.

### 3. Theme

- Two independent attributes on `<html>`: `data-game` (`val` or `lol`, set statically in `index.html:2`) and `data-theme` (`dark` or `light`). No `.dark` class.
- Bootstrap: inline script in `index.html:7-13` reads `localStorage.theme`, else `matchMedia('(prefers-color-scheme: light)')`, and sets `document.documentElement.dataset.theme` before first paint.
- Store: `src/lib/app/theme.ts` (zustand `useTheme`), `setTheme` writes `dataset.theme` and `localStorage`; a `MutationObserver` on `data-theme` (lines 17-20) keeps the store in sync. Toggle UI is `app/theme-toggle.tsx` (Sun/Moon button).
- Dark is the default token set (`:root`, `color-scheme: dark`, `index.css:136`). Light is layered by `[data-theme="light"]` (`:199`) then `[data-game="X"][data-theme="light"]` (`:208`, `:237`).
- Canvas code re-reads CSS vars on change: `heat-layer.tsx:171-175` observes `data-theme`, `data-game`, `class`; `app/backdrop/engine.ts:52-56` reads `--foreground` and `--brand` through `getComputedStyle`.
- Logos swap by CSS class: `.logo-dark` and `.logo-light` (`index.css:268-270`), used in `app/shell.tsx:47-48`, `app/intro.tsx:124-125`, `about/about.tsx:41,46`.
- Print: forced white page (`index.css:307`) with fixed greys for the page boxes.

### 4. Color inventory

#### 4.1 Token architecture

Layers: (a) per-game raw ramp `--ink-1..12` per game per theme; (b) semantic shadcn tokens in `:root` mapped to the ramp (`index.css:103-134`); (c) game-specific brand tokens set in the game blocks; (d) Tailwind aliases `--color-*` in `@theme inline` (`index.css:25-60`) so classes like `bg-brand` and `text-faint` work. A port that keeps LoL colors only needs to keep the `[data-game="lol"]` blocks and the `:root` mapping.

Semantic tokens in `:root` (dark, shared by both games), all file `src/styles/index.css`:

| Token | Dark value | Line |
|---|---|---|
| `--background` | `var(--ink-1)` | 103 |
| `--foreground` | `var(--ink-12)` | 104 |
| `--card`, `--card-foreground` | `ink-2`, `ink-12` | 105-106 |
| `--popover`, `--popover-foreground` | `ink-3`, `ink-12` | 107-108 |
| `--raised` | `ink-3` | 109 |
| `--stripe` | `color-mix(in oklab, var(--muted) 30%, transparent)` | 110 |
| `--secondary`, `--secondary-foreground` | `ink-4`, `ink-12` | 111-112 |
| `--muted`, `--muted-foreground` | `ink-4`, `ink-11` | 113-114 |
| `--faint` | `ink-10` | 115 |
| `--accent`, `--accent-foreground` | `ink-4`, `ink-12` | 116-117 |
| `--border` | `ink-6` | 118 |
| `--line-strong` | `ink-7` | 119 |
| `--input` | `ink-8` | 120 |
| `--ring` | `#6aa8ff` | 121 |
| `--track` | `ink-5` | 122 |
| `--positive` | `#56c68c` | 124 |
| `--negative` | `#f59896` | 125 |
| `--destructive` | `var(--negative)` | 126 |
| `--chart-1..5` | `ink-11, ink-9, ink-8, ink-7, ink-5` | 128-132 |
| `--snow` | `var(--ink-12)` | 86 |
| `--badge-1..10` | `#e0558f #14a585 #f07028 #3b8cee #e5484d #9bc94f #d99a0b #8f9cf7 #4fb8c9 #c76ff0` | 88-97 |
| `--badge-ink` | `#16181d` | 98 |

Game and theme blocks (value per block):

| Token | LoL dark (139) | Val dark (167) | LoL light (208) | Val light (237) |
|---|---|---|---|---|
| `--ink-1` | `#0a1428` | `#000000` | `#f3f6f9` | `#eef0f3` |
| `--ink-2` | `#111c2e` | `#0b0b0d` | `#ffffff` | `#ffffff` |
| `--ink-3` | `#1a2636` | `#151518` | `#eaf0f4` | `#e5e8ec` |
| `--ink-4` | `#0a323c` | `#2c1f29` | `#e1f3f2` | `#fdecee` |
| `--ink-5` | `#1e2d40` | `#2a3644` | `#dfe5eb` | `#e3e6ea` |
| `--ink-6` | `#2c3548` | `#1f1f23` | `#d9e0e7` | `#dce0e5` |
| `--ink-7` | `#3c4a60` | `#445466` | `#bfc9d3` | `#c5cbd3` |
| `--ink-8` | `#5b6a80` | `#607186` | `#8593a3` | `#7c8593` |
| `--ink-9` | `#785a28` | `#7a8a9e` | `#785a28` | `#6b7685` |
| `--ink-10` | `#96a0b0` | `#868e99` | `#5c6878` | `#5d6670` |
| `--ink-11` | `#c3cbd7` | `#b4bac2` | `#3a4656` | `#3b4450` |
| `--ink-12` | `#f0e6d2` | `#eef0f3` | `#0a1428` | `#0f1923` |
| `--primary` | `#0ac8b9` | `#ff5a64` | `#007c8a` | `#c32f3e` |
| `--primary-foreground` | `#010a13` | `#05080c` | `#ffffff` | `#ffffff` |
| `--accent-text` | `#0ac8b9` | `#ff5a64` | `#007c8a` | `#c32f3e` |
| `--accent-tint` | `rgb(10 200 185 / .12)` | `rgb(255 90 100 / .12)` | `rgb(3 151 171 / .1)` | `rgb(217 52 69 / .08)` |
| `--brand` | `#0ac8b9` | `#ff5a64` | `#007c8a` | `#c32f3e` |
| `--brand-2` | `#0ac8b9` | `#eef0f3` | `#007c8a` | `#0f1923` |
| `--brand-3` | `#0397ab` | `#ba3a46` | `#0ac8b9` | `#ba3a46` |
| `--side-1` | `#0ac8b9` | `#ff5a64` | `#0397ab` | `#c32f3e` |
| `--side-2` | `#e84057` | `#2ee6c5` | `#d13650` | `#0b7664` |
| `--gold` | `#c8aa6e` | `var(--ink-12)` | `#8a6a2e` | not set (inherits Val dark) |
| `--chart-1` | `#0ac8b9` | `#ff5a64` | `#0397ab` | `#d93445` |
| `--chart-2` | `#c8aa6e` | `#2ee6c5` | `#b08d4a` | `#0e8c77` |
| `--chart-3` | `#0397ab` | `#ba3a46` | `#6fc7c9` | `#f07a85` |
| `--stripe` | inherits | `#1c1c1f` (line 171) | inherits | `color-mix(... --muted 30%)` (line 241) |
| `--positive` | inherits `#56c68c` | `#5bd68a` | `#187a47` (line 203, via `[data-theme=light]`) | `#177645` |
| `--negative` | inherits | inherits | `#c0392b` (line 204) | same |
| `--ring` | inherits `#6aa8ff` | `#ff5a64` | `#2f6fd6` (line 202) | `#d93445` |
| `--track` | inherits `ink-5` | `var(--ink-3)` (line 196) | inherits | inherits |
| `--shadow-ink` | not set | not set | `10 20 40` | `15 25 35` |
| `--snow` | `ink-12` | `ink-12` | `#9fb4c8` (line 201) | `#9fb4c8` |
| `--grain-strength` | `0.05` | `0.05` | `0.1` | `0.1` |

Tokens defined but with no component class use found: `--gold` (0 hits for `text-gold`/`bg-gold` in TSX), `--destructive` (0), `--brand-3` (used only in `motion.css:65` gradient), `--snow` (no hit in TSX; only the CSS var), `--chart-2/4/5` (only `chart-1` and `chart-3` are read in TS).

Tokens components depend on, by Tailwind class count in TSX: `muted` 99 (mostly `text-muted-foreground`), `faint` 61, `foreground` 39, `border` 30, `accent` 27, `ring` 20, `brand` 16, `input` 11, `accent-tint` 9, `popover` 8, `card` 7, `raised` 7, `accent-text` 7, `primary` 6, `secondary` 6, `background` 5, `chart-*` 5, `track` 5, `positive` 3, `brand-2` 2, `side-1` 2, `side-2` 2, `line-strong` 2, `stripe` 1, `negative` 1. Direct `var(--x)` in TS/TSX: `--chart-1`, `--chart-3`, `--card`, `--brand-2`, `--foreground`, `--side-1`, `--side-2`, `--primary`, `--input`, `--badge-1..10`, `--badge-ink`, `--dot-fill`. Also read through `getComputedStyle`: `--foreground`, `--brand`, `--muted-foreground`.

#### 4.2 Non-token colors in TSX/TS (UI colors unless marked)

All 14 TSX/TS findings below are the full set from regex over hex, rgb(), hsl(), oklch(), `color-mix`, Tailwind palette classes and SVG attributes. No Tailwind palette classes (`red-500`, `emerald-400`, and so on) exist. The only palette-like classes are `bg-black/50` twice. No inline `style` sets `color` to a literal. No SVG `fill`/`stroke` literals (only `currentColor`, `none`, and token vars).

| # | File:line | Color | Kind | Component |
|---|---|---|---|---|
| 1 | `components/report/report.tsx:80` | `DARK_PAGE = { lol: '#0a1428', val: '#0f1923' }`, print page background for dark sheet; fallback `'#0e1624'` at line 94 | UI (per-game brand dark) | Report print `@page` |
| 2 | `components/report/report.tsx:83` | `#a7b0bc` (dark) / `#586372` (light) text; `#3c4a60` / `#d8dee5` border | UI | Report `boxStyle` page-margin boxes |
| 3 | `components/report/report.tsx:94` | `#fff` print page background | UI | Report `pageBoxes` |
| 4 | `components/filters/filter-panel.tsx:362` | `backdrop:bg-black/50` | UI | filter dialog backdrop |
| 5 | `components/ui/sheet.tsx:30` | `bg-black/50` | UI | Sheet overlay |
| 6 | `components/app/backdrop/scenes/contour.ts:287` | `rgb(r g b / a)` built from `--foreground` and `--brand` values parsed in `engine.ts:53-54`; alpha computed | UI, derived from tokens at runtime | backdrop contour canvas |
| 7 | `components/app/backdrop/scenes/numbers.ts:21` | same `rgb(r g b / a)` pattern | UI, derived from tokens | backdrop numbers canvas |
| 8 | `components/map/heat-layer.tsx:6-9` | `HEAT_RAMP`: `var(--chart-3)`, `var(--chart-1)`, `color-mix(in oklab, var(--brand-2) 30%, var(--chart-1))`, `color-mix(in oklab, var(--foreground) 40%, var(--chart-1))` | UI, data scale, token based | HeatLayer canvas and HeatLegend |
| 9 | `components/map/heat-layer.tsx:202,211` | `color-mix(in oklab, ${c} 55%/100%, transparent)` into `linear-gradient` legend | UI | HeatLegend |
| 10 | `components/shared/viz.tsx:109` | `color-mix(in srgb, var(--chart-1) N%, var(--card))`, N = 8..45 by rate | UI, data-driven intensity | HeatCell |
| 11 | `components/shared/viz.tsx:130` | gradient of two `color-mix(in srgb, var(--chart-1) 8% / 45%, var(--card))` | UI | HeatCellLegend |
| 12 | `components/shared/viz.tsx:10` | `HATCH` uses `var(--chart-3)` | UI | hatched thin-data fill |
| 13 | `components/map/map-view.tsx:27,332,347` | `var(--side-1)`, `var(--side-2)`, `var(--chart-1)` via `sideTone()` (`lib/text/format.ts:19-20`) | GAME/data (attacker or defender side) via tokens | MapView dots |
| 14 | `components/report/sheet.tsx:349` | `var(--side-1)` / `var(--side-2)` by `d.side` | GAME/data side color via tokens | report sheet dots |
| 15 | `components/teams/team-badge.tsx:27-28` | `own.colour` and `own.ink` from `lib/teams/team-info.json` (63 `colour` entries, hex, e.g. `#ee3231`, `#794afc`), else `var(--badge-N)` hashed from slug, ink `var(--badge-ink)` | GAME/data (team color) | TeamBadge SVG |

Rows 1-5 and 15 are the literal or data-sourced non-token colors. Counting rows that bypass tokens as literals or data: rows 1, 2, 3, 4, 5 (5 UI literal sites, 8 distinct hex/utility values: `#0a1428 #0f1923 #0e1624 #a7b0bc #586372 #3c4a60 #d8dee5 #fff`, plus `black/50` twice), row 15 (data hex in JSON). Rows 6-7 build rgb from token values at runtime. Rows 8-14 are token compositions.

Agent, role and weapon colors: none. Agent, role, ability and weapon visuals are images (`public/val`, `lib/game/val-assets`), not colors. The only game-data colors are the side colors (rows 13-14, tokens), the team colors (row 15), and `--badge-*` palette.

Anti-pattern note: `frontend/AGENTS.md:24` states "Colours only from tokens, never hex or rgb in components"; rows 1-3 in `report.tsx` break it, because print `@page` CSS cannot read variables.

#### 4.3 Non-token colors in `src/styles/*.css`

| File:line | Color | Purpose |
|---|---|---|
| `index.css:12-13` | `rgb(var(--shadow-ink) / 0.05)` stacks | shadows, uses a token |
| `index.css:15` | `#0000` (`--shadow-1` base also line 11) | no shadow |
| `index.css:100` | `--grain` SVG noise, `0.5` grey matrix | UI texture |
| `index.css:121,201,202,...` | raw hex tokens (listed in 4.1) | token values |
| `index.css:292-294` | `rgb(0 0 0 / 100%) 5px 5px 20px -5px` | card drop shadow, a literal in a rule, not a token |
| `index.css:303-305` | `#586372`, `#d8dee5` (print `@page` margin boxes) | UI, print |
| `index.css:307` | `#fff !important` html/body in print | UI, print |
| `index.css:110,241` | `color-mix(in oklab, var(--muted) 30%, transparent)` | stripe token |
| `motion.css:52` | `var(--dot-fill, var(--brand))` | token |
| `motion.css:59-66` | `--background`, `--track`, `--brand` `--brand-2` `--brand-3` | tokens only, no literals |

#### 4.4 Non-token colors in `report-editor.css`

The report sheet redefines the full token set locally so print and on-screen paper stay light regardless of app theme.

| Lines | What |
|---|---|
| 2-5 | `.paper` light palette: `#fff #0e1624 #3b4655 #586372 #d8dee5 #8d98a5 #e8ecf0 #eef1f4 #f4f6f8 #f1f4f7` |
| 12 | `[data-game="lol"] .paper`: `--brand #8a6a2e`, `--brand-2 #007c8a`, `--chart-1 #0397ab`, `--chart-2 #b08d4a`, `--chart-3 #8d98a5`, `--side-1 #0397ab`, `--side-2 #d13650`, `--primary #8a6a2e` |
| 13 | `[data-game="val"] .paper`: `--brand #c32f3e`, `--brand-2 #0f1923`, `--chart-1 #d93445`, `--chart-2 #0e8c77`, `--chart-3 #8d98a5`, `--side-1 #c32f3e`, `--side-2 #0b7664`, `--primary #c32f3e` |
| 188-193 | `[data-game="lol"] .paper[data-sheet="dark"]`: `#0a1428 #111c2e #f0e6d2 #cdbe91 #a09b8c #2c3548 #3c4a60 #1e2d40 #1a2636 #0a323c rgb(10 200 185 / .12) #5b6a80 #c8aa6e #010a13 #0ac8b9 #e84057` |
| 195-200 | `[data-game="val"] .paper[data-sheet="dark"]`: `#0b0b0d #eef0f3 #b4bac2 #868e99 #1f1f23 #445466 #151518 #2c1f29 rgb(255 90 100 / .12) #607186 #ff5a64 #05080c #2ee6c5 #7a8a9e` |
| 103 | `box-shadow: 0 6px 16px rgb(0 0 0 / .25)` on `.ed-ghost` |
| 203 | `.rp-opimg { filter: invert(1) brightness(1.15) }` in dark sheet (image inversion, not a color value) |

Note the LoL light paper uses gold `#8a6a2e` as `--brand` and `--primary` (line 12), while the LoL light app theme uses teal `#007c8a` (`index.css:218-219`). Per-game paper values duplicate `index.css` values and must be kept in step in a port.

#### 4.5 Counts

- Literal or data-sourced color uses in TSX/TS outside tokens: 5 sites with literals in components (`report.tsx` lines 80, 83, 94; `sheet.tsx:30`; `filter-panel.tsx:362`) plus 1 data source (`team-badge.tsx:27-28` with `team-info.json`). Add 2 runtime rgb builders (`contour.ts:287`, `numbers.ts:21`) and 7 token `color-mix` or `var()` composition sites (rows 8-14). Total non-token-class sites in TSX/TS: 15 rows above, of which 6 are real literal or data colors.
- Literal colors in `index.css` outside token definitions: 4 sites (card shadow 292-294, print boxes 303-305, print background 307, `--grain`).
- `report-editor.css`: 8 blocks of redefined palette (lines 2-5, 12, 13, 188-193, 195-200) plus 1 shadow literal (103).
