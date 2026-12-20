# lol-macro-scouting-draft-management-system

League of Legends draft preparation tool for Cloud9 coaches (Cloud9 x JetBrains Hackathon 2026, Category 2): what the opponent picks and bans, how they play the map, and what each side has left in a Fearless series, every number with its `x/n games`.

## Docs

- [docs/backend-guide.md](docs/backend-guide.md): how the backend works, endpoint by endpoint.
- [docs/decisions.md](docs/decisions.md): why DuckDB; the ID leak scan; the app database shape; which privacy rules were dropped and which stay; what repeats.
- [docs/features.md](docs/features.md): every feature the API serves with its evidence and held-out number, the removed ones and the ideas not built.
- [docs/evaluation.md](docs/evaluation.md): how often the draft lists held (generated).
- [docs/jetbrains.md](docs/jetbrains.md): how JetBrains tools and AI agents were used.

## Prerequisites

- Python 3.14 and [uv](https://docs.astral.sh/uv/).
- The GRID data repo next to this one (`../stl-hackathon-2026-grid-starter`), or set `STL_DATA_DIR`.

## Commands

```sh
uv sync
uv run lol-draft ingest        # builds the build database .cache/build.duckdb
uv run lol-draft open-access sync  # downloads League of Legends Open Access data to ../grid-open-access/lol (needs LOL_DRAFT_KEY)
uv run lol-draft evaluate      # walk-forward evaluation of the draft lists
uv run lol-draft export        # the app database backend/data/app.duckdb, leak-scanned
uv run lol-draft serve         # needs export first; http://127.0.0.1:8100 over the app database, built frontend at /, docs at /docs
uv run lol-draft openapi       # regenerate contract/openapi.json after API changes (--check to verify)
uv run pytest                  # unit and integration
uv run pytest -m e2e           # the real server over HTTP
uv run prek install            # once
uv run prek run --all-files    # lint and format
```

CI runs prek, `uv run pytest -m "not e2e"` (unit and integration), the contract check and the frontend checks; e2e runs locally. A fresh clone runs `ingest`, then `export`, then `serve`: the app database is built from GRID data and never committed.

Logos stay out of git, so locally they live in a folder outside the repo that stands in for the Railway volume: `LOL_DRAFT_LOGOS=../app-volumes/lol/logos uv run lol-draft serve` (`../app-volumes/lol/logos` beside the repo; on Railway it stays `/data/logos`). One folder per app, because Railway volumes belong to one service.

## Environment

| Variable | Default | Meaning |
| -- | -- | -- |
| `STL_DATA_DIR` | `../stl-hackathon-2026-grid-starter` | GRID data repo (read only) |
| `GRID_OA_DIR` | `../grid-open-access` | Where `open-access sync` downloads GRID Open Access data (this app uses its `lol` folder); never in git |
| `LOL_DRAFT_KEY` | unset | Your own GRID Open Access key, for `open-access sync` only; read from the environment, never from a file |
| `LOL_DRAFT_SOURCES` | `grid` | The build-database sources `evaluate` and `export` read, comma-separated (`grid`, `open_access`); `ingest` adds the Open Access states when the folder exists |
| `LOL_DRAFT_SINCE` | `2025-01-01` | First day `evaluate` and `export` read (`YYYY-MM-DD`); earlier games are not read at all. Empty: no limit |
| `LOL_DRAFT_PAGE_LEAGUES` | big regions and internationals | League names (as in `games.league`, comma-separated) whose teams get team pages, plus every team that played Cloud9 in the games read. All games still count for league figures and the tests. Empty: every team |
| `LOL_DRAFT_QUICK` | unset | `1`: `since` is 1 January of this year and the page leagues are Cloud9's league and the international events, for daily work |
| `LOL_DRAFT_APP_DB` | `backend/data/app.duckdb` | The app database the API reads, written by `export` (`serve --data` overrides it; `serve` refuses to start without it) |
| `LOL_DRAFT_LOGOS` | `logos/` beside the app database | Folder of team logos (`<slug>.png`, `<slug>.dark.png`), served at `/logos`; never in git |
| `LOL_DRAFT_PASSWORD` | unset | Password gate (HTTP Basic) for the hosted app |
| `LOL_DRAFT_CORS_ORIGINS` | unset | Comma list of browser origins allowed to call the API; unset: localhost, 127.0.0.1 and `file://` pages only |
| `LOL_DRAFT_RATE_LIMIT` | 1200 | Requests per minute per client; kept in the process |

## Hosted demo

One data path: the API reads only `backend/data/app.duckdb`, written by `lol-draft export` and checked by its leak scan (no GRID files, raw events or GRID IDs; map grids no finer than 20; thin marks under 8 games). Why DuckDB, the measured bundle and the limits: [docs/decisions.md](docs/decisions.md). Teams are slugs.

Errors have one shape: `{"code": "...", "params": {...}}` (`ErrorOut`) for every 404, 422, 401 and 429; the client words the message. The input is never echoed in full (params are clipped).

### Deploy

CI has no GRID data and deploys nothing: hosting is Railway, set up and deployed by hand, the data from a machine that has it:

1. `uv run lol-draft ingest` and `uv run lol-draft export`; the export fails if its leak scan finds anything and leaves the previous `backend/data/app.duckdb` as it was, so check its exit code before you upload.
1. Check it locally: `uv run lol-draft serve` (it reads `backend/data/app.duckdb`).
1. Railway, once per app, by hand: create the project, `railway login`, `railway link`, then `npm install` and `railway config apply` (`.railway/railway.ts`: the `draftbook` service from the `Dockerfile`, a volume at `/data`, Amsterdam, health check, restart policy, no sleep, 1 vCPU and 1 GB at most). In the dashboard generate a domain and set `LOL_DRAFT_PASSWORD`. Code goes up with `railway up`. No GitHub workflow deploys or calls Railway; deploys are manual.
1. Data (manual script, never run by CI): `deploy/railway-data.sh draftbook` uploads `backend/data/app.duckdb` and the logos in `backend/data/logos/` to the volume and restarts the service. GitHub never sees the file; until the first upload the container waits. The password gate lets `/api/health` through. The rate limit counts per replica and per client from Railway's `X-Real-IP` header (`LOL_DRAFT_CLIENT_IP_HEADER`, set in the image).

`backend/data/app.duckdb` never goes into git.

## Data rule

GRID data is licensed for this hackathon only. Never commit or upload the GRID files or raw events: `.cache/`, CSV and `.zst` files are git-ignored. Results, statistics, drafts, single-game counts and match history may ship in the app database.

## Team logos and countries

No team gave us permission to copy its logo, so no logo is in git. The host keeps them in a folder beside the app database (`LOL_DRAFT_LOGOS`, on Railway `/data/logos`), and the API serves them at `/logos`; `/api/teams` names each team's `logo` and `logo_dark`, null when it has none, and the app then shows the team's badge. Teams whose terms forbid using their logo get none. A team that asks gets its logo removed.

Team names, countries, regions and badge colours are facts from Liquipedia and Logopedia (the colour of a team added later is read from its logo), team tags and player countries from Leaguepedia, all under CC BY-SA 3.0, committed in `backend/src/lol_draft/data/` (`teams.json`, `players.json`; snapshots, refetched by hand). Teams and players share one shape: `country` (ISO code, for the flag) and `region` (where they are from, for filters). `/api/teams` serves each team's `tag`, `country`, `region`, `colour` and `ink`; `/api/players` each player's `country` and `region` with the source. Russia and Belarus are never shown.

## Third-party content

The MIT licence covers our code only; these files keep their owners' terms.

- Match data: provided by GRID, licensed for this hackathon only: the starter data and the Riot Games Open Access data each developer downloads with their own key (`open-access sync`). Never in this repository; the app shows only statistics built from it.
- Riot Games: champion images from Data Dragon.
- Team names and logos: trademarks of their owners, shown only to identify teams in match statistics. No licence was granted to us.
- `backend/src/lol_draft/data/teams.json`, `players.json`: Liquipedia and Logopedia, CC BY-SA 3.0, not MIT.

A free, non-commercial hackathon project (Cloud9 x JetBrains Hackathon 2026), not affiliated with or endorsed by any team, league, Riot Games, GRID, Cloud9 or JetBrains.

## Riot legal notice

lol-draft isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc. Champion icons and the map image come from Riot's Data Dragon.
