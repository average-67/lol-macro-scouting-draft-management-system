# 02a. LoL frontend analysis

Source: LoL `frontend/` on `refactor/lol-frontend` (design-system @ `86118f8` with `main` merged). Same slices as `01-val-analysis.md`, plus the API contract delta, read by four agents in parallel. Paths are relative to LoL's `frontend/` unless they start with the repo root.

## Tech stack, build and tests

Source: `C:/Users/FSOS/Desktop/Hackathon/wt-lol-frontend/frontend` (branch refactor/lol-frontend). App name "Draftbook", html `data-game="lol"`. Package manager: npm (`frontend/package-lock.json`; a root `package-lock.json` also exists). ESM (`"type": "module"`), private, version 0.0.0.

### package.json (`frontend/package.json`)

Scripts: `dev` = `vite`; `build` = `tsc -b && vite build`; `lint` = `oxlint`; `preview` = `vite preview`; `api` = `orval`; `test` = `vitest run --passWithNoTests`; `e2e` = `playwright test`. Root `package.json` forwards `setup` (npm install), `dev`, `build`, `lint`, `preview`, `api`, `test` via `npm --prefix frontend`; its only devDependency is `railway 3.22.0`.

| Purpose | Package | Version range |
| -- | -- | -- |
| Framework | react, react-dom | ^19.3.1 |
| Router | @tanstack/react-router | ^1.170.46 |
| Router build plugin (dev) | @tanstack/router-plugin | ^1.169.0 |
| Data | @tanstack/react-query | ^5.108.4 |
| State | zustand | ^5.1.0 |
| Validation | zod | ^4.6.7 |
| API codegen (dev) | orval | ^8.50.0 |
| UI kit | radix-ui (single umbrella package) | ^1.8.1 |
| UI kit | shadcn (CLI/package) | ^4.23.1 |
| UI kit | class-variance-authority | ^0.7.1 |
| UI kit | cn | ^0.5.2 |
| UI kit | lucide-react (icons) | ^1.83.0 |
| Styling | tailwindcss, @tailwindcss/vite | ^4.3.5 |
| Styling | tw-animate-css | ^1.4.0 |
| Fonts | @fontsource-variable/inter, @fontsource-variable/jetbrains-mono | ^5.3.1 |
| Charts | recharts | ^3.11.2 |
| Charts | d3-scale ^4.0.3, d3-scale-chromatic ^3.1.1 | (types in dev) |
| AI chat | ai ^7.0.184, @ai-sdk/react ^4.0.189 |  |
| Markdown | react-markdown ^10.1.0, remark-gfm ^4.0.1 |  |
| Drag and drop | @dnd-kit/core ^6.3.1, @dnd-kit/sortable ^10.0.0, @dnd-kit/utilities ^3.2.2 |  |
| Motion | motion | ^14.14.0 |
| Build (dev) | vite ^8.4.0, @vitejs/plugin-react ^6.3.0 |  |
| Types (dev) | typescript ~7.0.2, @types/react ^19.3.0, @types/react-dom ^19.3.0, @types/node ^26.6.6, @types/d3-scale ^4.0.9, @types/d3-scale-chromatic ^3.1.0 |  |
| Lint (dev) | oxlint | ^1.94.0 |
| Unit test (dev) | vitest ^5.1.2, jsdom ^29.1.1, @testing-library/react ^16.3.3, @testing-library/dom ^10.4.2 |  |
| e2e (dev) | @playwright/test ^1.66.0, @axe-core/playwright ^4.14.1 |  |

Not present: ESLint, Prettier or any formatter (no config, no script), react-hook-form, axios, a CSS-in-JS lib. Note: `ai`/`@ai-sdk/react` are installed; I did not check whether `src/` imports them.

### Build config

`vite.config.ts`:

- Plugins in order: `tanstackRouter({ target: 'react', autoCodeSplitting: true })`, `react()`, `tailwindcss()` (Tailwind 4 via the Vite plugin, no tailwind.config; `components.json` has `"tailwind.config": ""`, css `src/index.css`).
- Alias `@` = `./src`.
- Dev proxy: `server.proxy['/api'] = 'http://localhost:8100'` (only `/api`; no `/logos` proxy). Dev port is the Vite default 5173 (no `server.port`).
- Vitest block inside the same file: `environment: 'jsdom'`, `globals: true`, `exclude: ['e2e/**','node_modules/**']`. No setup file, no coverage config.
- Router plugin writes `src/routeTree.gen.ts` (generated, never edited). File routes under `src/routes/`.

`tsconfig.json`: `files: []`, references `tsconfig.app.json` and `tsconfig.node.json`, and repeats `paths: {"@/*": ["./src/*"]}`. `tsconfig.app.json` (include `src`): target es2023, lib ES2023 + DOM, module esnext, moduleResolution bundler, `types: ["vite/client"]`, jsx react-jsx, `noEmit`, `skipLibCheck`, `verbatimModuleSyntax`, `moduleDetection: force`, `allowImportingTsExtensions`, `allowArbitraryExtensions`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`. **`strict` is not set**, so strict mode is off (no `strictNullChecks`, no `noImplicitAny`). Path alias `@/*` -> `./src/*`. `tsconfig.node.json` (include `vite.config.ts`): same flags, module nodenext, types node. TypeScript is 7.0 (`~7.0.2`); `tsc -b` is part of `npm run build`.

`.oxlintrc.json`: plugins react, typescript, oxc; two rules only: `react/rules-of-hooks` error, `react/only-export-components` warn (`allowConstantExport: true`). Everything else is oxlint defaults.

`orval.config.ts`: single target `api`; input `../contract/openapi.json`; output `src/api/generated.ts`, `client: 'react-query'`, `mode: 'single'`. No `override`, no mutator, no baseUrl: generated hooks call plain `fetch()` with relative `/api/...` URLs (`generated.ts` line ~2002). Regenerate with `npm run api` after every contract change; never hand-edit.

`index.html`: `<html lang="en" data-game="lol">`, viewport meta, title "Draftbook", favicon `/favicon.png`, entry `/src/main.tsx`. No font links (fonts come from the two @fontsource-variable packages). Inline theme bootstrap script in head: reads `localStorage.theme` in try/catch (storage may be blocked), else `matchMedia('(prefers-color-scheme: light)')` -> `light` or `dark`; sets `document.documentElement.dataset.theme`. Theming is by `data-theme` attribute, not a `.dark` class.

`components.json`: style `radix-nova`, rsc false, tsx true, baseColor neutral, cssVariables true, iconLibrary lucide, aliases `@/components`, `@/lib/utils`, `@/components/ui`, `@/lib`, `@/hooks`.

`public/`: `bg-map.png`, `favicon.png`, `flags/`, `logo-lol.png`, `logo-lol-light.png`. `.gitignore` (frontend): `test-results/`, `playwright-report/`.

Query client (`src/main.tsx`): `staleTime` 5 min, `refetchOnWindowFocus` false, `retry` 1, `retryDelay` 400; custom `ScoutClient` from `src/lib/query.ts`.

### Unit tests (vitest, 30 `it`/`test` calls in 6 files, all `src/lib/`)

No setup file, no component tests, no msw.

| File | Tests |
| -- | -- |
| `src/lib/flags.test.ts` | 4 |
| `src/lib/query.test.ts` (teamsOf, isApi, ScoutClient) | 5 |
| `src/lib/rate.test.ts` | 2 |
| `src/lib/report-store.test.ts` (report editor board, reconcile, moves) | 12 |
| `src/lib/team-tag.test.ts` | 3 |
| `src/lib/window.test.ts` | 4 |

### e2e (Playwright, `frontend/playwright.config.ts`)

- Config: `testDir ./e2e`, `workers: 1`, `retries: 0`, `timeout 60s`, `expect.timeout 10s`, list reporter, `globalSetup ./e2e/global-setup.ts` (deletes the API-calls temp file). No `projects`, no `webServer`: it expects dev servers already running. `baseURL = E2E_BASE_URL ?? http://localhost:5173`. `reducedMotion: 'reduce'` (the intro test turns motion back on). Browser = system Chrome: `launchOptions.executablePath = CHROME ?? /usr/bin/google-chrome-stable` (on Windows set `CHROME`). No browser download.
- Viewports and themes are set per test, not per project: `VIEWPORTS` in `e2e/helpers.ts` = 1440x900 and 390x844; `THEMES` = dark, light; `setTheme()` seeds `localStorage.theme` via `addInitScript`. `watch()` fails tests on console errors and page exceptions and logs every `/api/` call to a temp file.
- Data: live API, not mocks. `e2e/fixtures.ts` replaces `test`: it routes `/api/*`, passes non-GET through, and caches each GET response in a module-level Map for the whole run (the API rate limit is 300 requests per minute per client); on 429 it waits 5 s and retries up to 6 times; only status < 400 is cached. The header says "Shared by both apps: byte-identical" (the VAL app has the same e2e files). `e2e/app.ts` holds what differs per app: name Draftbook, team `cloud9-kia`, opponent `team-liquid-alienware`, 11 routes (`/`, `/draft`, `/players`, `/objectives`, `/jungle`, `/economy`, `/maps`, `/matchup`, `/report`, `/accuracy`, `/about`), redirects (`/summary`->`/`, `/brief`->`/report`, `/reference`->`/accuracy`), tools `['Draft board']`, percent allowlist, report board config, filter actions, `unusedEndpoints` allowlist. `e2e/helpers.ts` has the shared helpers (axe via `@axe-core/playwright`, `openFilters`, etc.).
- `e2e/SPEC.md`: hackathon spec matrix, one row per brief point (Category 2) with where in the app, status (done / partial / blocked by backend / skipped on evidence / missing) and the test that proves it. A point counts as done only when a test in `spec.spec.ts` proves it. Four `test.fixme` in `spec.spec.ts`: exact patch ranges, composition filter, live draft win-rate impact, Players in default window (patch 16.17).

| Spec | Purpose | Tests (count of `test(` calls; loops expand at runtime) |
| -- | -- | -- |
| `draft.spec.ts` | Draft board: best-of-3 play from recommendations, locked picks, undo, own-team storage key migration | 4 |
| `fixes.spec.ts` | Regression fixes: cleared team stays cleared, window carried by links, loading on team change, report head, blocked storage theme, search focus | 6 |
| `flows.spec.ts` | Sidebar nav keeps team and window in URL, team picker, filters change URL and API call (loop), map hover/zoom, report editor | 14 |
| `pages.spec.ts` | Every route x 2 viewports x 2 themes loads clean; sample beside every percentage; axe check (1440, light) | 3 templates (loops) |
| `part-b.spec.ts` | Click-to-filter chips, Vision phase, Head to head without opponent, surfaced fields | 6 listed head, 14 total by grep |
| `report-print.spec.ts` | Report sheet prints on 1 to 3 A4 pages, cover, screen width equals print width | 4 (one per theme loop plus 3) |
| `report.spec.ts` | Report editor: checklist, planning board (drag, keyboard drag, 390 px), data tiles, pool tray | 14 |
| `spec.spec.ts` | Hackathon spec proof: judge questions 1 and 2, opponent/side/game/window filters, counter-strategy, macro, evidence x/n | 30 (4 are fixme) |
| `start-overview.spec.ts` | Old-address redirects, Start findings, default window, "Not enough data yet" block, nav names | 6 |
| `start.spec.ts` | Start team dialog, sidebar team card, dialog a11y, first-visit dialog, tile layout at viewports | 12 |
| `z-api-coverage.spec.ts` | Runs last: every contract path is called by some page or listed in `APP.unusedEndpoints` | 1 |

Counts come from a grep of `test(` lines (indent allowed), so templated tests count once; `part-b.spec.ts` and `report-print.spec.ts` counts are as the grep returned (14 and 4).

### CI (`.github/workflows/`)

- `ci.yml` (on pull_request and push to main; concurrency cancels in-progress): jobs `checks` (uv sync, `uv run prek run --all-files` with `SKIP=no-commit-to-branch`, PR title must be a conventional commit), `backend-test` (demo tests, `pytest -m "not e2e"`, `lol-draft openapi --check`), and **`frontend-test`**: ubuntu-latest, `working-directory: frontend`, actions/setup-node@v7 node-version **24** with npm cache on `frontend/package-lock.json`, then `npm ci`, `npm run lint`, `npm run build`, `npm test`. All three must pass. No e2e in CI ("e2e runs locally").
- `code_quality.yml` (name qodana; PR, push main, manual): JetBrains Qodana action with `QODANA_TOKEN`; it is repo-wide, not frontend-specific.
- `prek.toml` (pre-commit style hooks, run by `checks`): includes a `vitest` hook (`npm --prefix frontend test`, pre-push stage) and a conventional-commit message pattern.
- Deploy is manual (Railway, `Dockerfile`, `deploy/railway-data.sh`); no workflow deploys.

### Running locally for screenshots

Backend (repo root `wt-lol-frontend`):

1. `uv sync --extra local` (frontend AGENTS.md) or `uv sync`.
1. App database is `backend/data/app.duckdb` (gitignored; **`backend/data` does not exist in this worktree**, so it must be built or copied from the main checkout). Build: `uv run lol-draft ingest` then `uv run lol-draft export`; needs the GRID data repo at `../stl-hackathon-2026-grid-starter` or `STL_DATA_DIR`. Override DB path with `LOL_DRAFT_APP_DB` or `serve --data`.
1. `uv run lol-draft serve` -> http://127.0.0.1:8100 (API, `/docs`, demo page at `/`). It refuses to start without the app database, and exits 1 if the database is from older code (`EXPORT_VERSION`; rerun `export`).
1. Env: `LOL_DRAFT_CORS_ORIGINS` (comma list; unset allows localhost, 127.0.0.1 and file:// only, so the proxied dev server needs nothing), `LOL_DRAFT_PASSWORD` (password gate, hosted only), `LOL_DRAFT_LOGOS` (logos folder served at `/logos`; logos are not in git). Rate limit 300 requests per minute per client.

Frontend (`frontend/`): `npm ci`, then `npm run dev` -> http://localhost:5173, which proxies `/api` to `http://localhost:8100`. There are no `VITE_*` or `import.meta.env` uses in `src/` or `e2e/`: the frontend uses relative `/api/...` URLs only, so the only way to repoint it is editing the proxy target in `vite.config.ts`. For e2e: both servers up, set `CHROME` to a Chrome binary path on Windows, optional `E2E_BASE_URL`, then `npm run e2e`.

### Porting notes

- Strict TS is off here; the VAL app may be stricter, so imported code type-checks looser but `noUnusedLocals`/`noUnusedParameters` and `erasableSyntaxOnly` (no enums, no parameter properties) apply.
- Theme attribute is `data-theme` set before paint by an inline script; dark/light via CSS variables in `src/index.css`.
- Single `radix-ui` umbrella import, no cva-free rule here (cva is a dependency).
- e2e files `fixtures.ts`, `helpers.ts` and the shared specs are stated to be byte-identical across the two apps; only `e2e/app.ts` differs.

## Structure, routing, state, API usage and features

Target: `C:/Users/FSOS/Desktop/Hackathon/wt-lol-frontend/frontend` (app name "Draftbook", `data-game="lol"` in `index.html`). Paths below are relative to `frontend/` unless absolute. Read-only pass; nothing was run.

Facts that may differ from a VAL-based plan:

- There is no AI chat in LoL. No `ai` or `@ai-sdk/react` import exists in `src` (both packages are in `package.json` but unused). No `useChat`, no streaming fetch.
- There is no `components/ui` folder. All UI is under `src/components/scout`. `components.json`, `radix-ui`, `class-variance-authority` and `shadcn` are installed.
- Zustand is used in one file only (`src/lib/report-store.ts`, two small stores).
- No route loaders, no prefetch, no per-route `validateSearch`. One root `validateSearch`. Data is fetched in components with generated Orval hooks.
- Only one raw `fetch` call exists (Data Dragon champion spells).
- Reports persist only in localStorage. No report-save endpoint.

### 1. Folder tree of `src`

| Folder | Files | Purpose and key files |
| -- | -- | -- |
| `src/` (root) | 5 | `main.tsx` (router, query client, providers), `routeTree.gen.ts` (336 lines, generated), `index.css` (11 KB, tokens and Tailwind), `motion.css` (2 KB), `report-editor.css` (18 KB) |
| `src/api` | 1 | `generated.ts` (5107 lines, 198 KB, Orval output; config `orval.config.ts`) |
| `src/components` | 0 direct | holds only `scout/` |
| `src/components/scout` | 31 | all UI (list in section 7) |
| `src/data` | 1 | `player-countries.json` (182 lines): lowercase player handle to ISO2 country code, under key `countries` |
| `src/lib` | 14 | 8 sources: `flags.ts`, `format.ts`, `query.ts`, `rate.ts`, `report-store.ts`, `team-tag.ts`, `utils.ts` (1 line, `cn`), `window.ts`. 6 tests: `flags`, `query`, `rate`, `report-store`, `team-tag`, `window` (`.test.ts`) |
| `src/routes` | 15 | 12 page files plus `__root.tsx`; 3 are redirect-only (`brief`, `reference`, `summary`) |

Outside `src`: `e2e/` (16 files: `SPEC.md`, fixtures, helpers, specs for draft, report, report-print, pages, flows, start, start-overview, api coverage, spec matrix), `public/` (`bg-map.png`, `favicon.png`, `logo-lol.png`, `logo-lol-light.png`, `flags/` with 32 SVG files), `index.html` (inline theme script), `orval.config.ts`, `vite.config.ts`, `playwright.config.ts`.

Largest files (lines): `api/generated.ts` 5107; `components/scout/report-editor.tsx` 1132; `routes/draft.tsx` 533; `components/scout/filter-panel.tsx` 526; `routes/index.tsx` 393; `components/scout/team-picker.tsx` 357; `routeTree.gen.ts` 336; `routes/maps.tsx` 317; `routes/matchup.tsx` 311; `components/scout/draft-board.tsx` 297; `components/scout/shell.tsx` 295; `routes/accuracy.tsx` 260; `routes/economy.tsx` 254; `routes/objectives.tsx` 251; `components/scout/viz.tsx` 243; `components/scout/map-explorer.tsx` 239; `lib/report-store.ts` 206; `components/scout/report.tsx` 203; `routes/report.tsx` 184.

Dependencies of note (`package.json`): react 19, `@tanstack/react-router`, `@tanstack/react-query`, `motion`, `@dnd-kit/{core,sortable,utilities}` (report editor), `recharts`, `d3-scale`, `d3-scale-chromatic`, `react-markdown`, `remark-gfm`, `zod`, `zustand`, `lucide-react`, Tailwind 4, fontsource Inter and JetBrains Mono. Dev: vitest, Playwright, axe, orval, oxlint, TypeScript 7. (I did not grep which of recharts, react-markdown, zod are actually imported.)

### 2. Routing

Setup in `src/main.tsx`: `createRouter({ routeTree, context: { queryClient }, defaultNotFoundComponent, defaultErrorComponent: RouteError, stringifySearch, parseSearch })`. File-based routes through the TanStack router plugin (`src/routeTree.gen.ts`).

- Search parsing: `parseSearchWith((v) => v)` and `stringifySearchWith((v) => typeof v === 'string' ? v : JSON.stringify(v))`. Values stay plain text in the URL (`?window=2026`, no quotes).
- Not found: `NotFound` with one tool link to `/draft` ("Draft board") and a Start link (`components/scout/error-screens.tsx`).
- Error: `RouteError` (render error on one page), same file.
- Providers order: `StrictMode > QueryClientProvider > PixelMap + MotionConfig(reducedMotion="user") > RouterProvider`.

Root route `src/routes/__root.tsx`: `createRootRouteWithContext<{ queryClient }>`, component `AppShell`. The one `validateSearch` for the whole app:

| Param | Parsing | Default |
| -- | -- | -- |
| `team` | string | `'cloud9-kia'` |
| `window` | string or number, coerced to string | undefined; pages fall back (Start `'all'`, others the team's `filters.meta.value`, else `'all'`) |
| `opponent` | string | undefined |
| `side` | `'blue'` or `'red'` | undefined |
| `game` | one of 1 to 5, as number | undefined |
| `role` | string | undefined (declared; no reader found in routes) |
| `gone` | string, comma list of champion names | undefined (read by Head to head) |

Every nav link carries the whole search (`search={search}`), so team and filters persist across pages. Window strings seen in `lib/window.ts`: `all`, `2026`, `last-N`, `patches-A-B`, `<season or event>~patches-A-B`, event slug.

| Path | File | Component | Search used | Notes |
| -- | -- | -- | -- | -- |
| `/` | `routes/index.tsx` | `Start` | team, window (default `all`), opponent, side, game | headline page, title "Scouting <team>" |
| `/draft` | `routes/draft.tsx` | `DraftHelper` | team, opponent (as "Us"), window | needs Us team (URL `opponent` or localStorage `my-team`) |
| `/players` | `routes/players.tsx` | `Players` | team, window, side, game |  |
| `/jungle` | `routes/jungle.tsx` | `Jungle` | team, window | page reads one season whatever the window; `PageHead fixed` |
| `/objectives` | `routes/objectives.tsx` | `Objectives` | team, window, side | `LolFilters macro` |
| `/maps` | `routes/maps.tsx` | `Maps` | team, window | kind, side, mode, phase are local `useState`, not URL |
| `/economy` | `routes/economy.tsx` | `Economy` | team, window, side | `LolFilters macro` |
| `/matchup` | `routes/matchup.tsx` | `Matchup` | team, window, opponent, gone | query enabled only with `opponent` |
| `/report` | `routes/report.tsx` | `Report` | team, window, opponent | query enabled only with an opponent; opponent `none` allowed (`NOT_IN_DATA`) |
| `/accuracy` | `routes/accuracy.tsx` | `Accuracy` | none | league-wide; own season `Segmented` state |
| `/about` | `routes/about.tsx` | inline: `PageHead plain` + `AboutTeam` | none | static |
| `/brief` | `routes/brief.tsx` | none |  | `beforeLoad` redirect to `/report`, keeps search |
| `/reference` | `routes/reference.tsx` | none |  | redirect to `/accuracy`, keeps search |
| `/summary` | `routes/summary.tsx` | none |  | redirect to `/`, keeps search |

Shell nesting: every page renders inside `AppShell` (root component). `Page` wraps `<Outlet/>` in `<div key={pathname} className="page-in">`, so the slide-in replays on path change only, not on filter change. No pathless layouts, no nested routes. Loaders, preloading, per-route error or pending components: none (grep found only the three `beforeLoad` redirects). `Status` in `shell.tsx` is the loading skeleton (`role=status`, pulse block) and the API error notice for every page.

Shell nav (`components/scout/shell.tsx`): featured tool "Draft board" (`/draft`, Swords icon, "Fearless draft organizer"); group Scout: Start, Players, Jungle, Objectives, "Vision and fights" (`/maps`), Economy; group Prepare: "Head to head" (`/matchup`), "Match report" (`/report`); group Help: Accuracy, About. Desktop: sticky 248 px sidebar from lg. Mobile: sticky header with brand, theme toggle, team card and a horizontally scrolling tab row with a right-edge fade mask. Active indicator is a shared-layout `motion.span` (`layoutId` nav-ind, spring 520/42).

### 3. State

React Query (`src/main.tsx`, `src/lib/query.ts`):

- `ScoutClient extends QueryClient` overrides `defaultQueryOptions` to set `placeholderData` per key. It keeps the previous answer while a filter changes, and returns nothing when "who the answer is about" changes. `teamsOf(key)` = team from path `/teams/<slug>` plus `opponent` and `against` params; for non-team keys, the key minus object parts. So a new team or opponent shows the skeleton, never the old team's numbers.
- `isApi(key)`: first key element starts with `/api/`. Orval keys are URL paths.
- Defaults: `staleTime` 5 min, `refetchOnWindowFocus false`, `retry 1`, `retryDelay 400`.
- Static lookups pass `{ query: { staleTime: Infinity } }`: `useChampions`, `useReference`, `useHealth`.
- Error handling: `QueryCache.onError` sets API-down true when the key is an API key; `onSuccess` sets it false. `MutationCache` does the same. `setApiDown` and `ApiDownBanner` live in `error-screens.tsx` (module variable plus `useSyncExternalStore` listener set). The banner renders at the top of `<main>`.
- `ErrorNotice` (`error-screens.tsx`) maps 22 `ErrorOut.code` values to text and a fix button (`wider` removes the named filters from the URL, `start`, `reset`, `retry`, `none`). It names params opponent, game_number, side, map, weapon (map and weapon are VAL leftovers; the file says it is shared).
- Extra query key outside the API: `['ddragon-champion', id]` in `champion-icon.tsx`.
- Orval hooks return `{status, data}` unions; pages check `data?.status === 200`.

Zustand (`src/lib/report-store.ts`, comment "Same file in both apps"):

| Store | Fields | Persistence |
| -- | -- | -- |
| `useEditMode` | `editing`, `set` | none |
| `useSheetTheme` | `theme` ('light' or 'dark'), `set` | localStorage `report-sheet-theme` |

Browser storage keys:

| Key | Store | Used by |
| -- | -- | -- |
| `theme` | localStorage | `index.html` inline script and `theme-toggle.tsx`; sets `data-theme` on `<html>`; default from `prefers-color-scheme` |
| `my-team` | localStorage | `team-picker.tsx` (`rememberMyTeam`, `useMyTeam` via `useSyncExternalStore`); a slug or `none` (`NOT_IN_DATA`). `shell.tsx` migrates old key `draftbook-own-team` to it once at import |
| `report-sheet-theme` | localStorage | report paper light or dark |
| `report-draft:<game>:<team>:<opponent>:<window or 'default'>` | localStorage | edited report layout and text (`draftKey`, `loadDraft`, `saveDraft`, sanitised by `cleanDraft`) |
| `report-templates:<game>` | localStorage | saved report templates |
| `intro-seen` | sessionStorage | `intro.tsx`, plays once per session |
| `team-dialog-seen` | sessionStorage | `shell.tsx` `FirstChoice`, opens the team dialog once per session |

All storage access is in try/catch. `report-store.ts` also holds pure helpers (moveBy, moveOnto, insertAfter, moveAcross, dropSection, reorderIn, placePin, moveToken, addToken, removeToken), tested in `report-store.test.ts`.

URL search state is the `Search` type above. Filters (window, opponent, side, game) are all URL-driven through `LolFilters` (`navigate({ to: '.', search: {...search, ...patch} })`). Draft board series state (games, actions, bestOf, view, roles) is local `useState` in `DraftSeries`: not persisted, not in the URL. `/maps` controls (kind, side, mode, phase, hover and pinned cell, area) are local state.

Contexts:

| Context | File | Provides |
| -- | -- | -- |
| `Teams` (`TeamDialogProvider`, `useTeamDialog`) | `team-picker.tsx` | `teams: TeamOption[]` and `ask(TeamAsk)`; one shared `TeamPicker` dialog rendered by the provider. `TeamAsk` = title, hint, current, exclude, off, onPick |
| `Portal` | `filter-panel.tsx` | portal container for filter dropdowns |
| `Gaps` | `start-blocks.tsx` | `useGap(key, gap)` lets blocks register "we could not say X" entries, rendered together by `GapList` |
| `EditorCtx`, `SectionCtx`, `OrderCtx`, `ListCtx` | `report-editor.tsx` | editor API, section id, section order and defs, current tile list |

### 4. API usage (generated hooks and types per file)

All imports come from `@/api/generated` (Orval). No other API client.

| File | Hooks | Types |
| -- | -- | -- |
| `routes/index.tsx` | `useChampions`, `useDraftHabits`, `useEconomy`, `useJungle`, `useMaps`, `useMatchup`, `useObjectives`, `usePlayers`, `useReference` | `DraftHabitsOut`, `EvalRow`, `ReferenceOut` |
| `routes/draft.tsx` | `useBoard` (mutation), `useLedger` (mutation), `useChampions`, `useFearless`, `useTeams` | `ActionIn`, `Board`, `BoardIn`, `Ledger`, `Option`, `Role` |
| `routes/players.tsx` | `usePlayers` | `Player`, `PlayersOut` |
| `routes/jungle.tsx` | `useJungle` | `JungleOut` |
| `routes/objectives.tsx` | `useObjectives` | `FirstSide`, `MacroLine`, `ObjectivesOut`, `Rate`, `Turret` |
| `routes/maps.tsx` | `useMaps(team, kind, {window, phase})` | `MapKind`, `MapLayer`, `MapOut`, `MapPhase`, `Rate` |
| `routes/economy.tsx` | `useEconomy` | `EconomyOut`, `GoldCurve`, `PerGame` |
| `routes/matchup.tsx` | `useChampions`, `useMatchup`, `usePreviewRoute`, `useTeams` | `MatchupOut`, `Option` |
| `routes/report.tsx` | `useChampions`, `useFilters`, `useSheet` | `ChampionCount`, `Rate`, `SheetOut` |
| `routes/accuracy.tsx` | `useReference` | `EvalRow`, `LeagueFact`, `Note`, `Rate`, `ReferenceOut` |
| `components/scout/shell.tsx` | `useFilters`, `useHealth`, `useTeams` | none |
| `components/scout/lol-filters.tsx` | `useFilters(team, {window})`, `useTeams` | `WindowUsed` |
| `components/scout/opponent-select.tsx` | `useFilters`, `useTeams` | none |
| `components/scout/report.tsx` | `useTeams` | `Rate` |
| `components/scout/champion-icon.tsx` | `useChampions` | none |
| `components/scout/lane-leaders.tsx` | `useLanes` | `Role` |
| `components/scout/draft-board.tsx` | `useChampions` | `ActionIn`, `Board`, `GameIn`, `Option`, `Role` |
| `components/scout/draft-calls.tsx` | none | `FearlessOut`, `Rate` |
| `components/scout/draft-detail.tsx` | none | `ChampionStat`, `DraftHabitsOut`, `Role` |
| `components/scout/habits-extra.tsx` | none | `ChampionCount`, `DraftHabitsOut`, `Rate` |
| `components/scout/champion-lists.tsx` | none | `ChampionCount`, `TargetBan` |
| `components/scout/rate.tsx`, `start-blocks.tsx`, `viz.tsx`, `lib/rate.ts` | none | `Rate` |
| `components/scout/why-text.tsx` | none | `Why` |
| `lib/window.ts` | none | `Filters` |

Unique hooks in use: `useBoard`, `useChampions`, `useDraftHabits`, `useEconomy`, `useFearless`, `useFilters`, `useHealth`, `useJungle`, `useLanes`, `useLedger`, `useMaps`, `useMatchup`, `useObjectives`, `usePlayers`, `usePreviewRoute`, `useReference`, `useSheet`, `useTeams` (18). `useBoard` and `useLedger` are POST mutations, fired together from one `useEffect` keyed on `JSON.stringify(body)` in `DraftSeries` (no debounce).

Raw network calls:

| Where | URL | Purpose |
| -- | -- | -- |
| `components/scout/champion-icon.tsx` `Spells` | `https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/champion/<id>.json` via `useQuery(['ddragon-champion', id])`, `staleTime` Infinity | passive and four ability icons |
| `<img>` URLs (not fetch) | `.../cdn/16.24.1/img/champion/<icon>`, `.../img/map/map11.png` (`MAP_IMAGE`), `.../cdn/img/champion/loading/<id>_0.jpg` (`LoadingArt`), `.../img/passive/`, `.../img/spell/` | Data Dragon art; version hard-coded |
| Static from `public/` | `/logo-lol.png`, `/logo-lol-light.png`, `/flags/<iso2>.svg`, `/bg-map.png`, `/favicon.png` | brand, flags, intro and background |

No AI endpoint, no report-save endpoint.

### 5. Feature inventory

Items marked [LoL] are LoL-specific (champions, lanes and roles, draft, Data Dragon, flags, game content). Unmarked items are generic shell or layout.

#### 5.1 Shell (`components/scout/shell.tsx` and related)

| Item | What it does | Source and hook |
| -- | -- | -- |
| Intro [LoL: map image] | Once per session, full-screen pixel field where the map image assembles from the centre; stays 0.9 to 2.6 s while first queries load (`useIsFetching`); any key skips; skipped under reduced motion. Calls `onDone` to unlock the first-visit dialog | `intro.tsx`, `intro-seen` |
| Live pixel map background | `PixelMap` mounted in `main.tsx` behind everything: canvas of 14 px cells shaped by the map image, drifting light, pointer glow (reach 140 px), 30 fps; resize, pointermove, pointerleave and reduced-motion `change` listeners | `pixel-map.tsx` |
| Snow | `SNOW = true` exported from `pixel-field.tsx`; `pixel-map.tsx` draws falling flake particles when true. The `PixelField` component has no importer | `pixel-field.tsx`, `pixel-map.tsx` |
| Brand | Logo (dark and light PNG swapped by CSS), "Draftbook", links to `/` keeping search | `Brand` |
| Team card | "Scouting", team tag and name, games and season; click opens team dialog; line keeps its height while loading | `TeamCard`, `useTeams` |
| Team dialog | `TeamPicker`: cards grouped by league (from last event), tag via `teamTag(name)`, no logos. Used for scouted team, "Us" and opponent. `useChooseTeam` keeps the page, resets window, clears opponent if equal to the new team | `team-picker.tsx`, `useTeams` |
| First-visit dialog | After intro, on `/` only, once per session, opens "Who are you preparing for?"; skipped under reduced motion | `FirstChoice`, `team-dialog-seen` |
| Nav | Sidebar and mobile tab row (section 2) | `NavLinks` |
| Theme toggle | Dark/light, writes `data-theme` and `theme` | `theme-toggle.tsx` |
| Page head | Title, "team, window label, N games"; notice "Using X: Y has too few games" when the API answered in another window than asked; right side holds page actions; `plain` and `fixed` modes | `PageHead`, `useFilters` |
| Status | Skeleton or error notice for any page | `Status` |
| API-down banner | Shown while the last API request failed | `ApiDownBanner` |
| Footer [LoL: Riot notice] | Riot legal notice, GRID licence line, "By average-67, not affiliated with Cloud9, JetBrains or GRID", Liquipedia flag credit, data cut from `useHealth` ("Data up to ..., N games, N teams" or "No data loaded"); hidden in print | `shell.tsx`, `report.tsx` (`riotNotice`, `LICENCE`) |
| Window label | `windowLabel(value, filters)`: "All games", "Season 2026", "Patches 16.11-16.17", "Last N games", event names | `lib/window.ts` |
| Team tag | Initials from name ("Cloud9 Kia" to "C9K") | `lib/team-tag.ts` |
| Player flag [LoL data] | `PlayerFlag` shows `/flags/<iso2>.svg` before a handle; country from `data/player-countries.json`; `HIDDEN_COUNTRIES = ['ru','by']`; name via `Intl.DisplayNames` | `player-flag.tsx`, `lib/flags.ts` |
| Evidence text | `RateText` and `RateBar` show `x/n games` with thin and hidden states; `solid` and `confident` thresholds (n < 8 thin; headline needs n >= 10 and rate >= 30%) | `rate.tsx`, `lib/rate.ts` |

#### 5.2 Filters (on every page that reads games)

| Item | What it does | Source |
| -- | -- | -- |
| `LolFilters` | Chips and panel for window, opponent, side, game in series; fields chosen per page via `kinds`; `macro` swaps side counts to `macro_sides`; `quick` puts All games and Recent in the bar; each choice shows its sample and a reason when disabled ("Under 2 meetings in ...", "Not with Last N games") | `lol-filters.tsx`, `filter-panel.tsx`; `useFilters`, `useTeams` |
| Window kinds | meta, season, event, all, range (patches), season_range, event_range, last N; patches list with season and event scopes | `filter-panel.tsx`, `splitWindow` |
| Narrow-screen mode | `useNarrow` (matchMedia) changes the dropdown presentation | `filter-panel.tsx` |
| `FilterBy` | Click a side or game name in content to set that URL filter (toggle); side and game exclude each other | `lol-filters.tsx` |
| `OpponentSelect`, `useOpponentOff` | Opponent picker and the reason a team cannot be opponent (no games in window) | `opponent-select.tsx` |

#### 5.3 Start `/`

| Section | What it does | Hook |
| -- | -- | -- |
| Header | "Scouting <team>", "Won x/n", Change team button | `useDraftHabits` (`record`) |
| Filters | window (default all), opponent, side, game, quick | `LolFilters` |
| "What we're sure of" cards [LoL] | Up to 3 tested findings (first-phase pick list, first pick, first ban, second-phase bans) with champion icons, `x/n`, a "held" line against a plain league list, link to Draft board. Shown only when the latest-season test beat the league list and the team rate is confident | `useDraftHabits`, `useReference` |
| Gap list | Collects "no finding" notices (with "Try all games" fix), shown at the end | `useGap`, `GapList` |
| "Which bans and picks repeat?" [LoL] | Banned first and picked first, top 5, icon, held/new/faded tag, rate | `useDraftHabits` |
| Target bans [LoL] | Bans aimed at the opponent when one is set | `TargetBans` in `habits-extra.tsx` |
| "More on their draft" details [LoL] | Collapsible `DraftDetail`: record, slot by slot, how they open, champion pool (`PoolRow`, `PlayedBy`, roles) | `draft-detail.tsx`, `habits-extra.tsx` |
| Tools tile grid | 9 peek tiles with live mini data: Draft board (champion count), Counter-plan (likeliest first pick), Match report (first ban), Players (kept of 5), Objectives (first turret), Jungle (top-half starts), Economy (gold at 15:00), Vision and fights (heat thumbnail over the map), Head to head (ban aimed) | `useChampions`, `useDraftHabits`, `usePlayers`, `useObjectives`, `useJungle`, `useEconomy`, `useMaps(team,'wards')`, `useMatchup` |
| Held strip | "Every team's real drafts in <season>": five rows, our list vs league list | `useReference` |

#### 5.4 Draft board `/draft` [LoL: all of it]

| Item | What it does | Hook |
| -- | -- | -- |
| Us and Them fields | `TeamField` buttons open the team dialog; Us comes from URL `opponent` or `my-team`; picking Us calls `rememberMyTeam`; locked once a series started | `useTeams`, `useMyTeam` |
| Missing Us state | `NeedOpponent` explains and offers the pick | `team-picker.tsx` |
| Series controls | Segmented Best of 1/3/5, Blue side, Picks first (each disabled after first action); Undo (also steps back over a finished game); Start over; series resets when either team changes | local state |
| Fearless pool | Per-game tabs "N of <total> open", locked list, view earlier games; pool effect text for later games | `FearlessPool`, `useChampions` |
| Board | Two `SideColumn`s (blue, red) with 5 bans and 5 picks, roles shown, lane matches from `Board.lanes`; `PhaseTimeline` of 20 steps (order ABABAB ABBAAB BABA BAAB; bans at steps 1-6 and 13-16) | `useBoard` |
| Champion picker | Search over champions, greyed with reason ("Locked by Fearless", "Picked this game", "Banned this game"), Skip-ban button | `ChampionPicker`, `useChampions` |
| Recommendations | Top card and list with reasons and `x/n`, `WhyText`, counter-plan, comfort picks, lane answers (`LaneLeaders` with role switcher) | `Board.options`, `useLanes` |
| Winner buttons | Mark blue or red as winner to open the next game | local |
| "All options for step N" | Lists grouped by role or pick/ban; click enters the champion | `Board.options` |
| Series, Plan, Ledger views | Series summary of wins, then `Plan` and `LedgerView` for the whole series | `useLedger` |
| Error mapping | 9 draft error codes to sentences (`ERRORS` in `draft.tsx`) |  |
| FearlessHistory | "How does their draft shift in Fearless game 1 to 5?" sentence and `FearlessStrip` (top 5) | `useFearless` |
| Champion art | `ChampionIcon` (with banned style), `SplashImage`, `LoadingArt`, `Spells` | `champion-icon.tsx` |

#### 5.5 Players `/players`

| Item | What it does | Hook |
| -- | -- | -- |
| Filters | window, side, game | `LolFilters` |
| Empty state | Remove side or game, or Show all games | `EmptyState` |
| Per-player cards [LoL] | `<name>, <role>`: games per champion and wins, thin-sample note, flag, champion icons | `usePlayers` |
| "Lineup" section | Role of each player in the latest game; "N of 5 stayed"; stale warning | `usePlayers` |

#### 5.6 Jungle `/jungle` [LoL]

Verdict band (top-half start rate), KPI strip (team, league blue, league red, two follow-up rates), cards "Where does the jungler start?" and "Where does the first scuttle follow?". Fixed to one season, so no window filter and a note says so. Hook `useJungle`.

#### 5.7 Objectives `/objectives` [LoL]

Filters window and side (macro counts). Cards: "When do turrets fall?", "Which turrets do they take?", "Where do they differ on dragons and vision?", "What did <league> <season> winners have first?". Sections: Turrets, "First objectives, by side" (uses `FilterBy` on side), "Dragons and vision". Hook `useObjectives`.

#### 5.8 Vision and fights `/maps` [LoL]

| Item | What it does |
| -- | -- |
| Segmented Kind, Side, View | kind (`KINDS`: wards and other kinds), side (all, blue, red), mode (density, dots, difference); local state |
| When filter | Game-phase buttons (`MapPhase`), disabled with a reason (`when-why`); minute bars of spots per minute |
| Two `MapPanel`s | Their map and the league map over `MAP_IMAGE` (Summoner's Rift); `HeatLayer` canvas with contours, dots, difference; hover tooltip, pinned cell; `ZoomFrame` with area buttons (`RIFT_AREAS`); `MapLegend`; caption with counts |
| "Which area do they favour?" | Area share bars with league tick; click an area filters map and list |
| "Where exactly?" | Table of busiest cells; row hover lights the cell on both maps; click pins it |

Hook `useMaps(team, kind, {window, phase})`; cell maths in `map-explorer.tsx` (`cellsOf`, `allSpots`, `mergeDiff`). Shares use the thin rule (under 8 games or 8 spots).

#### 5.9 Economy `/economy` [LoL]

Filters window and side (macro). Cards: "When do they pull ahead?" (gold by minute, minutes that 8+ games reached), "Which lane wins gold?", "Who farms more than the league?" (CS per minute at 15:00), "Do they win or lose turret plates?". Sections: "Lane gold at 15:00", "Creep score per minute at 15:00", "Turret plates per game". Hook `useEconomy`.

#### 5.10 Head to head `/matchup`

| Item | What it does | Hook |
| -- | -- | -- |
| Header | `<scouted> vs <yours>` via `useVersus`; Change team button; `TeamPair` tags | `useTeams` |
| Not set up | `NeedOpponent`, or `NotInData` when my team is `none` | `team-picker.tsx` |
| Preview with "gone" champions [LoL] | `usePreviewRoute(team, {opponent, gone})` returns lists with champions the coach marks as unavailable; chips in URL `gone`, each removable; picker uses `useChampions` | `usePreviewRoute` |
| Cards [LoL] | "What will X ban first?", "What will X pick first?", "Which bans did they aim at each other?", "What does <opp> open with?", "Which champions do both sides ban in their meetings?", "How did X start each game against Y?", "How do Y's side and pick order shift by game?" | `useMatchup` |
| Sections | "<opp> players a ban can leave without a comfort pick", "Their meetings" (picks per side with `Counts`) | `useMatchup` |
| List parts | `Bans`, `Counts` with icons and rates | `champion-lists.tsx` |

#### 5.11 Match report `/report` and report editor

| Item | What it does | Hook |
| -- | -- | -- |
| Header and actions | Title `<team> vs <opp>`, Change team, `ReportActions`: Print / Save as PDF (`globalThis.print()`), Light or Dark sheet picker, Edit toggle | `useFilters`, `useTeams` |
| Paper | A4-style sheet (`Paper`, `Cover`, `Topic page`, `Tiles`, `Tendencies`, `Plan`); dark paper prints its background (`DARK_PAGE` lol `#0a1428`); Riot notice and licence on paper | `report.tsx` |
| Sections | Cover (facts, "Main calls"), "The lineup" (with flags), "Bans and picks" plan, plus the champion "Draft plan" board | `useSheet(team, {opponent, window})`, `useChampions` |
| Missing opponent | `NeedOpponent`; `NotInData` when own team absent: report still works without the parts aimed at the coach |  |
| `ReportEditor` (`report-editor.tsx`, 1132 lines) [LoL champion pool and board] | Edit mode: inline text edit (`Ed`; Enter commits, Escape cancels), keep checkbox per tile (`PickBox`), dnd-kit drag to reorder or copy, click moves a tile one place earlier, section show/hide and order, per-section reset, "Add block" (Note, List of champions, Checklist, Map with draggable pins when `maps` given, planning Board), page-overflow measure against A4 (`PAGE_H`, `PAGE_W`), screen-reader announcements | zustand `useEditMode`; localStorage drafts |
| Editor keyboard | Arrow keys move pins and board tokens, Delete or Backspace removes, Enter adds a token | `report-editor.tsx` |
| Templates | Save current layout under a name, apply, delete (`report-templates:lol`); "Reset all" asks `confirm()` | `loadTemplates`, `saveTemplates` |
| Champion tray | Draggable champion chips from the pool prop | `Tray` |

#### 5.12 Accuracy `/accuracy` and About `/about`

Accuracy \[LoL draft tests\]: Season `Segmented`; cards "How often the real action was in our five" (tick = plain list of the five most picked or banned of the last 60 games), "Where in the draft do the lists hold?" (20 steps), "Does the draft add to the season record?"; "What is true across the league?" `LeagueFact` cards; collapsibles "Show all tests" and "Accuracy notes". Hook `useReference` (`staleTime` Infinity). About: `AboutTeam app="Draftbook" sibling="Roundbook, for VALORANT"` with a links list (`about.tsx`).

#### 5.13 Generic building blocks (`components/scout`)

`viz.tsx` (KpiStrip, Kpi, KpiStat, VerdictBand, Segmented, BarRows, Limited "show more", TableWrap, HeatCell, HeatLegend, CompareBars), `section.tsx` (Section, Panel, Card with `attn`, Grid2, EmptyState with remove buttons), `feature-tile.tsx` (Showcase, TileGrid, FeatureTile, Peek skeleton), `heat-layer.tsx` (canvas heat with contour levels, `nearestPoint`, `frameUV`), `map-zoom.tsx` (pan and zoom frame, area buttons, `MapTip`), `team-tag.tsx` (`TeamTag`, `TeamPair`), `why-text.tsx`, `start-blocks.tsx` (`SureCards`, `HeldStrip`, `GapList`).

### 6. Keyboard, motion, print notes

- Global listeners: `intro.tsx` (`keydown` skips the intro); `pixel-map.tsx` (resize, pointermove, pointerleave, `matchMedia` change). No app-wide shortcuts.
- Local keyboard: report editor (above); dropdown handling in `filter-panel.tsx`; dialog handling in `team-picker.tsx` (I did not read its key handling in detail).
- Print: `globalThis.print()` only in `ReportActions`; `print:hidden` on aside, header, footer; `.no-print` on page actions; covered by `e2e/report-print.spec.ts`.
- Motion: `MotionConfig reducedMotion="user"`; `motion.css` and `.page-in`; nav indicator layout animation; intro and pixel map honour `prefers-reduced-motion`.
- Tests: Vitest in `src/lib` (6 files); Playwright in `e2e/` (axe included).

### 7. `components/scout` files (31, sizes in KB)

about 3.4, champion-icon 4.1, champion-lists 2.2, draft-board 16.5, draft-calls 3.1, draft-detail 7.1, error-screens 10.7, feature-tile 3.6, filter-panel 27.4, habits-extra 8.2, heat-layer 7.1, intro 5.2, lane-leaders 3.2, lol-filters 6.6, map-explorer 10.8, map-zoom 6.4, opponent-select 1.9, pixel-field 2.2, pixel-map 5.4, player-flag 0.5, rate 1.7, report-editor 58.3, report 10.2, section 2.4, shell 13.4, start-blocks 7.0, team-picker 17.9, team-tag 1.5, theme-toggle 1.0, viz 11.8, why-text 1.0.

### 8. Files marked as shared with the VAL app

Comments in `lib/query.ts`, `lib/report-store.ts`, `components/scout/error-screens.tsx` and `components/scout/team-picker.tsx` say "Same file in both apps" or "both contracts". These are likely identical or close to VAL's versions: diff them first.

### 9. Not verified

Page bodies of `players`, `economy`, `objectives`, `accuracy`, `matchup`, `maps` were summarised from card titles, hook calls and grep, not read line by line. Whether `recharts`, `react-markdown`, `zod` are imported was not checked.

## Components, design system, styling and colors

Source: `C:/Users/FSOS/Desktop/Hackathon/wt-lol-frontend/frontend/src`, branch `refactor/lol-frontend`. Paths below are relative to that folder unless stated. `index.css` is `src/index.css`. Read only, nothing run.

Two facts to know first:

- The LoL app holds both game palettes. `<html data-game="lol">` is hard coded in `frontend/index.html:2`; the `[data-game="val"]` blocks (`index.css:157-183`, `223-249`) exist but are not active for LoL. Only the `lol` values are "LoL's own". The `val` rows are listed in section 1.4 for completeness.
- No `design-system/` folder and no `tokens.css` exist anywhere in the repo (searched `wt-lol-frontend` outside node_modules). `index.css:1` says "the reference copy lives with the design research", that copy is not in this repo. Frontend docs: `docs/refactor/PROGRESS.md`, `frontend/AGENTS.md`, `docs/decisions.md`, `docs/features.md`.

### 1. Styling approach

| Item | What it is | Where |
| -- | -- | -- |
| Tailwind | v4 (`tailwindcss ^4.3.5`), CSS-first, no tailwind.config (`components.json` `tailwind.config: ""`) | `frontend/package.json`, `frontend/components.json:7-9` |
| Imports | `@import "tailwindcss"`, `"tw-animate-css"`, `"shadcn/tailwind.css"`, `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono` | `index.css:2-7` |
| Dark variant | `@custom-variant dark (&:is(.dark *))`. Nothing sets a `.dark` class and no `dark:` utility is used, so it is dead; theme runs on `data-theme` | `index.css:9` |
| `@theme` | shadow-1/2/3 as stacked `rgb(var(--shadow-ink) / a)` | `index.css:13-17` |
| `@theme inline` | fonts, all `--color-*` aliases to the plain vars, radii, type scale | `index.css:20-87` |
| `@layer base` | `* { border-border outline-ring/50 }`, `html, body` overflow-x clip, body `bg-background text-foreground font-sans text-body antialiased` + tabular-nums, `.xn` sample text (`--muted-foreground`) | `index.css:258-263` |
| `@layer components` | `.bar-fill`, `.row-live`, `.lift` (hover lift) | `index.css:266-273` |
| `@utility` | none |  |
| Print | `@page` margin boxes (hex literals), white body, hide aside/canvas | `index.css:281-294` |
| style.css files | `index.css` (tokens, base, print), `motion.css` (23 lines: nav, chip, intro), `report-editor.css` (232 lines: A4 sheet, editor chrome, dark sheet). Imported in `main.tsx:6-8` |  |

Fonts: `--font-sans` "Inter Variable" then system-ui; `--font-heading` = sans; `--font-mono` "JetBrains Mono Variable" (`index.css:21-23`). `font-mono` used 4 times in TSX.

Type scale (`index.css:72-86`, size/line-height): caption 12/16, label 12/16, body 13/20, section 15/22, kpi 20/24, page 28/34, answer 32/38.

Radius (`index.css:66-70`): chip 3px, sm 4px, md 6px, lg 8px, xl 10px. `--radius: 0.5rem` at `index.css:123`.

Shadow (`index.css:13-18`): light only, ink tint `--shadow-ink` (lol light `10 20 40`, `index.css:195`). Dark: `--shadow-1..3: 0 0 #0000` and `--lift-bg: var(--raised)` (`index.css:18`), `--lift-bg: var(--card)` in `:root` (`index.css:124`). 32 `shadow-1/2/3` uses in TSX.

Spacing: Tailwind default scale; no custom spacing tokens. Report sheet uses mm/pt.

Motion:

- Reduced motion: `index.css:275-277` cuts all animation and transition to 0.01ms. `motion.css:4` wraps nav-item and chip-in in `prefers-reduced-motion: no-preference`. Pixel map and heat layer check `matchMedia('(prefers-reduced-motion: reduce)')` (`pixel-map.tsx:46`, `heat-layer.tsx:124`).
- Keyframes: `chip-in` (scale .94, 220ms), `intro-mark`, `intro-run` (`motion.css:8,20,21`). `animate-pulse` skeletons on `bg-accent-tint` (`feature-tile.tsx:63`, `shell.tsx:288`, `start-blocks.tsx:26`, `routes/matchup.tsx:246`).
- Transitions: `.bar-fill` width 300ms, `.row-live` bg 120ms, `.lift` 150ms (`index.css:267-272`), `.nav-item` color 150ms (`motion.css:5`), intro slide 500ms (`motion.css:11`).
- No scroll reveal (`index.css:265`, `motion.css:1` say nothing enters on load or scroll). The nav marker glide uses `motion/react` `layoutId` (`shell.tsx:192`).
- Canvas background: `PixelMap` (`pixel-map.tsx`), intro map (`intro.tsx`), `PixelField` (`pixel-field.tsx`).

Scrollbars: no custom scrollbar CSS (no `scrollbar-*`, no `::-webkit-scrollbar`) in any CSS or TSX. One scroll mask: `[mask-image:linear-gradient(to_right,black_85%,transparent)]` at `shell.tsx:160`.

### 2. Theme mechanism

| Item | Value | Where |
| -- | -- | -- |
| Attribute | `data-theme="light"` or `"dark"` on `<html>`; game on `data-game="lol"` | `index.html:2,9`, `theme-toggle.tsx:15` |
| Default / bootstrap | inline script reads `localStorage.getItem('theme')`, else `matchMedia('(prefers-color-scheme: light)')` gives light, else dark. try/catch for blocked storage | `frontend/index.html:6-10` |
| Storage key | `theme` (values `dark`, `light`) | `index.html:8`, `theme-toggle.tsx:17` |
| Toggle | `ThemeToggle` sets `dataset.theme`, writes storage, Sun/Moon icon, `hover:bg-accent hover:text-foreground`, `text-muted-foreground` | `theme-toggle.tsx:5-27` |
| CSS | dark = no `data-theme="light"` (so `:root` + `[data-game=lol]`); light = `[data-theme="light"]` and `[data-game="lol"][data-theme="light"]` | `index.css:186-221` |
| `color-scheme` | `dark` in `:root` (`index.css:125`), `light` in `[data-theme="light"]` (`index.css:191`) |  |
| Logos | `.logo-dark`/`.logo-light` swapped by `[data-theme="light"]` (`index.css:252-254`); files `public/logo-lol.png`, `logo-lol-light.png`; `shell.tsx:64-65`, `intro.tsx:129-130` |  |
| Report sheet theme | separate: `.paper` is light by default, `data-sheet="dark"` for a dark sheet; stored under `report-sheet-theme` (`lib/report-store.ts:40,42`); toggle in `report.tsx:50-52` |  |

### 3. Component library

No `components/ui` folder; `components.json` is shadcn style `radix-nova`, baseColor neutral, aliases `@/components/ui` (folder absent). `cva` and `class-variance-authority` are in package.json but unused (grep found no `cva(`). Class variants are written by hand with `cn()` (`lib/utils.ts`: re-export of `cn` from package `cn`) and small class-map constants (`TINT`, `TEXT`, `TOP`, `LINE` in `draft-board.tsx:26-30`; `chip()` in `filter-panel.tsx:64-69`; `menu` in `filter-panel.tsx:163`; `button`/`primary` in `error-screens.tsx:9-10`). Only radix import: `Popover` from `radix-ui` (`filter-panel.tsx:2`). Icons: `lucide-react`. Charts: `recharts` (accuracy, economy) and hand-built SVG (objectives) and CSS bars (viz).

House components in `components/scout` (31 files):

| Component | File | Role |
| -- | -- | -- |
| Shell, nav, TeamCard | `shell.tsx` | app frame, sidebar/row nav, scouted team card |
| ThemeToggle | `theme-toggle.tsx` | light/dark button |
| FilterPanel, chip, popovers | `filter-panel.tsx` | per-page filters, active-filter chips, all-filters popover/dialog |
| LolFilters, FilterBy | `lol-filters.tsx` | LoL filter set, side/game toggle button |
| TeamPicker, OpponentSelect | `team-picker.tsx`, `opponent-select.tsx` | team dialog and opponent pick |
| TeamTag, TeamPair | `team-tag.tsx` | neutral tag badge, scouted one outlined brand |
| Section, KpiStat | `section.tsx` | page blocks, retry buttons |
| viz (Rate bars, BarRows, SegBtns, heat table, legend) | `viz.tsx`, `rate.tsx` | bars with league tick, hatch for thin samples, segmented buttons |
| DraftBoard, DraftCalls, DraftDetail | `draft-board.tsx`, `draft-calls.tsx`, `draft-detail.tsx` | 20-step draft by side |
| MapExplorer, MapZoom, HeatLayer | `map-explorer.tsx`, `map-zoom.tsx`, `heat-layer.tsx` | map, zoom, canvas heat |
| PixelMap, PixelField, Intro | `pixel-map.tsx`, `pixel-field.tsx`, `intro.tsx` | canvas background, band, load screen |
| ChampionIcon, PlayerFlag | `champion-icon.tsx`, `player-flag.tsx` | icons |
| FeatureTile, StartBlocks | `feature-tile.tsx`, `start-blocks.tsx` | start page tiles |
| Report, ReportEditor | `report.tsx`, `report-editor.tsx` | A4 sheet, print, editor |
| ErrorScreens, About, WhyText, LaneLeaders, ChampionLists, HabitsExtra | same names | misc pages and blocks |

### 4. COLOR INVENTORY

#### 4.1 Token definitions (LoL). Dark is the default, light overrides.

Names with no per-game override are defined once in `:root` (`index.css:89-126`) as aliases to the `--ink-*` ramp, so their value follows the ink ramp. Resolved values below.

Ink ramp (`--ink-1..12`), the source of most tokens:

| Var | Dark (`[data-game="lol"]`, `index.css:129-141`) | Light (`[data-game="lol"][data-theme="light"]`, `index.css:194-207`) |
| -- | -- | -- |
| --ink-1 | #0a1428 (130) | #f3f6f9 (196) |
| --ink-2 | #111c2e (131) | #ffffff (197) |
| --ink-3 | #1a2636 (132) | #eaf0f4 (198) |
| --ink-4 | #0a323c (133) | #e1f3f2 (199) |
| --ink-5 | #1e2d40 (134) | #dfe5eb (200) |
| --ink-6 | #2c3548 (135) | #d9e0e7 (201) |
| --ink-7 | #3c4a60 (136) | #bfc9d3 (202) |
| --ink-8 | #5b6a80 (137) | #8593a3 (203) |
| --ink-9 | #785a28 (138) | #785a28 (204) |
| --ink-10 | #96a0b0 (139) | #5c6878 (205) |
| --ink-11 | #c3cbd7 (140) | #3a4656 (206) |
| --ink-12 | #f0e6d2 (141) | #0a1428 (207) |
| --shadow-ink | not set (shadows are `0 0 #0000`) | 10 20 40 (195) |

shadcn-style and Scout tokens (definition at `:root` line; resolved dark / light):

| Token | Definition | Dark | Light |
| -- | -- | -- | -- |
| --background | `var(--ink-1)` (92) | #0a1428 | #f3f6f9 |
| --foreground | `var(--ink-12)` (93) | #f0e6d2 | #0a1428 |
| --card | `var(--ink-2)` (94) | #111c2e | #ffffff |
| --card-foreground | `var(--ink-12)` (95) | #f0e6d2 | #0a1428 |
| --popover | `var(--ink-3)` (96) | #1a2636 | #eaf0f4 |
| --popover-foreground | `var(--ink-12)` (97) | #f0e6d2 | #0a1428 |
| --raised | `var(--ink-3)` (98) | #1a2636 | #eaf0f4 |
| --primary | literal in lol block (142), light override (208) | #0ac8b9 | #007c8a |
| --primary-foreground | (143), light (209) | #010a13 | #ffffff |
| --secondary | `var(--ink-4)` (99) | #0a323c | #e1f3f2 |
| --secondary-foreground | `var(--ink-12)` (100) | #f0e6d2 | #0a1428 |
| --muted | `var(--ink-4)` (101) | #0a323c | #e1f3f2 |
| --muted-foreground | `var(--ink-11)` (102) | #c3cbd7 | #3a4656 |
| --faint | `var(--ink-10)` (103) | #96a0b0 | #5c6878 |
| --accent | `var(--ink-4)` (104, hover surface) | #0a323c | #e1f3f2 |
| --accent-foreground | `var(--ink-12)` (105) | #f0e6d2 | #0a1428 |
| --border | `var(--ink-6)` (106) | #2c3548 | #d9e0e7 |
| --line-strong | `var(--ink-7)` (107) | #3c4a60 | #bfc9d3 |
| --input | `var(--ink-8)` (108) | #5b6a80 | #8593a3 |
| --ring | `#6aa8ff` (109); light `#2f6fd6` (188) | #6aa8ff | #2f6fd6 |
| --track | `var(--ink-5)` (110) | #1e2d40 | #dfe5eb |
| --positive | `#56c68c` (112); light `#1f8a55` (189) | #56c68c | #1f8a55 |
| --negative | `#f59896` (113); light `#c0392b` (190) | #f59896 | #c0392b |
| --destructive | `var(--negative)` (114) | #f59896 | #c0392b |
| --snow | `var(--ink-12)` (90); light `#9fb4c8` (187) | #f0e6d2 | #9fb4c8 |
| --lift-bg | `var(--card)` (124); dark rule `var(--raised)` (18) | #1a2636 | #ffffff |
| --accent-text | (144), light (210) | #0ac8b9 | #007c8a |
| --accent-tint | (145), light (211) | rgb(10 200 185 / 0.12) | rgb(3 151 171 / 0.1) |
| --brand | (146), light (212) | #0ac8b9 | #007c8a |
| --brand-2 | (147), light (213) | #0ac8b9 | #007c8a |
| --brand-3 | (148), light (214) | #0397ab | #0ac8b9 |
| --side-1 (blue side) | (149), light (215) | #0ac8b9 | #0397ab |
| --side-2 (red side) | (150), light (216) | #e84057 | #d13650 |
| --gold | (151), light (217) | #c8aa6e | #8a6a2e |
| --chart-1 | lol (152), light (218); base `var(--ink-11)` (117) overridden | #0ac8b9 | #0397ab |
| --chart-2 | lol (153), light (219); base `var(--ink-9)` (118) | #c8aa6e | #b08d4a |
| --chart-3 | lol (154), light (220); base `var(--ink-8)` (119) | #0397ab | #6fc7c9 |
| --chart-4 | `var(--ink-7)` (120), no override | #3c4a60 | #bfc9d3 |
| --chart-5 | `var(--ink-5)` (121), no override | #1e2d40 | #dfe5eb |
| --radius, --lift-bg, color-scheme | `0.5rem` (123), `dark` (125), `light` (191) |  |  |

Not defined (shadcn names absent): `--destructive-foreground`, `--sidebar-*`, `--chart-*` beyond 5. `--color-*` aliases at `index.css:26-63` map every token above to a Tailwind color name (`bg-raised`, `text-faint`, `text-accent-text`, `bg-accent-tint`, `text-brand`, `text-brand-2`, `bg-side-1`, `bg-side-2`, `text-gold`, `text-positive`, `text-negative`, `bg-track`, `border-line-strong`). `--brand-3` and `--accent-foreground` have no `--color-*` alias and no class use. `--muted` has an alias but `bg-muted` is not used in TSX. `--snow` is read by canvas code only.

#### 4.2 report-editor.css tokens (the paper). These override the same var names inside `.paper`.

| Scope | Values | Line |
| -- | -- | -- |
| `.paper` base (light sheet) | --background #fff, --card #fff, --popover #fff, --foreground #0e1624, --card-foreground #0e1624, --muted-foreground #3b4655, --faint #586372, --border #d8dee5, --line-strong #8d98a5, --track #e8ecf0, --secondary #eef1f4, --raised #f4f6f8, --accent #f1f4f7, --accent-tint #f4f6f8, --input #8d98a5, --primary-foreground #fff | `report-editor.css:4-7` |
| `[data-game="lol"] .paper` | --brand #8a6a2e, --brand-2 #007c8a, --chart-1 #0397ab, --chart-2 #b08d4a, --chart-3 #8d98a5, --side-1 #0397ab, --side-2 #d13650, --primary #8a6a2e | `:14` |
| `[data-game="lol"] .paper[data-sheet="dark"]` | --background #0a1428, --card #111c2e, --popover #111c2e, --foreground #f0e6d2, --card-foreground #f0e6d2, --muted-foreground #cdbe91, --faint #a09b8c, --border #2c3548, --line-strong #3c4a60, --track #1e2d40, --secondary #1a2636, --raised #111c2e, --accent #0a323c, --accent-tint rgb(10 200 185 / .12), --input #5b6a80, --primary #c8aa6e, --primary-foreground #010a13, --brand #c8aa6e, --brand-2 #0ac8b9, --chart-1 #0ac8b9, --chart-2 #c8aa6e, --chart-3 #5b6a80, --side-1 #0ac8b9, --side-2 #e84057 | `:203-209` |
| `.paper[data-sheet="dark"] .rp-opimg` | `filter: invert(1) brightness(1.15)` | `:218` |
| other literals in the file | `.ed-ghost` `box-shadow: 0 6px 16px rgb(0 0 0 / .25)` (`:109`); `.ed-lifted` and `.ed-target` use `--primary`; no other hex outside the blocks above |  |

#### 4.3 Colors outside tokens (non-token color uses)

Everything else in TSX uses tokens through Tailwind classes or `var(--x)`. Literals, mixes and fixed alphas:

| # | Where (file:line) | Color | Context |
| -- | -- | -- | -- |
| 1 | `index.css:284` | #586372, border #d8dee5 | print `@page` bottom-left margin box |
| 2 | `index.css:285` | #586372, border #d8dee5 | print `@page` bottom-right margin box |
| 3 | `index.css:287` | #fff | print html/body background |
| 4 | `report.tsx:67` | #0a1428 (lol), #0f1923 (val) | `DARK_PAGE` dark sheet page colour; fallback `#0e1624` at `:76` |
| 5 | `report.tsx:71` | #a7b0bc (dark), #586372 (light) | print margin text colour |
| 6 | `report.tsx:71` | #3c4a60 (dark), #d8dee5 (light) | print margin border |
| 7 | `report.tsx:76` | #0e1624 fallback, `#fff` | `@page` background |
| 8 | `filter-panel.tsx:510` | `backdrop:bg-black/50` (opacity 50%) | mobile filter dialog backdrop |
| 9 | `team-picker.tsx:122` | `bg-black/50` backdrop | team dialog backdrop |
| 10 | `draft-board.tsx:26` | `bg-[color-mix(in_srgb,var(--side-1)_10%,var(--card))]` and the `--side-2` twin | TINT blue/red side tint |
| 11 | `draft-board.tsx:29` | `text-[color-mix(in_srgb,var(--side-1)_65%,var(--foreground))]` and `--side-2` twin | TEXT blue/red side text |
| 12 | `heat-layer.tsx:7` | HEAT_RAMP: `var(--chart-3)`, `var(--chart-1)`, `color-mix(in oklab, var(--brand-2) 30%, var(--chart-1))`, `color-mix(in oklab, var(--foreground) 40%, var(--chart-1))` | default heat scale |
| 13 | `heat-layer.tsx:144` | `color-mix(in oklab, <stop> 55% or 100%, transparent)` | heat legend gradient |
| 14 | `heat-layer.tsx:82-95` | contour line: `--foreground` mixed 15% into pixel; alpha `smooth(0.04,0.5,t) * opacity (0.85 default)` | canvas contours |
| 15 | `map-explorer.tsx:140` | ramp `['var(--chart-3)','var(--chart-1)','var(--foreground)']` | "more than league" heat |
| 16 | `map-explorer.tsx:141` | ramp `['var(--side-2)','var(--side-2)','var(--foreground)']` | "fewer than league" heat |
| 17 | `viz.tsx:8` | `repeating-linear-gradient(45deg, var(--chart-3) 0 3px, transparent 3px 6px)` | HATCH for thin samples |
| 18 | `viz.tsx:190` | `repeating-linear-gradient(45deg, var(--track) 0 3px, transparent 3px 6px)` | empty heat cell |
| 19 | `viz.tsx:191` | `color-mix(in srgb, var(--chart-1) max(8, p*0.45)%, var(--card))` | heat table cell shade |
| 20 | `viz.tsx:208` | gradient `color-mix(chart-1 8%, card)` to `color-mix(chart-1 45%, card)` | heat legend |
| 21 | `viz.tsx:210` | track hatch (as 18) | legend swatch |
| 22 | `viz.tsx:130` | `var(--${tone})`, tone is `chart-1`, `chart-2`, `chart-3`, `side-1` or `side-2` | BarRows fill |
| 23 | `viz.tsx:228-229` | `'var(--chart-1)'` (Them), `'var(--chart-3)'` (League) | two-bar compare |
| 24 | `champion-icon.tsx:43` | `bg-[linear-gradient(90deg,var(--card),transparent_70%)]` | fade over splash |
| 25 | `champion-icon.tsx:23` | `bg-background/90` | badge overlay |
| 26 | `shell.tsx:133` | `bg-background/60` | TeamCard surface |
| 27 | `filter-panel.tsx:383`; `feature-tile.tsx:49` | `border-brand/40`; `border-brand/50` | divider in applied chip; lead tile border |
| 28 | `draft-calls.tsx:47` | `bg-chart-1` with inline `opacity` 0.12 thin, else `0.1 + 0.35 * x/n` | share cell fill |
| 29 | `economy.tsx:185` | `var(--chart-3)` if lead >= 0 else `var(--side-2)` | lead bar |
| 30 | `economy.tsx:220-242` | recharts: grid `var(--border)`, axes `var(--border)`, ticks `var(--muted-foreground)`, ref lines `var(--line-strong)`, losses `var(--side-2)` dashed 5 4, wins `var(--chart-3)`, lead `var(--brand)` width 2.5 | gold lead chart |
| 31 | `accuracy.tsx:130-145` | axes `var(--border)`, ticks `var(--muted-foreground)`, cursor `var(--accent-tint)`, bars `var(--chart-3)` (ban) / `var(--chart-1)` | accuracy bar chart |
| 32 | `objectives.tsx:203-231` | SVG: `stroke-border`, `fill-muted-foreground`, `fill-foreground`, `fill-card`, `fill-chart-1` (they take it), `fill-side-2` (they lose theirs), `stroke-chart-3` (league), legend `bg-side-2`, `border-chart-3` | timeline dots |
| 33 | `pixel-map.tsx:50-101` | canvas `fillStyle` = `--brand` cells at alpha BASE 0.05, DRIFT +0.035, GLOW +0.16 (pointer); flakes = `--snow`, alpha 0.2-0.55 | page background |
| 34 | `intro.tsx:89-107` | canvas: `--brand` map cells (alpha 0.34 + ...), `--muted-foreground` filler (alpha 0.025-0.165) | load screen |
| 35 | `pixel-field.tsx:22-40` | canvas squares: `--brand`, `--brand-2`, `--brand-3`; 70% `--snow` when `SNOW = true`; alpha `p.a * 0.5`, fades right | header/page-head band |
| 36 | `motion.css:18` | `linear-gradient(90deg, var(--brand), var(--brand-2), var(--brand-3))` | intro load bar |
| 37 | `motion.css:9,11,14,17` | `--accent-tint` nav marker, `--background` intro, `--track` bar | intro/nav |
| 38 | `report-editor.css:109` | `rgb(0 0 0 / .25)` | drag ghost shadow |

Not found in the app: hsl(), oklch() literals, `d3-scale-chromatic` imports (installed, `package.json:28-29`, but no import in `src`), Tailwind palette classes (`red-500` etc.) other than `black/50`, arbitrary hex `bg-[#...]`, SVG fill/stroke hex, inline `style` hex. `color-mix` appears only in rows 10-13 and 19-20. The count above is 38 rows; about 22 are hex, rgb or `black` literals or print/sheet values (rows 1-9, 38 plus the report-editor.css blocks), the rest are token compositions.

Totals by kind: literal hex/rgb colors outside `.paper` blocks: 12 distinct hex values (`#586372 #d8dee5 #fff #0a1428 #0f1923 #0e1624 #a7b0bc #3c4a60` plus rgb black x2); mixes and gradients of tokens: 14 expressions; canvas colour reads of tokens: 4 files; tokens plus fixed alpha: 5 (`/90`, `/60`, `/40`, `/50`, `black/50` x2).

Token class use counts in TSX (from `bg|text|border|ring|fill|stroke|outline|divide` patterns): text-muted-foreground 136, border-border 97, text-faint 86, text-foreground 38, bg-card 37, outline-ring 27, bg-accent 20, border-input 19, bg-primary 11, text-primary-foreground 10, bg-track 10, text-gold 9, bg-chart-1 9, border-brand 9, bg-accent-tint 9, bg-background 8, bg-popover 6, text-accent-text 5, text-brand-2 4, ring-brand 4, divide-border 4, bg-side-2 4, bg-secondary 4, bg-foreground 4, text-negative 3, text-brand 2, ring-foreground 2, bg-side-1 2, bg-border 2, text-popover-foreground 1, text-side-2 1, border-side-1 1, border-side-2 1, border-line-strong 1, border-chart-3 1, bg-chart-3 1, plus the fill and stroke ones in row 32. `text-positive` is never used. `--chart-2` is used only through `BarRows tone` and the heat/bar code; `--chart-4`, `--chart-5` and `--destructive` have no class use.

#### 4.4 VAL palette (inactive in LoL, carried in the same file)

`[data-game="val"]` dark `index.css:157-183`, light `223-249`; `.paper` val `report-editor.css:15,210-216`. Values: ink-1 #0f1923, primary/brand/side-1 #ff4655, side-2 #3ad6b8, text #ece8e1, brand-3 #ba3a46, gold = ink-12. Not part of the "LoL's own" list; this is what the port would bring in, so do not let it overwrite the `lol` block.

### 5. State colors

| State | Look | Token and file:line |
| -- | -- | -- |
| Focus-visible | 2px outline, `outline-ring` (#6aa8ff dark, #2f6fd6 light) on buttons, links, chips. Base rule gives every element `outline-ring/50` | `index.css:259`; 27 uses, e.g. `filter-panel.tsx:66`, `error-screens.tsx:9`, `team-picker.tsx:194` |
| Focus (editor) | `outline: 2px solid var(--ring)`, offset 2px (1px on tokens) | `report-editor.css:108,134,167,180` |
| Hover, ghost button | `hover:bg-accent` (#0a323c dark, #e1f3f2 light), often with `hover:text-foreground` | `theme-toggle.tsx:13`, `filter-panel.tsx:133,146,372`, `team-picker.tsx:76,129,299`, `about.tsx:52`, `routes/index.tsx:138`, `matchup.tsx:32` |
| Hover, text button | `text-muted-foreground` to `hover:text-foreground` | `lane-leaders.tsx:16`, `viz.tsx:104`, `shell.tsx:186` |
| Hover, chip | `border-border` to `hover:border-input`, text to foreground | `filter-panel.tsx:67`, `map-zoom.tsx:60`, `routes/maps.tsx:61` |
| Hover, primary button | `hover:opacity-90` (no colour change) | `error-screens.tsx:10`, `section.tsx:42`, `team-picker.tsx:339`, `report.tsx:36` |
| Hover, secondary button | `hover:border-brand` | `error-screens.tsx:9` |
| Hover, links | `hover:underline`; `hover:text-brand-2` on team card; `group-hover:text-accent-text` icon | `shell.tsx:135`, `about.tsx:61`, `start-blocks.tsx:45` |
| Hover, row/tile | `.row-live:hover` background `--accent-tint`; `.lift:hover` shadow-2 + `border-color: --line-strong` + `background-color: --lift-bg`, only for `(hover: hover) and (pointer: fine)` | `index.css:269,272` |
| Hover, editor | `.ed-btn:hover`, `.ed-reset:hover`, `.ed-grab:hover` bg `--secondary` text `--foreground`; `.ed-text:hover` bg `--accent` | `report-editor.css:114,131,152,148` |
| Active (pressed) | no `active:` utilities anywhere |  |
| Selected / aria-pressed, chip | `border-brand bg-accent-tint font-medium text-foreground` | `filter-panel.tsx:67`, `map-zoom.tsx:60`, `routes/maps.tsx:61`; applied filter chip `filter-panel.tsx:370` |
| Selected, segmented | `bg-primary text-primary-foreground` (teal pill); off: `text-muted-foreground hover:text-foreground` | `viz.tsx:104`, `lane-leaders.tsx:36`, `routes/draft.tsx:185` |
| Selected, toggle | `bg-secondary font-medium text-foreground` | `report.tsx:52`, `report-editor.tsx:125` |
| Selected, card | `border-brand bg-card ring-1 ring-brand` (team); `border-brand` (draft game tab); `ring-2 ring-brand` (next draft step) | `team-picker.tsx:52`, `draft-board.tsx:275,55,91` |
| Selected, nav | active link `text-foreground` + `.nav-ind` fill `--accent-tint`; featured tile active `border-brand bg-accent-tint` | `shell.tsx:182-192,168`, `motion.css:9` |
| Selected, map point | `ring-2 ring-foreground` | `map-explorer.tsx:110,205` |
| Selected, editor | `.ed-tray-item[aria-pressed="true"]` border and 1px ring `--primary`; `.ed-target` outline `--primary`; `.ed-lifted` ring `--primary` | `report-editor.css:121,118,101` |
| aria-selected (listbox) | `aria-selected` set at `draft-board.tsx:176,272` and `filter-panel.tsx:130,143`; its look follows the classes above |  |
| Disabled / off | `opacity-45` + `cursor-not-allowed` (chips, picker cards, filters); `opacity-40` (`team-picker.tsx:76,79`, `draft.tsx:134`); `opacity-50` (`report.tsx:36`); `opacity-60` group (`viz.tsx:96`); editor `.ed-icon:disabled` opacity .35; hidden section `.ed-off` opacity .4 | `filter-panel.tsx:68`, `routes/maps.tsx:61` |
| Check mark / row dot | `text-brand` (`filter-panel.tsx:148`); nav icon `text-brand` (`shell.tsx:170`) |  |
| Error text | `text-negative` (#f59896 / #c0392b) | `routes/draft.tsx:241,505`, `champion-icon.tsx:23` |
| Skeleton | `animate-pulse bg-accent-tint` | see section 1 |
| Placeholder | editor `.ed-text:empty::before` colour `--faint` (`report-editor.css:150`) |  |
| Selection color | none set |  |

### 6. Data colors

| Kind | Color | Where |
| -- | -- | -- |
| Team colors from API | none. `TeamTag` is a neutral badge, "never a logo, never a team colour"; scouted team gets `border-brand`, others `border-line-strong text-muted-foreground`. Logos left out of frontend | `team-tag.tsx:3,9` |
| Side, blue | `--side-1` #0ac8b9 dark / #0397ab light. Classes `border-t-side-1`, `border-side-1`, `bg-side-1`, tint 10%, text mix 65% | `draft-board.tsx:26-30`, `map-explorer.tsx:156,218` |
| Side, red | `--side-2` #e84057 dark / #d13650 light. `bg-side-2`, `text-side-2`, `fill-side-2`, `border-side-2`, heat "fewer" ramp, losses line | `draft-board.tsx:26-30`, `map-explorer.tsx:141,156,221,233`, `economy.tsx:185,240,249`, `objectives.tsx:223,232` |
| Role / lane | no role or lane colours. Roles are shown as text and `bg-primary` pills (`lane-leaders.tsx:36`) |  |
| Win / loss | no green/red pair. Winner pick = `bg-primary` (`draft.tsx:185`); gold line chart: wins `--chart-3` solid, losses `--side-2` dashed, lead `--brand` (`economy.tsx:240-242`); positive gold `text-gold` (`--gold` #c8aa6e / #8a6a2e). `--positive` and `--negative` exist; `--positive` unused. The rule at `index.css:113`: deltas use sign and arrow, never red/green |  |
| Bars | share `bg-chart-1`; league tick `bg-foreground`; thin sample hatch `--chart-3`; track `bg-track` | `rate.tsx:34`, `viz.tsx:36-37,130-131`, `routes/maps.tsx:263-264` |
| Heat scales | default `--chart-3` > `--chart-1` > mix(brand-2 30%, chart-1) > mix(foreground 40%, chart-1) (`heat-layer.tsx:7`); diff map ramps in rows 15-16; legend row 13; table shading rows 19-20 |  |
| Gold / highlight | `text-gold` (9 uses: `lane-leaders.tsx:52`, `routes/draft.tsx:366,419,472`, `routes/economy.tsx:43,53,106,190,247`) |  |
| Background art | brand-teal pixel map and snow in `--snow` (cream in dark, #9fb4c8 in light) | `pixel-map.tsx`, `pixel-field.tsx` |
| Logo | PNG per theme, `public/logo-lol.png`, `logo-lol-light.png`; map source `public/bg-map.png` |  |

Not checked: contrast ratios, and the `docs/` markdown for colour notes beyond `PROGRESS.md`. `frontend/e2e` files were not scanned for colour assertions.

## API contract: LoL old vs new, and LoL vs Val

Sources: old LoL = `git show 86118f8:contract/openapi.json`; new LoL = `wt-lol-frontend/contract/openapi.json`; Val = `wt-val-src/contract/openapi.json` (47187e2b). Method: JSON diff of paths, parameters, response schemas and `components.schemas` (scripts in the scratchpad `analysis/tmp/`). `frontend/src/api/generated.ts` still matches the OLD contract (hooks `useLanes`, `useDraftHabits`, `useFearless` GET, `useJungle`, `usePreviewRoute`, `useLedger`).

Totals: 6 operations removed, 9 added, 4 with parameter changes, about 10 with changed response bodies; schemas 29 removed, 48 added, 44 changed.

### 1. LoL old vs new

#### 1.1 Operations removed (old only)

| Method + path | operationId | Replaced by |
| -- | -- | -- |
| GET /api/champions/{champion}/lanes | lanes | GET /api/champions/{champion}/lane-counters (lane_counters, `role` query, schema LaneCounters, not the same shape as LaneAnswers) |
| GET /api/teams/{team}/draft-habits | draft_habits | GET /api/teams/{team}/habits (operationId stays `draft_habits`, so the generated hook is still `useDraftHabits`; body is HabitsOut) |
| GET /api/teams/{team}/fearless | fearless | none per team; the series ledger moved to POST /api/draft/fearless |
| GET /api/teams/{team}/jungle | jungle | none; `Jungle` is now a field inside ObjectivesOut |
| GET /api/teams/{team}/preview | preview_route | GET /api/teams/{team}/forecast (forecast_route, params `opponent`, `gone`, schema Forecast) |
| POST /api/draft/ledger | ledger | POST /api/draft/fearless (operationId `fearless`, response schema still `Ledger`) |

Trap: the operationId `fearless` now names the POST, so `useFearless` flips from a GET query hook to a mutation hook. Old `useLedger` becomes `useFearless`.

#### 1.2 Operations added

| Method + path | operationId | Response |
| -- | -- | -- |
| GET /api/countries | countries | CountriesOut |
| GET /api/teams/{team}/flags | flags | FlagsOut (params `window`) |
| GET /api/teams/{team}/forecast | forecast_route | Forecast |
| GET /api/teams/{team}/habits | draft_habits | HabitsOut (params `window`, `side`, `game_number`) |
| GET /api/teams/{team}/history | history | HistoryOut (params `window`, `opponent`, `champion`, `patch`) |
| GET /api/teams/{team}/protect | protect | ProtectOut (params `window`) |
| GET /api/teams/{team}/replay | replay | ReplayOut or ReplayIndexOut (param `series`) |
| GET /api/champions/{champion}/lane-counters | lane_counters | LaneCounters |
| POST /api/draft/fearless | fearless | Ledger |

#### 1.3 Parameter changes (same path)

| Operation | Change |
| -- | -- |
| GET /teams/{team}/economy | added `player` (string, max 40), `role` (Role) |
| GET /teams/{team}/players | added `player`, `role`, `champion` (string, max 40) |
| GET /teams/{team}/matchup | `opponent` text only: same team is 422 `same_team`, no games is 422 `invalid_opponent` (was 422 `reason`) |
| GET /teams/{team}/sheet | same `opponent` text change |

#### 1.4 Schema renames (old name to new name)

| Old | New | Note |
| -- | -- | -- |
| DraftHabitsOut | HabitsOut | fields now `record`, `scope`, `games`, `starts`, `first_picks`, `first_bans`, `champions`, `after_win`, `after_loss`, `fearless` |
| FearlessOut | Fearless |  |
| JungleOut | Jungle | now nested in ObjectivesOut.jungle |
| TeamRecord | Record | shadows TS `Record` |
| WindowUsed, ServedWindow | ScopeOut | `window` fields on outputs became `scope: ScopeOut` (window, played, side, opponent, player, role, champion, patch, game_number) |
| LeagueFact, FactCode, GateRow, GateVerdict | Evidence, TestNote, CheckKey, TestedLine, TestBand | ReferenceOut lost `league_facts`, `win_gate`, gained `tests` |
| Plates, PerGame | OuterPlates | EconomyOut lost `plates`, `plates_lost`, `window`; gained `outer_plates`, `scope` |
| MatchupPreview, Preview, LaneAnswer(s), Blind, Slot, GameSlot, RoleOrder, Strength | Forecast, NextGame, NextPick, WinEstimate, PlanCard, PlanGoal, PressurePoint, StressRow | draft prep moved under Forecast and Ledger.plan / Ledger.next_game |
| BanPair, TargetBan, HeadToHeadWord, FollowUp, ChampionRate, SideCount, GameNumberCount, DraftKind | ProvenBans, BanImpact, SeasonStrength, LateStyle, HistorySeries, ReplayStep, Suggestion, SuggestionAction | no 1:1 rename; see 1.5 |

#### 1.5 Schemas changed (fields, same name)

| Schema | Removed | Added | Retyped |
| -- | -- | -- | -- |
| Rate | `hidden` | `series_count` |  |
| HealthOut | `games` | `played` |  |
| TeamEntry | `games` | `colour`, `country`, `ink`, `logo`, `logo_dark`, `played`, `region` |  |
| WindowEntry | `games` | `also`, `first`, `last`, `played`, `thin` |  |
| PatchEntry, OpponentEntry | `games` | `played` |  |
| Filters | `game_numbers`, `macro_sides`, `window` | `champions`, `players`, `roles`, `scope`, `slices` | `meta`, `opponents`, `patches`, `sides`, `unavailable`, `windows` |
| EconomyOut | `plates`, `plates_lost`, `window` | `outer_plates`, `scope` | `closes_when_ahead`, `gd15`, `gold` |
| ObjectivesOut | `league`, `window` | `competition`, `jungle`, `late_game`, `scope` | `control_wards`, `dragon_share`, `vision`, `wards_cleared` |
| MapOut | `estimated`, `window` | `evidence`, `scope`, `test` | `minutes`, `team` |
| MatchupOut | `bans_aimed`, `mirror_bans`, `preview`, `window` | `our_bans`, `their_bans`, `scope`, `win` | `empty_pools`, `head_to_head`, `strength` |
| SheetOut | `bans_on_us`, `fearless_tracker`, `priority_by_role`, `window` | `our_bans`, `their_bans`, `scope` |  |
| PlayersOut | `window` | `scope` | `event`, `kept`, `stale` |
| Player | `games` | `before`, `evidence`, `played`, `test`, `traits` | `thin` |
| ReferenceOut | `league_facts`, `win_gate` | `tests` | `evaluation` |
| EvalRow | `scope` | `evidence`, `gain`, `gain_high`, `gain_low`, `key`, `lists`, `team`, `team_gain`, `team_gain_high`, `team_gain_low` | `kind`, `league`, `shown` |
| ChampionStat | `league_picked` | `ban_impact`, `league`, `shrunk` | `lift` |
| Board |  | `win` |  |
| Ledger |  | `next_game`, `plan` |  |
| ComfortLeft | `band` | `denied`, `instead` | `champions`, `left` |
| EmptyPool | `band` |  | `champions` |
| Coverage | `short` |  | `filled` |
| HeadToHead | `by_game_number`, `word` | `evidence`, `test` | `blue`, `series_won` |
| FirstSide, FirstTake | `league_for_sides` | `evidence`, `league`, `test` | `league_clock` (FirstTake) |
| SideChoice, Turret, Combo, BucketRow, Option, FirstFact, PlayerLine |  | `evidence`, `test` | `league*`, `won` on some |
| StageSummary | `league` |  |  |
| StreakEnded | `baseline` |  |  |
| PoolChampion |  | `pool` |  |
| AnswersLeft, MacroLine, PhaseEntry, SidesBaseline |  |  | `open`, `league_games`, `cells_kept`, `spots`, `blue` |

Enums:

| Enum | Removed | Added |
| -- | -- | -- |
| ErrorCode | `below_privacy_floor` | none |
| EvalKind |  | `instead_in_list`, `next_game_in_list` |
| NoteCode | `control_wards`, `cs`, `forecast`, `streak_baseline` | none |
| WhyCode |  | `banned_against_opponent`, `most_played`, `team_banned_versus` |
| Unit | 11 phrase units (`dragon 3 takes`, `dropped bans`, `first heralds`, `game-1 picks`, `game-5 picks`, `games when open`, `games won by the better record`, `picks new on stage`, `player-games`, `soul takes`, `team-games`) | `chances`, `drops`, `heralds`, `picks`, `playergames`, `players`, `snapshots`, `souls`, `takes`, `teamgames`, `teams`, `wards` |

#### 1.6 TypeScript name clashes in the new contract

| Schema | Clash | Effect in orval output |
| -- | -- | -- |
| `Record` | global `Record<K,V>` | `export interface Record` shadows it; generated code that uses `Partial<Record<Role, string>>` (BoardLineups, line 252; line 572) stops compiling. Rename to TeamRecord via orval `override.components.schemas` or a post step (824137d did this by hand). Used by HabitsOut.record, HistoryOut.record, series_record. |
| `Option` | DOM `Option` constructor | module-scoped export, harmless but already present in old. |
| `Flag` | none | ok (new). |

No clash for `Evidence`, `Scope`, `Slot`, `Error` (the error schema is `ErrorOut`).

### 2. Impact on the LoL frontend (frontend/src)

Everything below is relative to `frontend/src`. "Breaks" means a TypeScript error or a dead URL after regenerating the client.

| File | Uses | What breaks |
| -- | -- | -- |
| components/scout/lane-leaders.tsx | `useLanes` | hook gone; 404 at /lanes; rewrite on `useLaneCounters` and LaneCounters |
| routes/jungle.tsx | `useJungle`, `JungleOut` | hook and type gone; read `objectives.jungle` instead (route may fold into objectives) |
| routes/index.tsx | `useJungle`, `useDraftHabits`, `DraftHabitsOut`, `useEconomy`, `useMaps`, `useMatchup`, `useObjectives`, `usePlayers`, `useReference`, `EvalRow`, `ReferenceOut` | `useJungle` gone; `DraftHabitsOut` renamed HabitsOut with new field set; every `.window` and `.games` read; EvalRow fields |
| routes/draft.tsx | `useFearless` (GET), `useLedger`, `Ledger`, `Board`, `Option`, `useTeams` | GET fearless gone; `useLedger` renamed to POST `useFearless`; Board.win and Ledger.plan, next_game new; Option gets `evidence`, `test` |
| routes/matchup.tsx | `usePreviewRoute`, `useMatchup`, `MatchupOut`, `Option`, `useTeams` | preview gone (use `useForecastRoute`); MatchupOut lost `preview`, `bans_aimed`, `mirror_bans`; new `our_bans`, `their_bans`, `win` |
| routes/economy.tsx | `useEconomy`, `EconomyOut`, `PerGame` | `PerGame` gone, `plates` becomes `outer_plates`; `player`, `role` params now available |
| routes/objectives.tsx | `useObjectives`, `ObjectivesOut`, `FirstSide`, `MacroLine`, `Turret`, `Rate` | `window` and `league` removed; `scope`, `jungle`, `late_game`, `competition` added; `control_wards` retyped |
| routes/maps.tsx | `useMaps`, `MapOut`, `Rate` | `estimated`, `window` removed; `evidence`, `scope`, `test` added; `minutes`, `team` retyped |
| routes/players.tsx | `usePlayers`, `PlayersOut`, `Player` | `games` to `played`; `window` to `scope`; `event`, `kept`, `stale` retyped; Player `traits`, `before` |
| routes/accuracy.tsx | `useReference`, `ReferenceOut`, `LeagueFact`, `EvalRow`, `Rate` | `LeagueFact` gone, `league_facts` and `win_gate` replaced by `tests`; EvalRow reshaped |
| routes/report.tsx | `useSheet`, `SheetOut`, `useFilters`, `Rate` | SheetOut lost `bans_on_us`, `fearless_tracker`, `priority_by_role`, `window`; Filters reshaped |
| components/scout/draft-calls.tsx | `FearlessOut`, `Rate` | `FearlessOut` renamed `Fearless`; `r.hidden` read at line 40 |
| components/scout/draft-detail.tsx | `DraftHabitsOut`, `ChampionStat` | rename to HabitsOut; `c.league_picked` (line 23) removed in favour of `league`; `.picked.hidden`, `.banned.hidden` (lines 18, 25) |
| components/scout/habits-extra.tsx | `DraftHabitsOut`, `Rate` | rename; `league_picked` (line 77); `previous.hidden` (line 15) |
| components/scout/champion-lists.tsx | `TargetBan` | type gone; closest is BanImpact |
| components/scout/lol-filters.tsx | `WindowUsed`, `useFilters`, `useTeams` | `WindowUsed` gone (ScopeOut); Filters lost `window`, `game_numbers`, `macro_sides` |
| components/scout/opponent-select.tsx | `useFilters`, `useTeams` | `opponents` retyped, TeamEntry `games` to `played` |
| components/scout/shell.tsx | `useFilters`, `useHealth`, `useTeams` | HealthOut `games` to `played`; TeamEntry `games` to `played`; new country, colour, logo fields to adopt |
| components/scout/rate.tsx | `Rate` | `rate.hidden` (lines 8, 9) removed |
| components/scout/report.tsx, start-blocks.tsx, viz.tsx | `Rate`, `useTeams` | `hidden` and `games` reads, if any |
| lib/rate.ts, lib/rate.test.ts | `Rate` | `hidden` fixtures; add `series_count` |
| lib/window.ts, lib/window.test.ts | `Filters` | `Filters.window` and `game_numbers` removed; fixtures need `scope`, `slices` |
| components/scout/error-screens.tsx | ErrorCode map | still lists `below_privacy_floor` (gone from LoL contract); lacks Val-only `map_not_found`, `map_required`, `not_recorded` (it lists the first two already) |

Fully affected by the Rate and `games` to `played` rename: grep shows 74 `.games`/`games:` reads under components, lib, routes. Files without generated imports (filter-panel.tsx, feature-tile.tsx, pixel-map.tsx, map-explorer.tsx, report-editor.tsx, team-picker.tsx, team-tag.tsx) read the same shapes through props; filter-panel.tsx uses `answer?.games` and its own `hidden` prop (line 417, 250, 286, 323), so it needs checking when its props are typed from Filters or WindowEntry.

### 3. LoL new contract vs Val contract

#### 3.1 Same path and same method on both sides

| Path | Response shape LoL vs Val | Query params |
| -- | -- | -- |
| GET /api/countries | identical | identical |
| GET /api/health | same fields (`played`, `teams`, `status`, `data_cut`, `export_version`), differs in nested detail | identical |
| GET /api/teams | TeamEntry: LoL has `events`, `season`; Val has `competition`, `series`, `tag`; shared `colour`, `country`, `ink`, `logo`, `logo_dark`, `name`, `played`, `region`, `slug` | identical |
| GET /api/reference | differs (Val: `buy_league`, `weapon_league`, `win_bands`; LoL: `tests`, `evaluation`) | identical |
| GET /teams/{team}/filters | differs (LoL `champions`, `roles`; Val `agents`, `weapons`, `teams_with_maps`; shared `events`, `opponents`, `patches`, `players`, `scope`, `seasons`, `sides`, `slices`, `unavailable`, `windows`, `meta`) | Val adds `map` |
| GET /teams/{team}/flags | FlagsOut, Flag differs (Val adds `map`, `side`) | identical |
| GET /teams/{team}/habits | LoL = fixed fields; Val = `habits` list | LoL `game_number`; Val `map` |
| GET /teams/{team}/history | HistoryOut; series rows differ (Val `maps`, `veto`; LoL `games`) | LoL `champion`, `patch`; Val `agent`, `map` |
| GET /teams/{team}/matchup | MatchupOut differs (Val `counters`, `habits`, `opponent`, `team`) | identical |
| GET /teams/{team}/players | PlayersOut and Player differ (LoL `traits`, `before`; Val `agents`, `follow_ups`) | LoL `champion`, `game_number`, `player`, `role`, `side`; Val `map` |
| GET /teams/{team}/protect | ProtectOut, Suggestion has `map` on Val | identical |
| GET /teams/{team}/replay | ReplayOut differs (Val `steps`, LoL `games`) | `series` both |
| GET /teams/{team}/sheet | SheetOut differs (Val `maps`; LoL `our_bans`, `their_bans`) | identical |

No shared path has a byte-identical response except /api/countries. Shared building blocks that are identical or nearly so: `ErrorOut`, `Rate`, `ScopeOut` (minus game fields), `WindowEntry`, `SideEntry`, `SliceEntry`, `ValueEntry`, `TestNote`/`Evidence`/`CheckKey` (same names, different field detail), `HealthOut`.

#### 3.2 LoL only

| Area | Operations |
| -- | -- |
| Champions and draft | GET /api/champions, GET /api/champions/{champion}/lane-counters, POST /api/draft/board, POST /api/draft/fearless |
| Team pages | GET /teams/{team}/economy, /objectives (with `jungle`), /forecast, /maps/{kind} |
| Shapes | Board, BoardIn, Ledger, LedgerIn, SeriesState, Forecast, LaneCounters, ChampionStat, ChampionEntry, EconomyOut, ObjectivesOut, MapOut (gold curve, minute counts), Role, RoleLane, GoldCurve, BestOf |

#### 3.3 Val only

| Area | Operations |
| -- | -- |
| Maps | GET /api/maps, /teams/{team}/maps/operator, /maps/site-read, /maps/utility |
| Team pages | GET /teams/{team}/counters, /operator, /overview, /review, /spots, /veto, /veto/plan, /win-chance |
| Shapes | OverviewOut, ReviewOut, ReviewIndexOut, SpotsOut, VetoOut, VetoPlanOut, OperatorOut, SiteReadOut, BuyView, UtilityLayer, Weapon\*, Agent\*, Counter\*, MapLayer, Frame |

Reuse reading: Val's routes `teams.$team.habits`, `matchup`, `players`, `report`, `overview`, `index`, plus components `filters/*`, `shared/rate.tsx`, `shared/bars.tsx`, `errors/*`, `history/*`, `matchup/head-to-head.tsx`, `matchup/win-chance.tsx`, `habits/flags-block.tsx`, `shared/player-flag.tsx`, `lib/stats/rate.ts`, `lib/stats/flags.ts`, `lib/query/api.ts`, `lib/nav/window.ts`, `lib/teams/*`, `lib/report/report-store.ts` can take LoL data after a type swap for paths in 3.1 only where the field lists above agree (Rate, Filters shared keys, TeamEntry shared keys, flags, history, replay). Anything fed by agents, maps, weapons, utility, operator, veto, spots, buys, review, counters, win-chance has no LoL data. LoL pages with no Val counterpart: draft, economy, objectives, jungle (now objectives), lane-leaders, maps (gold-based), forecast.

### 4. Error and envelope conventions

| Item | LoL new | Val | Old LoL |
| -- | -- | -- | -- |
| Error body | `ErrorOut {code: ErrorCode, params: {string: string or int}}` | identical schema | identical |
| Client wording | client words it from `code` and `params` (shell.tsx line 284, error-screens.tsx) | same (`lib/query/api.ts`: `errorOf` reads `{code, params}`; `ok` unwraps status 200) | same |
| ErrorCode count | 20 | 13 | 21 |
| LoL only codes | `banned_this_game`, `champion_not_found`, `game_incomplete`, `invalid_draft_action`, `invalid_winner`, `picked_earlier`, `series_over`, `too_many_actions`, `wrong_teams`, `wrong_turn` |  |  |
| Val only codes |  | `map_not_found`, `map_required`, `not_recorded` |  |
| Shared codes | `team_not_found`, `window_not_found`, `no_games_in_window`, `invalid_opponent`, `invalid_request`, `not_found`, `method_not_allowed`, `rate_limited`, `unauthorized`, `same_team` |  |  |
| Removed from LoL | `below_privacy_floor` | not present | present |
| Sample size | `Rate {x, n, low, high, thin, unit, series_count}`; `thin` when n < 8; 95% Wilson range; no pagination anywhere | same plus `hidden` (always false, kept for old clients) and unit `rounds` in the example | LoL `Rate` carried a real `hidden` flag |
| Scope echo | `scope: ScopeOut {window, played, side, opponent, player, role, champion, patch, game_number}` (replaces `window`) | `ScopeOut {window, played, side, opponent, player, ability, agent, map}` | `window: WindowUsed` |
| Game counts | `played` (was `games`) on HealthOut, TeamEntry, WindowEntry, PatchEntry, OpponentEntry, Player | same names | `games` |
| Window picks | `WindowEntry {value, kind, played, thin, first, last, also}` | identical | `{value, kind, games}` |
| Pagination | none (no cursor or page params); `/replay` returns an index (ReplayIndexOut) when `series` is absent | none | none |

Open point: the Val `Rate.hidden` field means Val code still tolerates the flag, but LoL's new Rate has none, so LoL code reading `.hidden` must go or be guarded.

### Addendum: main #48 to #50 (merged into `refactor/lol-frontend` as `a20da16`)

| Change | Detail |
| -- | -- |
| Operation removed | `GET /api/countries` (schema `CountriesOut`) |
| Operation added | `GET /api/players` (schemas `PlayerPlacesOut`, `PlayerPlace`) |
| Schema changed | `TeamEntry` gains `tag` |
| Export version | still 71 |
