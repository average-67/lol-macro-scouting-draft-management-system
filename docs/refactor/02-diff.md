# 02. Diff: Val frontend into LoL

Inputs: `01-val-analysis.md` (Val `origin/main` @ `7549fe08`; its `src/` is identical to `47187e2b`, which `PROGRESS.md` still pins), `02a-lol-analysis.md` (LoL `refactor/lol-frontend` @ `a20da16`), and spot checks of both trees. LoL paths are relative to `wt-lol-frontend/frontend/`, Val paths to `wt-val-src/frontend/`, unless they start with the repo root.

Base: LoL `main`'s frontend was a scaffold, so `refactor/lol-frontend` = `origin/feat/design-system` + `origin/main`: backend and contract from `main` (`EXPORT_VERSION` 71), frontend from design-system. The frontend's generated client still matches the OLD contract.

Goal: Val's structure, components, layout and patterns come into LoL. Every LoL feature keeps working. Every LoL color stays.

## 1. Summary

- One codebase, two snapshots: LoL is the older flat form (67 files, all UI in `components/scout/`), Val the refactored one (162 files in `components/<area>/`, `components/ui/`, `hooks/`, `lib/<topic>/`, `tests/`).
- Shared lineage: `query.ts`, `report-store.ts`, `intro.tsx`, `team-picker.tsx`, `error-screens.tsx` and `report-editor.css` come from one source; the e2e fixtures and helpers differ in format and one regex.
- Same stack at the same versions (React 19.3, Router 1.170, Query 5.108, Tailwind 4.3.5, Vite 8.4, TS 7.0, orval 8.50); Val adds `cmdk` and `oxfmt`, and has no `motion` or `recharts`.
- Colors are mostly solved: Val's `index.css` already holds LoL's dark and light blocks unchanged. Left: the three approved additions, LoL's light `--positive`, one Val card shadow that needs approval.
- The contract sets the order: Val's parts expect the new shapes (`ScopeOut`, `played`, no `Rate.hidden`, `TeamEntry.tag`), LoL's client is on the old one. So regenerate and fix `Record` first, then move LoL pages to the new contract, then port Val.
- Biggest moves after that: `/<page>?team=` becomes `/teams/$team/<page>` with per-route search and `vs`/`against`; Val's shell, PageHead, filters and team picker; Val's folders, lint layering and `oxfmt`; tests to `tests/` and a new e2e `app.ts`.

## 2. Comparison table

| Area | LoL has | Val has | What needs to change |
| -- | -- | -- | -- |
| Tech stack and versions | react ^19.3.1, @tanstack/react-router ^1.170.46 (plugin ^1.169.0), @tanstack/react-query ^5.108.4, zustand ^5.1.0, tailwindcss ^4.3.5, vite ^8.4.0, typescript ~7.0.2, orval ^8.50.0, oxlint ^1.94.0, vitest ^5.1.2, @playwright/test ^1.66.0 | Same ranges for every one of these | No upgrade. Add oxfmt 0.83.0 (exact pin, as Val). |
| Dependencies | Also `motion` ^14.14.0 (used: `shell.tsx` nav glide, `main.tsx` `MotionConfig`), `recharts` ^3.11.2 (used: `routes/economy.tsx`, `routes/accuracy.tsx`). Installed and never imported: `ai`, `@ai-sdk/react`, `react-markdown`, `remark-gfm`, `zod`, `d3-scale`, `d3-scale-chromatic` (+ 2 `@types`), `class-variance-authority` | `cmdk` ^1.1.1 (searchable select). No chart library (CSS bars, canvas). No motion library | Add `cmdk`, `oxfmt`. Keep `recharts`: the Economy gold chart and the Accuracy chart are LoL features. `motion` goes once the nav marker uses Val's CSS. The 8 unused packages: §8. |
| Folder structure | `src/`: 67 files. `components/scout/` 31 (all UI), `lib/` 8 sources + 6 tests, `routes/` 15, `data/player-countries.json`, `api/generated.ts`, CSS at the `src/` root (`index.css`, `motion.css`, `report-editor.css`). No `components/ui/`, though `components.json` points there | `src/`: 162 files. `components/{ui,app,errors,filters,page-head,shared,start,overview,report,map,teams,veto,history,matchup,habits,spots,about}`, `hooks/` (11), `lib/{query,nav,stats,game,map,teams,text,app,report}`, `styles/{index,motion}.css`, `report-editor.css` beside the report | Move every LoL file into Val's layout. One-page parts go in that page's folder (`components/draft/`, `components/maps/`, `components/objectives/` ...); parts used by two or more pages go to `shared/`. Set `components.json` css to `src/styles/index.css`. |
| Layering and lint rules | `.oxlintrc.json`: `react/rules-of-hooks` error, `react/only-export-components` warn. Nothing else | Same two, plus warnings: max-lines 400, max-lines-per-function 150, max-statements 30, complexity 20, max-depth 4, max-params 4, max-nested-callbacks 4. `no-restricted-imports` errors: `lib/**` never imports `hooks`, `components` or `use*` from generated/Query/Router; `hooks/**` never import components. No `index.ts` barrels. Size rules off in tests and e2e | Copy Val's `.oxlintrc.json`. LoL files over 400 lines must split: `report-editor.tsx` 1132, `draft.tsx` 533, `filter-panel.tsx` 526 (replaced by Val's). Near the limit: `routes/index.tsx` 393. |
| Formatter | None (no config, no script) | `oxfmt`, `.oxfmtrc.json`: `semi: false`, `singleQuote: true`, ignores `src/api/generated.ts`, `src/routeTree.gen.ts`, `**/*.md`, `**/*.css`. Scripts `format`, `format:check` | Add config and scripts. Reformat once in a format-only commit so later diffs stay readable. |
| Routing: URL shapes (default; mapping details §8.2) | Flat: `/`, `/draft`, `/players`, `/jungle`, `/objectives`, `/maps`, `/economy`, `/matchup`, `/report`, `/accuracy`, `/about`. The team is `?team=` | Team in the path: `/teams/$team/` (Start), `/teams/$team/<page>` (10 pages), `/teams` picker, `/accuracy`, `/about`, `/privacy`, `/terms`. Layout route `teams.$team.tsx` (`TeamLayout`, `saveTeam`) | LoL pages become `teams.$team.{index,draft,players,jungle,objectives,maps,economy,matchup,report}.tsx`. Add `teams.index.tsx`, `privacy.tsx`, `terms.tsx`, `$.tsx`, the `index.tsx` redirect. |
| Routing: search params | One root `validateSearch` (`routes/__root.tsx`): `team` (default `'cloud9-kia'`), `window` (string or number to string), `opponent`, `side` (`blue`/`red`), `game` (1 to 5, number), `role` (declared, no reader), `gone` (comma list). Every nav link passes the whole search | Per-route `validateSearch: pageSearch(...keys)` (`lib/nav/page-search.ts`); invalid values are dropped, never thrown. `vs` (your team) and `against` (filter opponent) instead of `opponent`. `usePageSearch` forwards only the keys the target page takes. Plain-string search via `parseSearchWith((v) => v)` in both | Write LoL readers: `side` blue/red, `game` 1 to 5 (sent as `game_number`), `gone`, `player`, `role`, `champion`. Decide per page whether old `opponent` means `vs` or `against` (§8). |
| Routing: redirects | `beforeLoad` redirects: `/brief` to `/report`, `/reference` to `/accuracy`, `/summary` to `/`, each keeps search | `/` goes to `?team=`, else the saved team (`localStorage.team`), else `/teams`. Splat `$.tsx` maps legacy names and bare page names to `/teams/<team>/<page>` (team from `search.team` or saved), else `/teams?from=/<page>`. `teams.$team.tsx` renames `?opponent=` to `?vs=`. Unknown team: `notFound` with `TeamNotFound` | Use Val's `$.tsx` with LoL's page names: an old `/draft?team=x&window=y` lands on `/teams/x/draft?window=y`, so LoL bookmarks keep working. Move `/brief`, `/reference`, `/summary` into the splat's legacy map. |
| State management | `ScoutClient` (`lib/query.ts`, placeholder by `teamsOf`). Zustand only in `lib/report-store.ts` (`useEditMode`, `useSheetTheme`). `my-team` via `useSyncExternalStore` in `team-picker.tsx`. Contexts: `Teams` (dialog), `Portal`, `Gaps`, editor `EditorCtx`/`SectionCtx`/`OrderCtx`/`ListCtx` | `ScoutClient` adds `withoutUnset` keys and `staleUnlessOk(5 min)`. Zustand `useTheme`, `useBackdrop`, `useEditMode`, `useSheetTheme`. `lib/teams/my-team.ts`, `saved-team.ts`. Same `Portal`, `Gaps`, editor contexts, plus `InTip` | Take Val's `lib/query/*`, `lib/teams/*`, `lib/app/theme.ts`, `lib/report/report-store.ts`. Leave `useBackdrop` out (§4b). Draft series state stays local `useState`. |
| API layer and generated client | `orval.config.ts`: input `../contract/openapi.json`, `react-query`, `mode: 'single'`, no mutator. `generated.ts` (5107 lines) is from the OLD contract. Pages check `data?.status === 200` inline. One raw fetch: Data Dragon spells | Same orval config. `lib/query/api.ts`: `ok(res)`, `errorOf(res)`. `lib/query/load-teams.ts` for the layout route | Regenerate first (§7). Adopt `ok`/`errorOf`. Keep the Data Dragon query as is. |
| Error handling and API-down banner | `error-screens.tsx` (161 lines): `ErrorNotice` with 22 codes and fix buttons (`wider`, `start`, `reset`, `retry`, `none`), `ApiDownBanner`, `NotFound` (tool: Draft board), `RouteError`. `setApiDown` from Query and Mutation caches. `Status` 96 px pulse block | `errors/api-down.tsx` (banner, store, `TeamLayoutError`, `TeamListDown`), `not-found.tsx` (`NotFound`, `TeamNotFound`, `RouteError` with Copy details), `error-notice.tsx`, `error-copy.ts` (`CODES`, 12 codes). Same banner logic | Take Val's files. Fill `CODES` with LoL's 20 codes (10 draft codes, `same_team`, `champion_not_found` ...), drop `below_privacy_floor`. Keep the 9 draft sentences (`ERRORS` in `draft.tsx`). |
| App shell: sidebar | `<aside>` 248 px from `lg`, `bg-card`; Brand (logo 30 px, "Draftbook"); TeamCard (opens the dialog); featured Draft board tile; groups Scout, Prepare, Help; ThemeToggle at the bottom | shadcn `Sidebar` 252 px; Brand (36 px); TeamCard links to `/teams?from=`; `lib/nav/nav.ts` `FEATURED`, `NAV` (Scout, Prepare, Other), `UNSCOUTED`, `TABS`; ThemeToggle in `SidebarFooter` | Val's shell. LoL's entries go into `nav.ts`: FEATURED Draft board; Scout: Start, Players, Jungle, Objectives, Vision and fights, Economy; Prepare: Head to head, Match report; Other: Accuracy, About. |
| App shell: mobile drawer | Sticky header with brand, theme, TeamCard, and a horizontally scrolling tab row with a right-edge fade mask (`shell.tsx:160`) | Sticky header: hamburger `PhoneNav` opens a `Sheet` drawer holding the full sidebar; any link click closes it | Val's drawer (§5). |
| App shell: footer | Riot notice, Data Dragon credit and GRID licence, "By average-67, not affiliated ..." with Liquipedia credit, data cut from `useHealth` (`shell.tsx:239-248`) | Links only: About, Privacy, Terms (`shell.tsx:225-233`). Notices and data cut live on `/terms` and on the report sheet | Val's footer, with LoL's notice, credits and data cut on a new `/terms` page (§3, risky). |
| Page head | `PageHead` in `shell.tsx:257-282`: h1 28 px, "team, window label, N games" from the answer's `window` echo, fallback-window note, actions on the right, `plain` and `fixed` modes | `page-head/` (6 files): a Card with `HeadArt` (map splash), `Horizon` dither strip, `{ team, competition }` line, animated `Heading` 35/56 px, `TeamKpis`, `sub`, children; `PageFilters` below it; `scopeOf(res)`. `Status` is a 520 px `Skeleton` with `late-in` | Val's PageHead with LoL content: scope from `ScopeOut`, keep the fallback-window note, a LoL `TeamKpis` feed, a `HeadArt` decision (§8). |
| Filters | `filter-panel.tsx` (526 lines: `chip()`, menus, radix `Popover`, native dialog when narrow), `lol-filters.tsx` (`kinds`, `macro`, `quick`, `FilterBy`), `opponent-select.tsx` | `filters/filter-panel.tsx` (`FilterPanel`, `FilterChip`, `Pick`, `Select`, `Control`), `select.tsx` (cmdk `Segmented`, `Dropdown`, `Options`, `Reasons`), `window-fields.tsx` (`WindowChips`), `page-filters.tsx` (fields per page by key) | Val's parts with LoL keys: window, against, side, game, player, role, champion. `macro` goes: the contract dropped `macro_sides`. |
| Component library: shadcn parts | None. `components.json` radix-nova; `cva` installed but unused; only Radix import is `Popover` | `components/ui/`: 10 hand-written parts (button, card, collapsible, command, sheet, sidebar, skeleton, table, toggle-group, toggle), 341 lines, no cva, single `radix-ui` package, `data-slot` attributes | Copy the 10 parts as they are. Replace LoL's class-map buttons (`error-screens.tsx:9-10`, `section.tsx`, `team-picker.tsx`, `report.tsx`) with `Button`, tables with `Table`. |
| Component library: house components | `components/scout/`: `viz.tsx` (KpiStrip, Kpi, KpiStat, VerdictBand, Segmented, BarRows, Limited, TableWrap, HeatCell, HeatLegend, CompareBars), `section.tsx` (Section, Panel, Card `attn`, Grid2, EmptyState), `feature-tile.tsx`, `start-blocks.tsx`, `rate.tsx`, `heat-layer.tsx`, `map-zoom.tsx`, `team-tag.tsx`, `why-text.tsx` | `shared/` (11): `layout.tsx` (Block, Verdict, Note, Seg, Grid2, KpiStrip), `rate.tsx`, `section.tsx`, `bars.tsx` (BarList, PairBars), `viz.tsx` (Kpi, HeatCell), `hint.tsx` (Hint, Tip), `icons.tsx`, `map-image.tsx`, `player-flag.tsx`, `counter-lines.tsx`; `start/` (5) | Map LoL parts onto Val's names (§5). LoL-only parts (champion icons, draft board, why-text, lane leaders) go to page folders or `shared/`. |
| Design system and tokens | `index.css` (294 lines). Body 13/20. Radius chip 3, sm 4, md 6, lg 8, xl 10 px. Headings in Inter. Light `shadow-1` is a stacked shadow | `styles/index.css` (314 lines). Body 14/1.45. Radius chip 999, sm 8, md 8, lg 12, xl 12 px. Headings and labels in JetBrains Mono, `--tracking-heading: -0.04em`. Light `shadow-1` none. Adds `--badge-*`, `--grain`, `--stripe` | Take Val's file. LoL color blocks are already identical (§6). Keep light `--positive: #1f8a55`. |
| Styling: CSS files | `src/index.css`, `src/motion.css` (23 lines), `src/report-editor.css` (232 lines), imported in `main.tsx:6-8` | `styles/index.css`, `styles/motion.css` (70 lines), `components/report/report-editor.css` (216 lines: LoL paper blocks identical, adds `.ed-undo` 44 px on phones) | Take Val's three files. |
| Styling: motion | Only answers to actions: `.nav-item`, `.chip-in`, nav glide by `motion` `layoutId` (spring 520/42), intro, `.page-in`. `MotionConfig reducedMotion="user"` | Adds `nav-on`, `menu-in`, `word-in` (heading words), `head-sub`, `dot-in`, `pop-in`, `wipe-in`, `late-in`, report view transitions. All inside `prefers-reduced-motion: no-preference`; global reduce clamp | Val's `motion.css`. Drop the `motion` library. |
| Styling: scroll reveal | None (`index.css:265`, `motion.css:1` say nothing enters on scroll) | `lib/app/reveal.ts` `startReveal` adds `html.rv`, reveals `.bg-card.rounded-lg`, `.reveal` and h2/h3 as they enter (rootMargin -8%, stagger max 6), held while queries fetch (max 1500 ms) | Bring it (the "cards reveal on scroll" exception). LoL cards must render as `bg-card rounded-lg` or carry `.reveal`. |
| Styling: scrollbars | None. One mask on the mobile tab row | `* { scrollbar-width: thin; scrollbar-color: var(--input) transparent }`; on fine pointers the page scrollbar is hidden and `PageScrollbar` draws one (`bg-input`, hover `bg-faint`) | Bring both. Colors are LoL tokens. |
| Styling: print | `@page` A4, `@bottom-left`/`@bottom-right` boxes (`#586372`, `#d8dee5`), white body, hide `aside`, `canvas`, `.no-print` (`index.css:281-294`) | Same, plus `@top-left`/`@top-right` boxes in the same two greys (`index.css:303`) | Take Val's. No new color values. |
| Theme mechanism | Inline script `index.html:7-12` (key `theme`, else `prefers-color-scheme`); `ThemeToggle` with local `useState` | Same script; zustand `useTheme` with a `MutationObserver` on `data-theme` (`lib/app/theme.ts`); canvases re-read CSS vars on change | Val's store. Same key, same attribute. `data-game="lol"` stays at `index.html:2`. |
| Fonts | Inter Variable for body and headings; JetBrains Mono only via `font-mono` (4 uses) | Inter for body; JetBrains Mono for headings and labels (`font-label`) | Val's (not a color; confirm in §8). |
| Tests: unit | 6 files in `src/lib/*.test.ts`, 30 tests, no component tests; `tsconfig.app.json` includes `src` only | 44 files in `tests/` mirroring `src/` (components 11, hooks 4, lib 29), some with `vi.mock`; `tsconfig.app.json` includes `tests` | Move LoL tests to `tests/lib/...`. Bring Val tests for the code that comes over (query, api, page-search, nav, window, report-store, error-notice, filter-panel, window-fields, hint, team-tag, use-stagger, reveal). |
| Tests: e2e | 11 specs: `draft`, `fixes`, `flows`, `pages`, `part-b`, `report-print`, `report`, `spec`, `start-overview`, `start`, `z-api-coverage` | 33 specs. Generic ones worth taking: `e-focus`, `m-tap`, `n-nav`, `n-vs`, `n-window`, `s-p7`, `m-p8`, `fix-review`, `baseline` (visual, own config) | Keep what every LoL spec proves, with new paths. Tests of replaced UI (the team dialog and first-visit dialog in `start.spec.ts`, the Us field in `draft.spec.ts`) move to the replacement (§5). Adopt Val's generic specs with LoL data. |
| Tests: fixtures and helpers | `fixtures.ts`, `helpers.ts`, `global-setup.ts`: same logic as Val, with comments. `openFilters` matches `/^Filters \(/` | Same logic, oxfmt-formatted, no comments. `openFilters` matches `/^Filters \d/` | Take Val's files; the button label follows Val's filter panel. |
| Tests: `app.ts` | `APP`: Draftbook, team `cloud9-kia`, opponent `team-liquid-alienware`, 11 flat routes, 3 redirects, tools `['Draft board']`, `unusedEndpoints` allowlists `GET /api/champions/{champion}/lanes` (gone from the contract) | Roundbook, `cloud9`, `sentinels`, 15 routes, 3 redirects, tool names | Rewrite: routes as `/teams/cloud9-kia/...`, old flat URLs as redirects, allowlist the endpoints no page calls yet (§7). |
| Build config | `vite.config.ts`: same plugins and alias; proxy `/api` to `http://localhost:8100`; dev port 5173; `playwright.config.ts` base 5173 | Proxy `/api` to 8200; e2e base 5174; `playwright.config.ts` ignores `baseline.spec.ts`; `playwright.baseline.config.ts`; `.gitignore` adds `e2e-baseline/` | Keep 8100 and 5173. Add a `/logos` proxy to 8100 (§6.10). Add the baseline config and the ignore line. |
| CI | `ci.yml` `frontend-test`: node 24, `npm ci`, lint, build, test. prek: `vitest` on pre-push. No format check | Same plus `npm run format:check`; prek `oxfmt` hook; `SKIP=no-commit-to-branch,oxfmt` in the `checks` job | Add the format step, the prek hook and the SKIP entry. e2e stays local. |

## 3. Features only in LoL (must be kept)

Pages, widgets, dialogs and interactions that Val does not have. "Risky" marks the ones the port is likely to break without a deliberate step.

| # | Feature | Files | What could break it in the port | Risk |
| -- | -- | -- | -- | -- |
| 1 | Draft board `/draft`: Us and Them fields, Best of 1/3/5, side and pick order, Fearless pool tabs, 20-step board, champion picker with greyed reasons, recommendations with `x/n`, lane answers, winner buttons, Series/Plan/Ledger views, FearlessHistory strip, 9 error sentences | `routes/draft.tsx` (533), `draft-board.tsx`, `draft-calls.tsx`, `champion-icon.tsx`, `lane-leaders.tsx`, `why-text.tsx` | Contract: `useLedger` becomes POST `useFearless`; the GET `useFearless` is gone (history now in `HabitsOut.fearless`); `useLanes` becomes `useLaneCounters` with a new shape. Us comes from URL `opponent` or `my-team` and the fields call the team dialog, both of which change. Over the 400-line limit. e2e `draft.spec.ts` | Risky |
| 2 | Jungle `/jungle` (verdict, KPI strip, start and scuttle cards; `PageHead fixed`) | `routes/jungle.tsx` | `useJungle`/`JungleOut` are gone; the data is `ObjectivesOut.jungle`. Val's PageHead has no `fixed` mode | Risky |
| 3 | Objectives `/objectives` (turrets, first objectives by side, dragons and vision, winners' firsts) | `routes/objectives.tsx` | `LolFilters macro` reads `macro_sides` (removed). Body lost `window`, `league`; gained `scope`, `jungle`, `late_game`, `competition`. Hand-built SVG timeline must keep its token classes | Risky |
| 4 | Vision and fights `/maps`: kind, side, view (density, dots, difference), phase buttons, two map panels with zoom and areas, area share bars, busiest cells table | `routes/maps.tsx`, `map-explorer.tsx`, `heat-layer.tsx` (154), `map-zoom.tsx` (125) | Val's `map/heat-layer.tsx` (216) and `map/map-zoom.tsx` (176) share names but serve the VALORANT minimap. A blind swap loses contours, the difference ramps, `RIFT_AREAS` and the cells table. `MapOut` lost `estimated`, `window`. LoL `useMaps(team, kind)` and Val `useMaps()` are different endpoints with one hook name | Risky |
| 5 | Economy `/economy`: gold lead by minute (recharts), lane gold, CS per minute, plates | `routes/economy.tsx` | Dropping `recharts`. `PerGame` and `plates` became `outer_plates`. `macro` filter goes | Medium |
| 6 | LoL Accuracy content: "How often the real action was in our five", draft steps chart (recharts), tests list, league facts | `routes/accuracy.tsx` | `LeagueFact`, `league_facts`, `win_gate` replaced by `tests`. Val's Accuracy page has VALORANT content in the same route name | Medium |
| 7 | Start "more on their draft": record, slot by slot, openers, champion pool (`PoolRow`, `PlayedBy`), target bans | `draft-detail.tsx`, `habits-extra.tsx`, `champion-lists.tsx` | `DraftHabitsOut` is now `HabitsOut` with new fields; `league_picked` gone; `.hidden` reads; `TargetBan` gone (closest `BanImpact`) | Risky |
| 8 | Head to head with "gone" champions: chips in URL `gone`, removable, champion picker | `routes/matchup.tsx` | `usePreviewRoute` becomes `useForecastRoute` (`Forecast`); `MatchupOut` lost `preview`, `bans_aimed`, `mirror_bans`. Needs a `gone` reader in `page-search.ts` | Risky |
| 9 | Report champion parts: champion tray, "List of champions" block, "Draft plan" board (rows Our bans, Our picks), lineup with flags, `rp-opimg` inverted on the dark sheet | `report-editor.tsx` (1132), `report.tsx`, `routes/report.tsx` | Val's editor is split into 9 files around an agent pool; LoL's champion pool must plug into Val's tray and board. `SheetOut` lost `bans_on_us`, `fearless_tracker`, `priority_by_role`. e2e `report.spec.ts` board config | Risky |
| 10 | Champion art from Data Dragon: `ChampionIcon` (banned style), `SplashImage`, `LoadingArt`, `Spells` (raw fetch, key `['ddragon-champion', id]`, `staleTime: Infinity`), CDN version `16.24.1` hard-coded | `champion-icon.tsx` | Safe under Val's `ScoutClient` (non-API key, own `staleTime`). A Val `HeadArt` splash on the same screen would break the one-splash rule | Low |
| 11 | Fallback-window note: "Using X: Y has too few games for this team or the opponent." | `shell.tsx:263-277` | Val's PageHead has no such note (grep finds none). Lost on the swap unless carried over; it must read `scope.window` now | Risky |
| 12 | Game-in-series filter (`game` 1 to 5) and click-to-filter on side or game (`FilterBy`, side and game exclude each other) | `lol-filters.tsx`, `routes/__root.tsx` | Val has no `game` key. `Filters.game_numbers` is gone; the values now come from `slices` (`SliceEntry.value` 1 to 5) | Medium |
| 13 | `confident()` headline gate: n >= 10 and rate >= 30% | `lib/rate.ts` | Val's `lib/stats/rate.ts` has `solid` and `live` but no `confident`; the "sure" cards depend on it | Medium |
| 14 | Live pixel map background with snow (`SNOW = true`) | `pixel-map.tsx` (mounted in `main.tsx`), `pixel-field.tsx` (only `SNOW` is imported; `PixelField` has no importer) | Val's `main.tsx` mounts `Backdrop` in its place. The grain must stack with it (§6.10) | Medium |
| 15 | Default team `cloud9-kia` on a first visit | `routes/__root.tsx` | Val's `/` sends a visitor with no saved team to the `/teams` picker | Risky (§8) |
| 16 | Team dialog: one `TeamPicker` dialog for the scouted team, Us and the opponent, cards grouped by league, `TeamField` buttons | `team-picker.tsx` (357), `shell.tsx` | Val replaces it with the `/teams` page and `OpponentField`. The Draft board's Us/Them fields call `ask()` today | Risky |
| 17 | First-visit dialog "Who are you preparing for?" after the intro, on `/` once per session | `shell.tsx:106-124` (`FirstChoice`), `sessionStorage['team-dialog-seen']` | No Val twin. e2e `start.spec.ts` tests it | Risky |
| 18 | Footer legal and data cut: Riot notice, Data Dragon credit, GRID licence, "By average-67 ..." credit, Liquipedia credit, "Data up to ..., N games, N teams" | `shell.tsx:239-248`, `report.tsx` (`riotNotice`, `LICENCE`) | Val's footer is links only and LoL has no `/terms`. Root `AGENTS.md` requires Riot's notice in the app. `HealthOut.games` is now `played` | Risky |
| 19 | Old own-team key migration `draftbook-own-team` to `my-team`, once at import | `shell.tsx:16-25`; e2e `draft.spec.ts` | Lost if the shell is replaced without it | Medium |
| 20 | TeamCard in the mobile header | `shell.tsx:228-230` | Val shows the TeamCard only in the sidebar and the phone drawer. On phones it moves into the drawer; the header keeps brand, menu and theme. `start.spec.ts` checks the card at phone size and needs the new place | Low |
| 21 | Redirect routes `/brief`, `/reference`, `/summary` | `routes/{brief,reference,summary}.tsx` | Must move into the splat's legacy map; e2e `start-overview.spec.ts` | Low |
| 22 | Report "Reset all" with `confirm()`; templates under `report-templates:lol` | `report-editor.tsx`, `lib/report-store.ts:91,99` | Same key format in Val (`report-templates:${game}`) | Low |

LoL storage keys (all in try/catch). The port must keep reading every one.

| Key | Store | Written by | After the port |
| -- | -- | -- | -- |
| `theme` | localStorage | `index.html:10`, `theme-toggle.tsx:17` | Same key in Val |
| `my-team` | localStorage | `team-picker.tsx:218-232` (slug or `none`) | Same key and sentinel in Val's `lib/teams/my-team.ts` |
| `report-sheet-theme` | localStorage | `lib/report-store.ts:39-43` | Same key in Val |
| `report-draft:<game>:<team>:<opponent>:<window or default>` | localStorage | `lib/report-store.ts:47` | Same format in Val (`report-store.ts:73-74`). The slug and the "your team" value are the same, so saved drafts load after the port. This is user data: test it |
| `report-templates:lol` | localStorage | `lib/report-store.ts:91,99` | Same format in Val |
| `intro-seen` | sessionStorage | `intro.tsx:13-14` | Same key in Val (`lib/app/intro-seen.ts`) |
| `team-dialog-seen` | sessionStorage | `shell.tsx:106-116` | No Val twin; goes with item 17 |
| `draftbook-own-team` | localStorage (legacy) | read once and removed, `shell.tsx:18-21` | Keep the migration |
| `team` (new) | localStorage | Val `lib/teams/saved-team.ts` | New key for LoL: last scouted team |

## 4. Features only in Val

### 4a. Generic UI that should come over

| Item | Val files | Note for LoL |
| -- | -- | -- |
| shadcn parts | `components/ui/*` (10) | As they are. |
| App shell | `app/shell.tsx`, `app/team-layout.tsx`, `app/theme-toggle.tsx`, `app/page-scrollbar.tsx`, `app/intro.tsx` | LoL nav entries, LoL logo (`/logo-lol.png`, `-light`), name Draftbook. |
| Route layout and recovery | `routes/{index,$,teams.index,teams.$team}.tsx`, `lib/query/load-teams.ts`, `errors/api-down.tsx` (`TeamLayoutError`, `TeamListDown`), `TeamNotFound` | Team checked in `beforeLoad`; drop the overview prefetch (Val-only endpoint). |
| Nav model and URL search | `lib/nav/nav.ts`, `lib/nav/page-search.ts`, `lib/nav/window.ts`, `hooks/use-teams.ts` (`useScouting`, `usePageSearch`) | LoL pages and keys. `window.ts` replaces LoL's `lib/window.ts` (same window kinds). |
| Page head | `page-head/page-head.tsx`, `heading.tsx`, `heading-state.ts`, `horizon.tsx` | `Horizon` draws in `--brand`: allowed. `HeadArt` and `TeamKpis` need LoL decisions (§8). |
| Filters | `filters/*` (4) | LoL keys; see §5. |
| Shared blocks | `shared/layout.tsx`, `section.tsx`, `bars.tsx`, `viz.tsx`, `hint.tsx`, `rate.tsx`, `player-flag.tsx`, `counter-lines.tsx` | Replace LoL's `viz.tsx`, `section.tsx`, `rate.tsx`. Keep `confident()`. |
| Errors | `errors/*` (4) | LoL codes. |
| Teams | `teams/team-badge.tsx`, `team-tag.tsx`, `team-list.tsx`, `team-picker.tsx` (`OpponentField`, `useVersus`), `need-opponent.tsx`, `lib/teams/{my-team,saved-team,team-option,team-tag}.ts` | Badge and place from the API, not `team-info.json` (§6.10). `team-list.tsx` `regionOf()` is VCT-specific: use `TeamEntry.region`. |
| Query helpers | `lib/query/{query,api}.ts` | `withoutUnset`, `staleUnlessOk`, `ok`, `errorOf`. |
| Report editor structure | `report/{report,sheet,report-editor,board,panel,own-blocks,dnd,page-overflow,use-templates}.ts(x)`, `report-editor.css` | LoL champion pool and Draft plan board inside it. |
| Hooks | `hooks/use-stagger.ts`, `use-media.ts`, `use-top.tsx`, `use-pin.ts` | `use-pin` keys by map and weapon: rekey for LoL map kind and phase if used on `/maps`. |
| Page scope | `hooks/page-scope.ts` (`usePageWindow`, `OffReason`, `useYourTeamOff`) | Split it: keep the window part; `useYourTeamOff` reads Val-only `teams_with_maps`, so LoL's `useOpponentOff` (`opponent-select.tsx:10`, from `Filters.opponents`) feeds `OpponentField off` instead. The map part stays out (§4b). |
| Motion and reveal | `styles/motion.css`, `lib/app/reveal.ts` | §2. |
| Static pages | `routes/privacy.tsx`, `routes/terms.tsx`, `lib/text/notices.ts` | LoL notice text (Data Dragon, Liquipedia), data cut via `useHealth`. |
| Tooling | `.oxlintrc.json`, `.oxfmtrc.json`, `tests/`, `playwright.baseline.config.ts`, generic e2e specs | §2. |

### 4b. Val game features that stay out (no LoL data)

| Feature | Val files | Why out |
| -- | -- | -- |
| Operator, Utility, Spots, Economy (buys), Map veto, Counters, review, win chance, site read | `routes/teams.$team.{operator,utility,spots,overview,veto,counters}.tsx`; `components/{overview,veto,spots,matchup/win-chance}/*`; `hooks/{utility-view,use-weapon-rounds,use-no-map}.ts`; the map parts of `hooks/page-scope.ts` (`usePageMap`, `rankPageMaps`, `topOverviewMap`) | Endpoints exist only in the Val contract (§7.4). |
| VALORANT Habits page (habit list per map) | `routes/teams.$team.habits.tsx` | LoL's `/habits` body is the draft habits shape; LoL shows it on Start. |
| Minimap layers | `components/map/{map-view,map-legend}.ts(x)`, `lib/map/*` | VALORANT minimaps and utility marks. |
| Game entities and art | `lib/game/{agents,weapons,val-assets,head-maps}.ts`, `public/val/`, `shared/{icons,agent-icon,map-image}.tsx` | VALORANT catalog. |
| Val stats | `lib/stats/{buys,site-read,role-share,veto,start-cards,totals,habits}.ts`, `start/start-tiles.tsx`, `start/answers.tsx` | VALORANT shapes. Reuse the layout, not the maths. |
| Canvas backdrop and Konami toggle | `app/backdrop/*`, `hooks/use-konami.ts` | The grain decision keeps LoL's pixel map as the background. |
| Static team and player data | `lib/teams/team-info.json`, `lib/game/player-countries.json` | VALORANT teams. LoL reads the API (§6.10). |
| Val branding | `public/logo-val*.png`, "Roundbook" | LoL keeps Draftbook and its logos. |

### 4c. Val features whose endpoint LoL now has

The new LoL contract has `/flags`, `/history`, `/protect`, `/replay` and `/api/players`, and no LoL page calls them. Val has UI for each: `habits/flags-block.tsx`, `history/{history-list,series-row}.tsx`, `veto/{protect,replay,failed-note}.tsx`. These are new features, so they are out of scope by default. Until a page calls them, list them in `e2e/app.ts` `unusedEndpoints` or `z-api-coverage.spec.ts` fails. Whether to add them is §8.

## 5. Shared features with different implementations

| Feature | Val version | LoL version | Which wins, and why |
| -- | -- | -- | -- |
| Shell and sidebar | shadcn `Sidebar` 252 px, `nav.ts` model, `aria-current` + CSS `nav-on` | `<aside>` 248 px, nav arrays in `shell.tsx`, `motion` `layoutId` glide | Val. It is the target structure and drops the `motion` dependency. LoL's entries move into `nav.ts`. |
| Mobile navigation | Hamburger and `Sheet` drawer | Scrolling tab row with fade mask, TeamCard in the header | Val. One nav model for both sizes; the drawer shows group labels and the TeamCard. |
| Team picker | `/teams` page (`TeamList` with region and league filters, `from` keeps the page), `TeamCard` links to it | One dialog for scouted team, Us and opponent; first-visit dialog | Val's pattern, as replacements, not removals: choosing the scouted team moves to the `/teams` page; the first-visit question "Who are you preparing for?" becomes Val's `/` redirect to `/teams` when no team is saved; the Draft board's Us/Them fields use Val's `OpponentField` (`Control` select, `rememberMyTeam`), with LoL's `useOpponentOff` feeding `off`. The `start.spec.ts` dialog tests move to these replacements. Whether this counts as keeping the first-visit dialog is §8. |
| Team tag | `TeamTag` with `TeamBadge` SVG (shape and colour from slug hash, or the team's colour) | Neutral bordered tag, initials from `teamTag(name)`, "never a team colour" (`team-tag.tsx:3`) | Val, by the 2026-12-18 decision. Feed it `TeamEntry.tag`, `colour`, `ink` from the API. `tag` is required in the new `TeamEntry`, so `lib/team-tag.ts` initials can go. |
| Page head | Card, art, horizon, animated heading, KPIs, scope line, filters below | Plain header with title, scope line, fallback note, actions | Val's structure. LoL's scope text and fallback note go into it; `TeamKpis` gets a LoL feed (for example `HabitsOut.record`). |
| Status | `Skeleton` 520 px with `late-in`, `errorOf` | 96 px pulse block on `bg-accent-tint` | Val. |
| Filters | Field objects, `PageFilters` by key, cmdk select, `WindowChips` | `LolFilters` with `kinds`, `macro`, `quick`; `FilterBy` | Val's parts. LoL's keys and the `quick` bar (All games, Recent) as fields. `FilterBy` maps to Val's click-to-filter chips. |
| Error copy | `error-copy.ts` `CODES` map, `ErrorNotice` | `ErrorNotice` with an inline map | Val's split, LoL's 20 codes. |
| API-down banner | `ApiDownBanner` + `TeamListDown` card | `ApiDownBanner` | Val (adds the team-list failure card). |
| Query client | `ScoutClient` with `withoutUnset`, `staleUnlessOk` | `ScoutClient` with `teamsOf` | Val. Same `teamsOf`; the extras fix cache splits and stale error answers. |
| Rate text | `RateText` with `tip`, `compact`; `percentText`, `rangeText`, `live`, `makeRate` | `RateText`, `RateBar`, `percent`, `solid`, `confident` | Val's component, minus every `hidden` branch (LoL's `Rate` has none). Keep `confident`. `makeRate` sets `hidden: false` and must drop it. |
| Report and editor | Split into 9 files; `.ed-undo` 44 px tap target; view transitions | One 1132-line editor | Val's structure; LoL's champion content. Paper palettes are identical. |
| Start | `SureCards`, `Answers`, `TileGrid`, `HeldStrip`, `GapList` | `SureCards`, "Which bans and picks repeat?", target bans, draft detail, `TileGrid` (9 tiles), `HeldStrip`, `GapList` | Val's layout parts; LoL's sections and tiles. |
| Players | Val layout (`Block`, tables) | Per-player cards, lineup | Val's parts; LoL content (`traits`, `before`, `played`). |
| Head to head | `TeamPair`, `NeedOpponent`, `useVersus`, `NotInData` | Same names, LoL copies | Val's files; LoL content (forecast, bans, meetings). |
| Accuracy | `Block`, `BarList` | recharts bar chart, `Segmented` season | Val's layout; keep LoL's chart and content. |
| About | `AboutTeam` with app name and sibling | Same component, LoL copy | Val's file, `app="Draftbook" sibling="Roundbook, for VALORANT"`. |
| Intro | `claimIntro()`, `useEffectEvent` | Inline session check, same pixel assembly | Val (cleaner, same look, same key). |
| Theme toggle | zustand store + observer | local `useState` | Val. Same key and attribute. |
| Player flag | `Flag`, `PlayerFlag`, static VALORANT JSON | `PlayerFlag`, `lib/flags.ts` with `HIDDEN_COUNTRIES = ['ru','by']`, static LoL JSON | Val's component; keep the ru/by rule; data source is §8. |
| Heat layer and map zoom | Minimap versions; heat layer re-reads vars on theme change | Rift versions with contours, difference ramps, area buttons | LoL's behaviour. Take Val's theme observer if it fits; diff the two files before merging. |
| Legal notices | `/terms` page and report sheet | Footer on every page and report sheet | Val's place, LoL's text. |
| Print | Adds top margin boxes | Bottom boxes only | Val. |

## 6. LoL color tokens and theme (must not change)

### 6.1 Ink ramp (`src/index.css`)

| Token | Dark, `[data-game="lol"]` | Light, `[data-game="lol"][data-theme="light"]` |
| -- | -- | -- |
| `--ink-1` | `#0a1428` (130) | `#f3f6f9` (196) |
| `--ink-2` | `#111c2e` (131) | `#ffffff` (197) |
| `--ink-3` | `#1a2636` (132) | `#eaf0f4` (198) |
| `--ink-4` | `#0a323c` (133) | `#e1f3f2` (199) |
| `--ink-5` | `#1e2d40` (134) | `#dfe5eb` (200) |
| `--ink-6` | `#2c3548` (135) | `#d9e0e7` (201) |
| `--ink-7` | `#3c4a60` (136) | `#bfc9d3` (202) |
| `--ink-8` | `#5b6a80` (137) | `#8593a3` (203) |
| `--ink-9` | `#785a28` (138) | `#785a28` (204) |
| `--ink-10` | `#96a0b0` (139) | `#5c6878` (205) |
| `--ink-11` | `#c3cbd7` (140) | `#3a4656` (206) |
| `--ink-12` | `#f0e6d2` (141) | `#0a1428` (207) |
| `--shadow-ink` | not set (dark shadows are `0 0 #0000`, line 18) | `10 20 40` (195) |

### 6.2 Semantic and game tokens (resolved)

| Token | Defined at | Dark | Light |
| -- | -- | -- | -- |
| `--background` | `var(--ink-1)` (92) | `#0a1428` | `#f3f6f9` |
| `--foreground` | `var(--ink-12)` (93) | `#f0e6d2` | `#0a1428` |
| `--card` | `var(--ink-2)` (94) | `#111c2e` | `#ffffff` |
| `--card-foreground` | `var(--ink-12)` (95) | `#f0e6d2` | `#0a1428` |
| `--popover` | `var(--ink-3)` (96) | `#1a2636` | `#eaf0f4` |
| `--popover-foreground` | `var(--ink-12)` (97) | `#f0e6d2` | `#0a1428` |
| `--raised` | `var(--ink-3)` (98) | `#1a2636` | `#eaf0f4` |
| `--secondary` | `var(--ink-4)` (99) | `#0a323c` | `#e1f3f2` |
| `--secondary-foreground` | `var(--ink-12)` (100) | `#f0e6d2` | `#0a1428` |
| `--muted` | `var(--ink-4)` (101) | `#0a323c` | `#e1f3f2` |
| `--muted-foreground` | `var(--ink-11)` (102) | `#c3cbd7` | `#3a4656` |
| `--faint` | `var(--ink-10)` (103) | `#96a0b0` | `#5c6878` |
| `--accent` | `var(--ink-4)` (104) | `#0a323c` | `#e1f3f2` |
| `--accent-foreground` | `var(--ink-12)` (105) | `#f0e6d2` | `#0a1428` |
| `--border` | `var(--ink-6)` (106) | `#2c3548` | `#d9e0e7` |
| `--line-strong` | `var(--ink-7)` (107) | `#3c4a60` | `#bfc9d3` |
| `--input` | `var(--ink-8)` (108) | `#5b6a80` | `#8593a3` |
| `--ring` | `#6aa8ff` (109); light (188) | `#6aa8ff` | `#2f6fd6` |
| `--track` | `var(--ink-5)` (110) | `#1e2d40` | `#dfe5eb` |
| `--positive` | `#56c68c` (112); light (189) | `#56c68c` | `#1f8a55` |
| `--negative` | `#f59896` (113); light (190) | `#f59896` | `#c0392b` |
| `--destructive` | `var(--negative)` (114) | `#f59896` | `#c0392b` |
| `--snow` | `var(--ink-12)` (90); light (187) | `#f0e6d2` | `#9fb4c8` |
| `--lift-bg` | `var(--card)` (124); dark rule `var(--raised)` (18) | `#1a2636` | `#ffffff` |
| `--primary` | lol (142), light (208) | `#0ac8b9` | `#007c8a` |
| `--primary-foreground` | (143), (209) | `#010a13` | `#ffffff` |
| `--accent-text` | (144), (210) | `#0ac8b9` | `#007c8a` |
| `--accent-tint` | (145), (211) | `rgb(10 200 185 / 0.12)` | `rgb(3 151 171 / 0.1)` |
| `--brand` | (146), (212) | `#0ac8b9` | `#007c8a` |
| `--brand-2` | (147), (213) | `#0ac8b9` | `#007c8a` |
| `--brand-3` | (148), (214) | `#0397ab` | `#0ac8b9` |
| `--side-1` (blue side) | (149), (215) | `#0ac8b9` | `#0397ab` |
| `--side-2` (red side) | (150), (216) | `#e84057` | `#d13650` |
| `--gold` | (151), (217) | `#c8aa6e` | `#8a6a2e` |
| `--chart-1` | base `var(--ink-11)` (117); lol (152), (218) | `#0ac8b9` | `#0397ab` |
| `--chart-2` | base `var(--ink-9)` (118); lol (153), (219) | `#c8aa6e` | `#b08d4a` |
| `--chart-3` | base `var(--ink-8)` (119); lol (154), (220) | `#0397ab` | `#6fc7c9` |
| `--chart-4` | `var(--ink-7)` (120) | `#3c4a60` | `#bfc9d3` |
| `--chart-5` | `var(--ink-5)` (121) | `#1e2d40` | `#dfe5eb` |
| `color-scheme` | `dark` (125), `light` (191) |  |  |

Tailwind aliases `--color-*` are at `index.css:26-63` (`bg-raised`, `text-faint`, `text-accent-text`, `bg-accent-tint`, `text-brand`, `text-brand-2`, `bg-side-1`, `bg-side-2`, `text-gold`, `text-positive`, `text-negative`, `bg-track`, `border-line-strong`). Val's `@theme inline` (`styles/index.css:24-61`) has every one of them plus `--color-stripe`.

### 6.3 Where they land in Val's file

A script compared every custom property. Val `styles/index.css` `[data-game="lol"]` (lines 139-165, 25 tokens) and `[data-game="lol"][data-theme="light"]` (lines 208-235, 26 tokens) are identical to LoL's. The `:root` mappings (Val 103-134) match LoL's (92-121), plus `--stripe`. Differences outside those blocks:

| Val difference | Effect on LoL | Action |
| -- | -- | -- |
| `:root` adds `--badge-1..10`, `--badge-ink`, `--grain`, `--grain-strength: 0.05`, `--stripe` (88-110) | New tokens | Approved (§6.10). |
| `[data-theme="light"]` adds `--grain-strength: 0.1` (200) | Grain strength in light | Approved. |
| `[data-theme="light"]` sets `--positive: #187a47` (203) | LoL light would change from `#1f8a55`; LoL's lol-light block does not override it | Keep `--positive: #1f8a55`: set it in `[data-theme="light"]` or add it to the lol-light block. |
| `[data-game="val"]` sets `--stripe: #1c1c1f` (172) | None: `data-game` is fixed to `lol`, so LoL inherits the `:root` color-mix | Do not copy that value into a lol block. |
| `[data-game="val"]` blocks hold Val's current palette; LoL's file holds an older Val palette (`index.css:157-183`, `223-249`) | Inactive in LoL either way | Take Val's file as it is, or drop the val blocks. Never edit a lol block to match. |
| `@theme` `--shadow-1: 0 0 #0000` (11) | Light cards lose their stacked `shadow-1` (LoL `index.css:14`) | Not a color; part of the Val look (§8 confirms). |
| `.bg-card.rounded-lg { border-width: 1px 0 0; box-shadow: rgb(0 0 0 / 100%) 5px 5px 20px -5px }` (291-294) | Every LoL card gets a hard black drop shadow in both themes and loses its side and bottom borders | Needs the user's approval (§6.11). |

### 6.4 Theme mechanism and storage keys

| Item | Value | Where |
| -- | -- | -- |
| Game attribute | `data-game="lol"` on `<html>`, static | `index.html:2` |
| Theme attribute | `data-theme="dark"` or `"light"` on `<html>`; no `.dark` class (`@custom-variant dark` at `index.css:9` is dead) | `index.html:11`, `theme-toggle.tsx:15` |
| Bootstrap | inline script: `localStorage.theme` in try/catch, else `prefers-color-scheme: light`, else dark | `index.html:7-12` |
| Storage key | `theme` (`dark`, `light`) | `index.html:10`, `theme-toggle.tsx:17` |
| Dark | `:root` + `[data-game="lol"]`; dark shadows zeroed by `:root:not([data-theme="light"])` | `index.css:18,89-155` |
| Light | `[data-theme="light"]` then `[data-game="lol"][data-theme="light"]` | `index.css:186-221` |
| Logos | `.logo-dark` / `.logo-light` swap; `public/logo-lol.png`, `logo-lol-light.png` | `index.css:252-254`, `shell.tsx:64-65`, `intro.tsx` |
| Report sheet | `.paper` light by default, `data-sheet="dark"`; key `report-sheet-theme` | `lib/report-store.ts:39-43`, `report.tsx` |

Val keeps all of this: same script, same key, same attributes, same logo classes (`styles/index.css:268-270`).

### 6.5 Report paper palette (`src/report-editor.css`)

| Scope | Values | Line |
| -- | -- | -- |
| `.paper` (light sheet) | `--background #fff`, `--card #fff`, `--popover #fff`, `--foreground #0e1624`, `--card-foreground #0e1624`, `--muted-foreground #3b4655`, `--faint #586372`, `--border #d8dee5`, `--line-strong #8d98a5`, `--track #e8ecf0`, `--secondary #eef1f4`, `--raised #f4f6f8`, `--accent #f1f4f7`, `--accent-tint #f4f6f8`, `--input #8d98a5`, `--primary-foreground #fff` | 4-7 |
| `[data-game="lol"] .paper` | `--brand #8a6a2e`, `--brand-2 #007c8a`, `--chart-1 #0397ab`, `--chart-2 #b08d4a`, `--chart-3 #8d98a5`, `--side-1 #0397ab`, `--side-2 #d13650`, `--primary #8a6a2e` | 14 |
| `[data-game="lol"] .paper[data-sheet="dark"]` | `--background #0a1428`, `--card #111c2e`, `--popover #111c2e`, `--foreground #f0e6d2`, `--card-foreground #f0e6d2`, `--muted-foreground #cdbe91`, `--faint #a09b8c`, `--border #2c3548`, `--line-strong #3c4a60`, `--track #1e2d40`, `--secondary #1a2636`, `--raised #111c2e`, `--accent #0a323c`, `--accent-tint rgb(10 200 185 / .12)`, `--input #5b6a80`, `--primary #c8aa6e`, `--primary-foreground #010a13`, `--brand #c8aa6e`, `--brand-2 #0ac8b9`, `--chart-1 #0ac8b9`, `--chart-2 #c8aa6e`, `--chart-3 #5b6a80`, `--side-1 #0ac8b9`, `--side-2 #e84057` | 203-209 |
| `.ed-ghost` shadow | `rgb(0 0 0 / .25)` | 109 |
| `.paper[data-sheet="dark"] .rp-opimg` | `filter: invert(1) brightness(1.15)` | 218 |

Val's `report-editor.css` has the same `.paper` base (2-5), the same `[data-game="lol"] .paper` (12) and the same lol dark sheet (188-193). Checked with `diff`.

### 6.6 Non-token color sites in LoL (all must survive the move)

Literal colors (same values in Val's copies):

| Where | Color | Context | Val copy |
| -- | -- | -- | -- |
| `index.css:284-285` | `#586372`, border `#d8dee5` | print `@page` bottom boxes | `styles/index.css:303-305` (adds top boxes, same values) |
| `index.css:287` | `#fff` | print background | `styles/index.css:307` |
| `report.tsx:67` | `DARK_PAGE = { lol: '#0a1428', val: '#0f1923' }` | dark sheet page colour | `report/report.tsx:80` |
| `report.tsx:71` | `#a7b0bc` / `#586372` text, `#3c4a60` / `#d8dee5` border | print margin boxes | `report/report.tsx:83` |
| `report.tsx:76` | fallback `#0e1624`, `#fff` | `@page` background | `report/report.tsx:94` |
| `filter-panel.tsx:510` | `backdrop:bg-black/50` | phone filter dialog | `filters/filter-panel.tsx:362` |
| `team-picker.tsx:122` | `bg-black/50` | team dialog backdrop | `ui/sheet.tsx:30` (drawer overlay, same value) |
| `report-editor.css:109` | `rgb(0 0 0 / .25)` | drag ghost shadow | same rule in Val |

Token compositions (keep the expressions as they are when the files move): `draft-board.tsx:26,29` (side tints 10% and text 65%), `heat-layer.tsx:7` (`HEAT_RAMP`, identical in Val `map/heat-layer.tsx:6-9`), `heat-layer.tsx:82-95,144` (contours, legend), `map-explorer.tsx:140-141` (difference ramps), `viz.tsx:8,130,190,191,208,210,228-229` (hatch, BarRows tones, heat cells, compare bars; Val `shared/viz.tsx:10,109,130` has the same heat-cell mixes), `champion-icon.tsx:23,43`, `shell.tsx:133` (`bg-background/60`), `filter-panel.tsx:383` and `feature-tile.tsx:49` (`border-brand/40`, `/50`), `draft-calls.tsx:47` (`bg-chart-1` with inline opacity), `routes/economy.tsx:185,220-242` and `routes/accuracy.tsx:130-145` (recharts strokes and fills from tokens), `routes/objectives.tsx:203-231` (SVG token classes), canvas reads in `pixel-map.tsx:50-101` (`--brand`, `--snow`), `intro.tsx:89-107`, `pixel-field.tsx:22-40`, and `motion.css:9-18` (`--accent-tint` nav marker, intro gradient `--brand`, `--brand-2`, `--brand-3`).

New Val sites that read only tokens, so they are allowed: `Horizon` (`--brand`), `PageScrollbar` (`bg-input`, `bg-faint`), `--dot-fill` (falls back to `--brand`), `series-row.tsx:60` (`bg-stripe`), thin scrollbars (`--input`).

### 6.7 State colors

| State | Look | Tokens |
| -- | -- | -- |
| Focus-visible | 2 px outline `outline-ring`; base `outline-ring/50` | `--ring` (`index.css:259`); editor `outline: 2px solid var(--ring)` (`report-editor.css:108,134,167,180`) |
| Hover, ghost | `hover:bg-accent hover:text-foreground` | `--accent`, `--foreground` |
| Hover, text button | `text-muted-foreground` to `hover:text-foreground` |  |
| Hover, chip | `border-border` to `hover:border-input` |  |
| Hover, primary | `hover:opacity-90` |  |
| Hover, secondary | `hover:border-brand` |  |
| Hover, links | `hover:underline`, `hover:text-brand-2`, `group-hover:text-accent-text` |  |
| Hover, row and tile | `.row-live:hover` `--accent-tint`; `.lift:hover` `shadow-2`, `--line-strong`, `--lift-bg` (fine pointers only) | `index.css:269,272` |
| Hover, editor | `.ed-btn`, `.ed-reset`, `.ed-grab` to `--secondary`; `.ed-text` to `--accent` | `report-editor.css:114,131,148,152` |
| Selected chip | `border-brand bg-accent-tint font-medium text-foreground` | `filter-panel.tsx:67,370`, `map-zoom.tsx:60`, `routes/maps.tsx:61` |
| Selected segmented | `bg-primary text-primary-foreground` | `viz.tsx:104`, `lane-leaders.tsx:36`, `routes/draft.tsx:185` |
| Selected toggle | `bg-secondary font-medium text-foreground` | `report.tsx:52`, `report-editor.tsx:125` |
| Selected card | `border-brand ring-1 ring-brand`; draft tab `border-brand`; next step `ring-2 ring-brand` | `team-picker.tsx:52`, `draft-board.tsx:55,91,275` |
| Selected nav | `text-foreground` + `.nav-ind` on `--accent-tint`; featured `border-brand bg-accent-tint` | `shell.tsx:168,182-192`, `motion.css:9` |
| Selected map point | `ring-2 ring-foreground` | `map-explorer.tsx:110,205` |
| Selected, editor | border and ring `--primary` | `report-editor.css:101,118,121` |
| Disabled | `opacity-45 cursor-not-allowed`, `opacity-40`, `opacity-50`, `opacity-60`; `.ed-icon:disabled` .35; `.ed-off` .4 |  |
| Error text | `text-negative` | `routes/draft.tsx:241,505`, `champion-icon.tsx:23` |
| Skeleton | `animate-pulse bg-accent-tint` (`feature-tile.tsx:63`, `shell.tsx:288`, `start-blocks.tsx:26`, `routes/matchup.tsx:246`) | Val's `Skeleton` uses `bg-track` (6.8) |
| Placeholder | `.ed-text:empty::before` `--faint` | `report-editor.css:150` |

Data colors: blue side `--side-1`, red side `--side-2`, highlight `--gold`, bars `--chart-1` with league tick `bg-foreground` and thin hatch `--chart-3`, heat ramps above. No role, lane or win/loss colours. Deltas use sign and arrow, never red/green (`index.css:113`).

### 6.8 Val parts against LoL's state colors

Val's parts use LoL's token names only, so they add no color. Checked: `Button` default `bg-primary text-primary-foreground hover:opacity-90` (same as LoL), `outline` `border-border bg-card hover:border-brand` (same as LoL's secondary), `ghost` `hover:bg-accent` (same), `secondary` `bg-raised hover:bg-accent-tint`, `link` `text-accent-text`; `Sidebar` on `bg-card` (same as LoL's aside). One swap between two LoL tokens: Val's `Skeleton` pulses on `bg-track`, LoL's on `bg-accent-tint`. Both are LoL colors, so either is allowed; the plan should pick one and keep it everywhere. A class-level diff per replaced part is the check.

### 6.9 Team logos and badges: what the port should do

- `README.md` ("Team logos and countries"): no logo is in git; the host serves them from `LOL_DRAFT_LOGOS` (Railway `/data/logos`) at `/logos`; `/api/teams` gives each team `logo` and `logo_dark`, null when none, "and the app then shows the team's badge". The backend mounts `/logos` only when the folder exists (`backend/src/lol_draft/api/app.py:210-211`).
- LoL `frontend/AGENTS.md`: team logos come from the API's `logo` URLs, never from files in git. Root `AGENTS.md`: no Riot, game or league logos.
- Val shows no team logos at all. Its `TeamBadge` (`teams/team-badge.tsx`) is an SVG with a shape and the tag, coloured from the static `lib/teams/team-info.json` (63 entries), else `var(--badge-N)` by slug hash, ink `var(--badge-ink)`.
- Port: take `TeamBadge` and `TeamTag` as they are, but read `colour`, `ink` and `tag` from `TeamEntry` (`useTeams`), not from a JSON. When `logo` (or `logo_dark` on the dark theme) is not null, show it as an `<img>` with the team name as alt text and the badge as fallback. Never add logo files to `public/` or git. Add `'/logos': 'http://localhost:8100'` to the Vite dev proxy, because only `/api` is proxied today. Whether to show logos now or keep badge-only like Val is §8.

### 6.10 Approved additions (2026-12-18)

| Addition | Tokens and values | Where it comes from |
| -- | -- | -- |
| Team badges | `--badge-1 #e0558f`, `--badge-2 #14a585`, `--badge-3 #f07028`, `--badge-4 #3b8cee`, `--badge-5 #e5484d`, `--badge-6 #9bc94f`, `--badge-7 #d99a0b`, `--badge-8 #8f9cf7`, `--badge-9 #4fb8c9`, `--badge-10 #c76ff0`, `--badge-ink #16181d`; plus each team's `colour` and `ink` from `/api/teams` where present | Val `styles/index.css:88-98`, `teams/team-badge.tsx:27-28` |
| Row stripe | `--stripe: color-mix(in oklab, var(--muted) 30%, transparent)`, from LoL's own `--muted` (`#0a323c` dark, `#e1f3f2` light); alias `--color-stripe` for `bg-stripe` | Val `styles/index.css:49,110` |
| Grain | `--grain` (SVG fractal noise, grey matrix 0.5), `--grain-strength: 0.05` dark, `0.1` light; `body::before { position: fixed; inset: 0; z-index: -20; pointer-events: none; background-image: var(--grain); opacity: var(--grain-strength) }`; hidden in print | Val `styles/index.css:100-101,200,277,308` |

Grain stacking: Val's grain is at `z-index: -20`, and LoL's `PixelMap` canvas is `fixed inset-0 -z-10` (`pixel-map.tsx:141`). Copied as is, the grain sits on the page colour but under the pixel map. Both are `pointer-events: none` and the canvas is mostly transparent, so the grain still shows between cells. If "on top" means over the pixel cells too, the grain needs a z-index between -10 and the content (§8). LoL's print rule already hides `body::before` (`index.css:288`).

### 6.11 Rule for anything else

Every other color must be an existing LoL token (6.1, 6.2) or one of the existing LoL sites (6.5, 6.6). Any further new color needs the user's approval first. Found so far:

| Val item | Why it needs approval |
| -- | -- |
| `.bg-card.rounded-lg` drop shadow `rgb(0 0 0 / 100%) 5px 5px 20px -5px` (`styles/index.css:291-294`) | A literal black on every card, in both themes; not a token and not one of the three approved additions. Options: approve, drop the shadow, or build it from LoL's `--shadow-ink` (light only). |

## 7. API

### 7.1 Order

1. Regenerate `src/api/generated.ts` from `contract/openapi.json` (`npm run api`) and fix the `Record` clash.
1. Make the existing LoL pages compile and pass on the new contract, still in the old structure. This keeps the contract work and the structure work in separate PRs.
1. Then port Val's parts; they already expect the new shapes (`ScopeOut`, `played`, no `hidden`, `TeamEntry.tag`).

### 7.2 Contract delta and the `Record` clash

- Old LoL to new (02a §1): 6 operations removed, 9 added, 4 with parameter changes, about 10 response bodies changed; 29 schemas removed, 48 added, 44 changed. Addendum #48 to #50 (merged as `a20da16`): `GET /api/countries` removed, `GET /api/players` added (`PlayerPlacesOut`, `PlayerPlace`), `TeamEntry` gains `tag` (now required). `EXPORT_VERSION` stays 71 (`backend/src/lol_draft/core/rules.py:106`). The new contract has 21 operations.
- `Record`: the new contract names a schema `Record` (`blue`, `games`, `league_blue`, `red`, all `Rate`), used by `HabitsOut.record`, `HistoryOut.record` and `series_record`. orval emits `export interface Record`, which shadows TypeScript's `Record<K, V>`. Generated types such as `BoardLineups` use `Partial<Record<Role, string>>`, so `tsc -b` fails. The earlier fix `824137d` was a backend rename (`backend/src/lol_draft/schemas/draft_habits.py`, by bury7: "A schema called Record shadows TypeScript's Record in the generated client, so the frontend did not compile"); main's #41 brought the name back.
- Fix options: (a) ask the backend to rename it to `TeamRecord` again, so the contract stays the single source; (b) an orval `input.override.transformer` that renames `components.schemas.Record` and its `$ref`s before generation (supported in orval 8: `OverrideInput.transformer` in `@orval/core`). (b) works without a backend change but must stay in step with the contract. Choice is §8.

### 7.3 Hooks renamed or gone after regeneration

| Old hook (old contract) | New | Note |
| -- | -- | -- |
| `useLanes` (GET `/champions/{c}/lanes`) | `useLaneCounters` (GET `/champions/{c}/lane-counters`, `role`) | `LaneCounters` is not the old `LaneAnswers` shape |
| `useDraftHabits` (GET `/teams/{t}/draft-habits`) | `useDraftHabits` (GET `/teams/{t}/habits`; operationId kept) | Body `HabitsOut`; params `window`, `side`, `game_number` |
| `useFearless` (GET `/teams/{t}/fearless`) | gone | Data now `HabitsOut.fearless` |
| `useLedger` (POST `/draft/ledger`) | `useFearless` (POST `/draft/fearless`) | Same name flips from query to mutation; response still `Ledger` (+ `plan`, `next_game`) |
| `useJungle` (GET `/teams/{t}/jungle`) | gone | `ObjectivesOut.jungle` |
| `usePreviewRoute` (GET `/teams/{t}/preview`) | `useForecastRoute` (GET `/teams/{t}/forecast`, `opponent`, `gone`) | `Forecast` |
| none | `useFlags`, `useHistory`, `useProtect`, `useReplay`, `usePlayerPlaces` | New; no LoL page yet (§4c) |

Field changes that break LoL pages (02a §2 lists every file): `Rate.hidden` removed (LoL reads it in `rate.tsx:8-9`, `draft-calls.tsx:40`, `draft-detail.tsx:18,25`, `habits-extra.tsx:15`, `lib/rate.ts`); `games` to `played` on `HealthOut`, `TeamEntry`, `WindowEntry`, `PatchEntry`, `OpponentEntry`, `Player` (74 `.games`/`games:` reads in LoL); `window` echo to `scope: ScopeOut`; `Filters` lost `window`, `game_numbers`, `macro_sides` and gained `champions`, `players`, `roles`, `scope`, `slices`; error codes: `below_privacy_floor` gone. Val code has the mirror problem: grep finds 51 `.hidden`/`hidden:` hits in 22 Val files, most of them `Rate.hidden`, and every one of those is a type error against LoL's `Rate`.

### 7.4 Val hooks mapped onto LoL endpoints

| Val hook | LoL hook (endpoint) | Same shape? |
| -- | -- | -- |
| `useHealth` | `useHealth` (`/api/health`) | Yes (`played`, `teams`, `status`, `data_cut`, `export_version`) |
| `useTeams` | `useTeams` (`/api/teams`) | Shared: `slug`, `name`, `tag`, `played`, `country`, `region`, `colour`, `ink`, `logo`, `logo_dark`. LoL adds `season`, `events`; Val has `competition`, `series` (used by Val's PageHead and `TeamKpis`) |
| `useFilterValues` | `useFilters` (`/teams/{t}/filters`, `window`) | Shared keys `windows`, `meta`, `seasons`, `events`, `patches`, `opponents`, `players`, `sides`, `slices`, `unavailable`, `scope`; LoL `champions`, `roles`; Val `agents`, `weapons`, `teams_with_maps`. `slices` means games of a series in LoL, maps in Val |
| `useHabits` | `useDraftHabits` (`/teams/{t}/habits`) | No: LoL fixed draft fields; Val a `habits` list |
| `useFlags` | `useFlags` (`/teams/{t}/flags`) | Close; Val `Flag` adds `map`, `side` |
| `useHistory` | `useHistory` (`/teams/{t}/history`) | Rows differ (LoL `games`, Val `maps`, `veto`); params LoL `champion`, `patch`; Val `agent`, `map` |
| `useMatchup` | `useMatchup` (`/teams/{t}/matchup`) | No |
| `usePlayers` | `usePlayers` (`/teams/{t}/players`) | No (LoL `traits`, `before`; Val `agents`, `follow_ups`) |
| `useProtect` | `useProtect` (`/teams/{t}/protect`) | Close; Val `Suggestion` has `map` |
| `useReplay` | `useReplay` (`/teams/{t}/replay`) | No (LoL `games`, Val `steps`) |
| `useSheet` | `useSheet` (`/teams/{t}/sheet`) | No (LoL `our_bans`, `their_bans`; Val `maps`) |
| `useReference` | `useReference` (`/api/reference`) | No (LoL `tests`, `evaluation`; Val `buy_league`, `weapon_league`, `win_bands`) |
| `usePlayerPlaces` | `usePlayerPlaces` (`/api/players`) | Same path in both contracts; Val's own client does not have it yet |
| `useMaps` (`/api/maps`, map list) | none. LoL `useMaps(team, kind, params)` is `/teams/{t}/maps/{kind}` | Name clash: Val's `filters/page-filters.tsx:3,216` imports `useMaps` for the map filter. Remove that use in the port |

Val hooks with no LoL endpoint: `useOverview`, `useOperator`, `useMapsOperator`, `useMapsUtility`, `useMapsSiteRead`, `useSpots`, `useCounters`, `useVeto`, `useVetoPlan`, `useWinChance`, `useReview`. Generic Val parts that call them and need a LoL feed or removal: `page-head/team-kpis.tsx` (`useOverview`, `useOperator`), `hooks/page-scope.ts` `usePageMap` (`useOverview`), the overview prefetch in `routes/teams.$team.tsx` `beforeLoad`, `matchup/win-chance.tsx` (`useWinChance`, `win_bands`).

LoL-only hooks that stay: `useChampions`, `useLaneCounters`, `useBoard` (POST), `useFearless` (POST), `useEconomy` (+ `player`, `role`), `useObjectives`, `useForecastRoute`, `useMaps(team, kind)`.

### 7.5 Coverage test and hosting

- `z-api-coverage.spec.ts` fails unless every contract path is called or listed in `APP.unusedEndpoints`. Today's list names the removed `/lanes` path. After regeneration: wire `lane-counters` (Draft board lane answers) and allowlist `/flags`, `/history`, `/protect`, `/replay` and `/api/players` until a page calls them.
- Errors stay `ErrorOut {code, params}` in both contracts; the client words them. LoL has 20 codes, Val 13; shared: `team_not_found`, `window_not_found`, `no_games_in_window`, `invalid_opponent`, `invalid_request`, `not_found`, `method_not_allowed`, `rate_limited`, `unauthorized`, `same_team`.
- Team logos are served at `/logos`, outside `/api`: dev needs the extra proxy (6.9).

## 8. Open questions for the plan

1. `Record` fix: backend rename to `TeamRecord` (bury7) or an orval input transformer in the frontend?
1. `opponent` mapping per page: does old `opponent` become `vs` (your team: Draft board Us, Head to head, Match report) or `against` (a filter: Start's opponent filter)? The `/teams/$team/<page>` shape itself follows Val.
1. First visit: does Val's `/teams` page on a first visit count as keeping LoL's first-visit dialog ("Who are you preparing for?")? And with no saved team, open on `cloud9-kia` as LoL does today, or on the picker as Val does?
1. `/jungle`: keep its own page over `objectives.jungle`, or fold it into Objectives?
1. Val's black card shadow (`rgb(0 0 0 / 100%)` on every `.bg-card.rounded-lg`): approve, drop, or rebuild from `--shadow-ink`?
1. Grain stacking: under the pixel map (Val's `z-index: -20` as is) or over it? And confirm that LoL's pixel map stays and Val's canvas backdrop and Konami toggle stay out.
1. Team logos: show `logo`/`logo_dark` from the API now (badge as fallback), or badge-only like Val until the logos are on the Railway volume?
1. `PageHead` art and KPIs: what does `HeadArt` show in LoL (the rift map image, nothing, or a champion splash that would clash with the one-splash rule on the Draft board)? What feeds `TeamKpis` (for example `HabitsOut.record`: games won, blue, red)?
1. Player and team places: read `/api/players` and `TeamEntry.country`/`region`, or keep the bundled `data/player-countries.json`?
1. New pages for endpoints LoL now serves (`/flags`, `/history`, `/protect`, `/replay`) using Val's `FlagsBlock`, `HistoryList`, `Protect`, `Replay`: in this port, later, or never?
1. Remove the 8 unused packages (`ai`, `@ai-sdk/react`, `react-markdown`, `remark-gfm`, `zod`, `d3-scale`, `d3-scale-chromatic`, `class-variance-authority`)?
1. Non-color design changes from Val: JetBrains Mono headings and labels, 14 px body, radii 8/12/999, no light `shadow-1`, larger page heading. Val wins by default; confirm.
1. Privacy page: LoL has none. Copy Val's text with LoL names, or write new copy?

### 8.1 Answers (2026-12-18)

The user answered 3, 5 and 10. The rest take the default below, which the plan follows.

| # | Answer | By |
| -- | -- | -- |
| 1 | Orval input transformer in the frontend renames `Record` to `TeamRecord`; no backend change | default |
| 2 | Val's meaning: `vs` is the team you prepare against (Draft board, Head to head, Match report); `against` is a filter. Legacy `opponent` redirects to `vs`, as Val does | default |
| 3 | Val's `/teams` picker: `/` goes to the saved team or `/teams`. The team dialog stays for switching | user |
| 4 | `/jungle` stays its own page, fed by `objectives.jungle` | default |
| 5 | Val's shadow shapes (no `--shadow-1`, offset card shadow) drawn with LoL's `--shadow-ink`, never black | user |
| 6 | Grain goes over LoL's pixel map. Val's canvas backdrop and its toggle stay out | user (2026-12-18) |
| 7 | Badge only, as in Val. No logos in the frontend | default (follows the 2026-12-18 badge answer) |
| 8 | `PageHead` art uses LoL's own images within the one-splash rule; KPIs come from LoL data with `x/n` | default |
| 9 | Read player places from `/api/players`; drop the bundled JSON once the API has the same data | default |
| 10 | No new pages for `/flags`, `/history`, `/protect`, `/replay` in this port | user |
| 11 | Remove the 8 unused packages | default |
| 12 | Val's non-color look wins (mono headings, 14 px body, radii 8/12/999, page heading size) | task brief |
| 13 | Privacy and terms pages: Val's text with LoL's names and data facts | default |

## 9. Diagrams

Schemes of the frontend before and after the port, written in D1 of the plan. The "target" ones show the plan and are refreshed in C4.

- [Frontend before](../img/2026-12-18-frontend-before.svg): the flat LoL frontend at `c4bc668`.
- [Frontend after, target](../img/2026-12-18-frontend-after.svg): Val's layout with the team in the path.
- [URL model, target](../img/2026-12-18-url-model.svg): old URL to new URL for every page.
- [Color layers, target](../img/2026-12-18-color-layers.svg): LoL tokens in Val's parts, with the gates.
- [Refactor plan](../img/2026-12-18-refactor-plan.svg): tasks by phase, critical path and lane slots.
- [Request flow after, target](../img/2026-12-18-request-flow-after.svg): a team route to an answer, an empty state or an error.
