# lol-macro-scouting-draft-management-system

League of Legends draft preparation for Cloud9 coaches (Cloud9 x JetBrains Hackathon 2026, Category 2): what the opponent picks and bans, how they play the map, and what each side has left in a Fearless series. Every number shows the games behind it. The app is called Lookout.

## Run it

You need Python 3.14, [uv](https://docs.astral.sh/uv/), Node 24, and the GRID data repo next to this one (`../stl-hackathon-2026-grid-starter`, or set `STL_DATA_DIR`).

```sh
uv sync
npm --prefix frontend ci && npm --prefix frontend run build
uv run lol-draft ingest   # GRID files to .cache/build.duckdb
uv run lol-draft export   # results to backend/data/app.duckdb, leak-scanned
uv run lol-draft serve    # http://127.0.0.1:8100, API docs at /docs
```

For frontend work, keep `serve` running and start `npm run dev` in `frontend/`.

## Check it

```sh
uv run prek install            # once
uv run prek run --all-files    # lint and format
uv run pytest                  # unit and integration tests
uv run pytest -m e2e           # the real server over HTTP
uv run lol-draft openapi       # after an API change
uv run lol-draft evaluate      # rewrites docs/evaluation.md
```

## Docs

| Read | For |
| -- | -- |
| [AI_SHOWCASE.md](AI_SHOWCASE.md) | how AI agents and JetBrains tools built this |
| [docs/features.md](docs/features.md) | what the app answers, and how well each answer held up |
| [docs/architecture.md](docs/architecture.md) | how it works |
| [docs/deploy.md](docs/deploy.md) | settings, Railway, GRID Open Access |
| [docs/decisions.md](docs/decisions.md) | why it is built this way |
| [docs/evaluation.md](docs/evaluation.md) | test results (generated) |
| [docs/jetbrains.md](docs/jetbrains.md) | the log of tool sessions |

## Problems and ideas

Open a [GitHub issue](https://github.com/average-67/lol-macro-scouting-draft-management-system/issues/new/choose) and pick a form. Players can ask there to correct or remove their data. The page is public, so leave out private details; the app's Privacy page has our email addresses.

## Data and credits

The MIT licence covers our code only.

- **Match data:** GRID, licensed for this hackathon only. It is never in this repository; the app shows results and statistics built from it.
- **Champion images, the map and the item list:** Riot's Data Dragon.
- **Team and player facts:** Liquipedia, Logopedia and Leaguepedia, CC BY-SA 3.0 (`backend/src/lol_draft/data/`).
- **Team names and logos:** trademarks of their owners, shown only to identify teams. No team gave us a licence. Logos are not in git, a team whose terms ask for permission first gets a badge instead, and a team that asks gets its logo removed.

A free, non-commercial hackathon project, not affiliated with or endorsed by any team, league, Riot Games, GRID, Cloud9 or JetBrains.

## Riot legal notice

lol-draft isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
