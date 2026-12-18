# LoL frontend refactor: progress

Port Val's new frontend (structure, components, layout, patterns) into LoL. LoL keeps every feature and every color.

## Pinned refs

| What | Ref |
|---|---|
| LoL base | `origin/feat/design-system` @ `86118f8`, with `origin/main` @ `d481546` merged in |
| Integration branch | `refactor/lol-frontend`, first commit `62264d5` |
| Val source | `val-tactical-scouting-utility-placement-operator-profiler` `origin/main` @ `47187e2b`, read from the detached worktree `../wt-val-src` |

## Working rules

- Each code lane: own worktree `../wt-<task>`, branch `refactor/<task>`, PR into `refactor/lol-frontend` (squash merge), Junie Lite review row in `docs/jetbrains.md`.
- `main` is never pushed to or merged into.
- At most 10 tasks at once (agents, servers, e2e, Junie).

## Log

### Phase 0: branch (2026-12-18)

- `main`'s frontend is a 7-file scaffold; LoL's real UI lives on `feat/design-system` (146 commits ahead of main, 14 behind). User chose: base on `feat/design-system` with `main` merged in.
- Merge conflicts in `backend/src/lol_draft/services/draft_habits.py`, `contract/openapi.json`, `pyproject.toml`: backend, contract and pyproject taken from `main` (#35 to #47 reshaped the API to Val's shapes, #41). Kept from design-system: `backend/scripts/fetch_player_countries.py` and its ruff ignore.
- Known follow-up: the frontend was built against the pre-#41 contract, so its generated client and pages must move to main's contract. Main's contract names a schema `Record`, which shadows TypeScript's `Record` in the generated client (design-system had renamed it `TeamRecord` in 824137d).
