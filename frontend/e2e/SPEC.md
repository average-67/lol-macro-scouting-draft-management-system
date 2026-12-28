# Lookout end-to-end tests

A smoke suite for the current screens: desktop 1440 px, dark theme, Cloud9 (`APP.team`) as the team. One test per page loads it and checks the main heading, no console errors, no failed `/api/` answers (`watch`), and that every percentage carries its sample (`percentsWithoutSample`, which accepts `x/n` and `x of n`). A second test changes one filter, chip or picker and checks the URL and the page. The team list and Start also run once at 390 px (no horizontal overflow).

## Specs

- `teams.spec.ts`: team list (Cloud9 first, search, a card opens Start; 390 px).
- `start.spec.ts`: Start (Side filter in the URL and the active filters; 390 px).
- `draft.spec.ts`: Draft board (window filter from the default patch to all games).
- `players.spec.ts`: Players (Side filter).
- `jungle.spec.ts`: Jungle (where the jungler starts; the page has no filters panel).
- `objectives.spec.ts`: Objectives (Side filter).
- `maps.spec.ts`: Vision and fights (side and event buttons).
- `champions.spec.ts`: Champions (picking a champion opens its card).
- `items.spec.ts`: Items (first item chart, builds per player).
- `economy.spec.ts`: Economy (Side filter).
- `matchup.spec.ts`: Head to head (no-team prompt, picking and clearing the team).
- `report.spec.ts`: Match report (opponent picker, print media renders without errors).
- `forecast.spec.ts`: Beat the forecast (one call scored against ours, the next one asked; 390 px).
- `accuracy.spec.ts`: Accuracy (how a call is checked, the games used, the calls by tab with x of n).
- `info.spec.ts`: About, Privacy and Terms.
- `not-found.spec.ts`: the 404 page and an unknown team.

## Shared files

- `smoke.ts`: `desktopDark` and `phoneDark` (viewport and dark theme for a file or a `describe`), `smoke(page, path, heading)` (open, heading, sample check; returns the collected errors), `noOverflow`.
- `helpers.ts`: `watch` (collects console errors, page exceptions and `/api/` answers of 400 or more; logs API calls to `CALLS`), `open`, `setTheme`, `percentsWithoutSample`, `seriousAxe`, and the `VIEWPORTS` and `THEMES` lists.
- `fixtures.ts`: `test` and `expect`; `test` caches GET answers of `/api/` across tests and waits out a 429.
- `app.ts`: `APP`, what differs between the two apps (name, team, opponent, routes), so a spec can be shared with Val.
- `fixtures/old-report-draft.json`: a saved report draft in the old storage shape.
- `global-setup.ts`: clears the logged API calls before a run.

## Run

Start the API (`uv run lol-draft serve`, port 8100) and `npm run dev` (port 5173), then `npm run e2e` from `frontend/`; `E2E_BASE_URL` points it at another dev server. The API needs Cloud9 and Team Liquid (`APP.team`, `APP.opponent`), so a small test export of Cloud9 and its top opponents is enough. `playwright.config.ts` runs `e2e/` with system Chrome, one worker, no retries. `playwright.baseline.config.ts` and `npm run e2e:visual` are for screenshot baselines, which stay out of git. CI does not run e2e.
