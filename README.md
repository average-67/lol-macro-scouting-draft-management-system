# lol-macro-scouting-draft-management-system

League of Legends draft preparation tool for Cloud9 coaches (Cloud9 x JetBrains Hackathon 2026, Category 2): what the opponent picks and bans, how they play the map, and what each side has left in a Fearless series, every number with its `x/n games`.

## Docs

- [docs/backend-guide.md](docs/backend-guide.md): how the backend works, endpoint by endpoint.
- [docs/decisions.md](docs/decisions.md): why DuckDB; the privacy floor and leak scan; the app database shape; the one-game rule and remainders; what repeats.
- [docs/evaluation.md](docs/evaluation.md): how often the draft lists held (generated).
- [docs/jetbrains.md](docs/jetbrains.md): how JetBrains tools and AI agents were used.

## Prerequisites

- Python 3.14 and [uv](https://docs.astral.sh/uv/).
- The GRID data repo next to this one (`../stl-hackathon-2026-grid-starter`), or set `STL_DATA_DIR`.

## Commands

```sh
uv sync
uv run lol-draft ingest        # builds the build database .cache/build.duckdb
uv run lol-draft evaluate      # walk-forward evaluation of the draft lists
uv run lol-draft export        # the aggregate-only app database backend/data/app.duckdb, leak-scanned
uv run lol-draft serve         # needs export first; http://127.0.0.1:8100 over the app database, demo at /, docs at /docs
uv run lol-draft openapi       # regenerate contract/openapi.json after API changes (--check to verify)
uv run pytest                  # unit and integration
uv run pytest -m e2e           # the real server over HTTP
uv run prek install            # once
uv run prek run --all-files    # lint and format
```

CI runs prek, `uv run pytest -m "not e2e"` (unit and integration), the contract check, the demo page tests and the frontend checks; e2e runs locally. A fresh clone runs `ingest`, then `export`, then `serve`: the app database is built from GRID data and never committed. `demo/index.html` is a plain test page over the API (see `demo/README.md`), not the product UI.

## Environment

| Variable | Default | Meaning |
| -- | -- | -- |
| `STL_DATA_DIR` | `../stl-hackathon-2026-grid-starter` | GRID data repo (read only) |
| `LOL_DRAFT_APP_DB` | `backend/data/app.duckdb` | The app database the API reads, written by `export` (`serve --data` overrides it; `serve` refuses to start without it) |
| `LOL_DRAFT_PASSWORD` | unset | Password gate (HTTP Basic) for the demo |
| `LOL_DRAFT_CORS_ORIGINS` | unset | Comma list of browser origins allowed to call the API; unset: localhost, 127.0.0.1 and `file://` pages only |
| `LOL_DRAFT_RATE_LIMIT` | 300 | Requests per minute per client; kept in the process |

## Hosted demo

One data path: the API reads only `backend/data/app.duckdb`, written by `lol-draft export` and checked by its leak scan (no GRID IDs, dates or per-game lists; any group, cut, mean or curve point over one game dropped; map cells of at least 8 spots). Why DuckDB, the measured bundle and the limits: [docs/decisions.md](docs/decisions.md). Teams are slugs.

Errors have one shape: `{"code": "...", "params": {...}}` (`ErrorOut`) for every 404, 422, 401 and 429; the client words the message. The input is never echoed in full (params are clipped).

### Deploy

CI has no GRID data: the code deploys from GitHub Actions, the data from a machine that has it:

1. `uv run lol-draft ingest` and `uv run lol-draft export`; the export fails if its leak scan finds anything and leaves the previous `backend/data/app.duckdb` as it was, so check its exit code before you upload.
1. Check it locally: `uv run lol-draft serve` (it reads `backend/data/app.duckdb`).
1. Railway, once per app: create the project, `railway login`, `railway link`, then `npm install` and `railway config apply` (`.railway/railway.ts`: the `draftbook` service from the `Dockerfile`, a volume at `/data`, Amsterdam, health check, restart policy, no sleep, 1 vCPU and 1 GB at most). In the dashboard generate a domain and set `LOL_DRAFT_PASSWORD`. In GitHub: the secret `RAILWAY_TOKEN` (a project token of the production environment) and the variables `RAILWAY_SERVICE` (`draftbook`) and `RAILWAY_URL` (the domain, with `https://`).
1. Code (`.github/workflows/deploy.yml`): a pull request that touches the image builds it; when `ci` passes on `main`, the workflow runs `railway up`, waits for `/api/health` and writes the URL and the health answer to the run summary. It also runs by hand (`workflow_dispatch`). A change to `.railway/` is planned on its pull request and applied on merge (`.github/workflows/railway-config.yml`).
1. Data: `deploy/railway-data.sh draftbook` uploads `backend/data/app.duckdb` to the volume and restarts the service. GitHub never sees the file; until the first upload the container waits. The password gate lets `/api/health` through. The rate limit counts per replica and per client from Railway's `X-Real-IP` header (`LOL_DRAFT_CLIENT_IP_HEADER`, set in the image).

`backend/data/app.duckdb` never goes into git.

## Data rule

GRID data is licensed for this hackathon only. Never commit or upload it, or anything built from it: `.cache/`, CSV and `.zst` files are git-ignored. Only the aggregate app database may ship.

## Riot legal notice

lol-draft isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc. Champion icons and the map image come from Riot's Data Dragon.
