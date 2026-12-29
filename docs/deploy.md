# Settings and deploy

## Environment

Everything has a default; a local run needs none of these.

| Variable | Default | Meaning |
| -- | -- | -- |
| `STL_DATA_DIR` | `../stl-hackathon-2026-grid-starter` | GRID data repo, read only |
| `LOL_DRAFT_SINCE` | `2025-01-01` | First day `evaluate` and `export` read; empty for no limit |
| `LOL_DRAFT_PAGE_LEAGUES` | `starter` | Whose teams get pages: `starter` for the teams of the starter data, or leagues (as in `games.league`, comma-separated) with every team that played Cloud9; empty for every team |
| `LOL_DRAFT_QUICK` | unset | `1` for daily work: this year only, Cloud9's league and the internationals |
| `LOL_DRAFT_SOURCES` | `grid` | Sources `evaluate` and `export` read: `grid`, `open_access` |
| `LOL_DRAFT_APP_DB` | `backend/data/app.duckdb` | The app database `export` writes and the API reads |
| `LOL_DRAFT_LOGOS` | `logos/` beside the app database | Team logos (`<slug>.png`, `<slug>.dark.png`), served at `/logos` |
| `LOL_DRAFT_PASSWORD` | unset | Optional password for the whole app except `/api/health` (HTTP Basic, any user name). Without it the app is open to everyone who has the address. Ten wrong ones block an address for a minute |
| `LOL_DRAFT_CORS_ORIGINS` | local pages; none with a password | Browser origins allowed to call the API, comma-separated |
| `LOL_DRAFT_RATE_LIMIT` | `1200` | API requests per minute per client; pages and images do not count |
| `LOL_DRAFT_CLIENT_IP_HEADER` | unset; `x-real-ip` in the image | Proxy header that names the client |
| `LOL_DRAFT_API` | `http://127.0.0.1:8100` | API address the MCP server calls |
| `LOL_DRAFT_KEY` | unset | Your GRID Open Access key, for `open-access sync` only |
| `GRID_OA_DIR` | `../grid-open-access` | Where Open Access downloads go (this app uses its `lol` folder) |
| `E2E_BASE_URL`, `CHROME` | `http://localhost:5173`, `/usr/bin/google-chrome-stable` | For the Playwright tests |

## Deploy to Railway

One Docker image serves the React app and the API. Deploys are by hand, because CI has no GRID data.

**Once:**

1. Install Railway's tool (`npm install -g @railway/cli --allow-scripts=@railway/cli`; npm 12 skips its download step without the flag), then `railway login`. File uploads go over SSH: `railway ssh keys add` registers your public key.
1. Create the project, `railway link`, `npm install`, `railway config apply` ([.railway/railway.ts](../.railway/railway.ts): service `lookout`, volume `lookout-data` at `/data`, Amsterdam, at most 1 vCPU and 1 GB).
1. In the dashboard, generate a domain. The site is open to everyone; to close it, set `LOL_DRAFT_PASSWORD` first.

**Each time:**

1. Build the data: `uv run lol-draft ingest`, then `uv run lol-draft export`. Go on only if `export` exits 0.
1. Look at it locally: `uv run lol-draft serve`.
1. Send the code: `railway up`. Without data the page says so and the deploy still turns green.
1. Send the data: `LOL_DRAFT_LOGOS=../app-volumes/lol/logos deploy/railway-data.sh`. It uploads the app database under another name, replaces the logos and restarts the app, which then swaps the new database in.
1. Check that `/api/health` answers `"status":"ok"`, not `"no data"`.

Keep credits on the Railway account until judging ends: Railway may suspend a service that runs out.

## Team logos

Logos are never in git. Locally, keep them in a folder outside the repo: `LOL_DRAFT_LOGOS=../app-volumes/lol/logos uv run lol-draft serve`. On Railway they are in `/data/logos`. A team without a file gets a badge with its tag.

## GRID Open Access

An optional second source: results, drafts and patches of many more games, with no in-game timeline.

1. Register at `riot.grid.gg/register` (one account per person) and set `LOL_DRAFT_KEY` in your shell. Never put the key in a file, a log, a prompt or Railway.
1. `uv run lol-draft open-access sync` downloads, resumes or updates; `open-access status` shows the counts.
1. `ingest` adds the games in which a team of the starter data plays, with `source = 'open_access'`. A series already in the starter data is compared, not added.
1. `export` ignores them until `LOL_DRAFT_SOURCES=grid,open_access`.

GRID's terms for this source:

- No raw or bulk form leaves the machine (5.2).
- AI tools may process it only on a business or enterprise plan with no training rights (8.2).
- No model is fitted or evaluated on it without GRID's written approval (8.3).
- Where the app shows it: "Official Riot Esports Data powered by GRID" with GRID's logo, and a line that the product is not endorsed or sponsored by Riot Games or GRID.
- Delete the folder when access ends.
