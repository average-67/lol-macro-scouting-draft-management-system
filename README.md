# Lookout

**Call the opponent's draft before it happens.** Lookout forecasts what the next team will ban and pick in League of Legends, step by step, from that team's own earlier games.

- **It opens on the answer.** Cloud9 against LYON: one sentence, three calls, and the games behind each of them.
- **You can practise against it.** In the draft room, the opponent can draft itself from our forecast while you draft against it.
- **You can try to beat it.** Take a past series, call each ban and pick before you see it, and compare your score with ours.

On games it had not seen, the real ban was among our five names in 59% of steps (37,716/64,289). The league's five most banned champions got 37% (23,638/64,289).

![Beat the forecast: your call, our call and what the team took](docs/img/2026-12-28-lookout-forecast.png)

Built for the Cloud9 x JetBrains Hackathon 2026, Category 2. Its sister app for VALORANT is [Vantage](https://github.com/average-67/vantage).

## What it answers

- **Which champions should we ban, and what will they pick instead?** Likeliest bans and picks for each step of the draft, live while you draft.
- **What is still open in game 3?** The Fearless ledger of a series: comfort picks left per player, and the next ten likeliest.
- **Who are they?** Each player's champions, items, levels and lane economy beside the league.
- **How do they play the map?** Wards, kills, deaths, dragons, turrets and the jungler's start.
- **How much can I trust this?** Every number shows the games behind it. The Accuracy page shows how often each call came true on games it had not seen, beside a plain guess.

The last step is a one-page match report to print or share. An AI assistant can ask the same questions over [MCP](docs/architecture.md#mcp-server).

![The report on one opponent](docs/img/2026-12-27-lookout-report.png)

## Run it

You need Python 3.14, [uv](https://docs.astral.sh/uv/), Node 24, and the hackathon's [GRID starter data](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) next to this folder (or set `STL_DATA_DIR`).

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

The browser tests need `serve`, Google Chrome and `npm run dev`; then run `npm run e2e` in `frontend/`.

## Docs

| Read | For |
| -- | -- |
| [AI_SHOWCASE.md](AI_SHOWCASE.md) | how AI agents and JetBrains tools built this |
| [docs/features.md](docs/features.md) | what the app answers, and how well each answer held up |
| [docs/architecture.md](docs/architecture.md) | how it works |
| [docs/design.md](docs/design.md) | colours, type, layout, motion, wording |
| [docs/deploy.md](docs/deploy.md) | settings, Railway, GRID Open Access |
| [docs/decisions.md](docs/decisions.md) | why it is built this way |
| [docs/evaluation.md](docs/evaluation.md) | test results (generated) |
| [docs/jetbrains.md](docs/jetbrains.md) | the log of tool sessions |

## Problems and ideas

Open a [GitHub issue](https://github.com/average-67/lookout/issues/new/choose) and pick a form. Players can ask there to correct or remove their data. The page is public, so leave out private details; the app's Privacy page has our email addresses.

## Data and credits

The MIT licence covers our code only.

- **Match data:** GRID's starter data for this hackathon and [GRID Open Access](docs/deploy.md#grid-open-access), an extra source of results and drafts. Neither is ever in this repository; the app shows results and statistics built from them. Official Riot Esports Data powered by GRID.
- **Champion images, the map and the item list:** Riot's Data Dragon.
- **Team and player facts:** Liquipedia, Logopedia and Leaguepedia, CC BY-SA 3.0 (`backend/src/lol_draft/data/`).
- **Team names and logos:** trademarks of their owners, shown only to identify teams. No team gave us a licence. Logos are not in git, a team whose terms ask for permission first gets a badge instead, and a team that asks gets its logo removed.
- **Flags:** flag-icons (MIT, `frontend/public/flags/LICENSE`); region flags from Liquipedia Commons, see `frontend/public/flags/SOURCE`.
- **Libraries and fonts in the app:** their licences are at `/licences.txt` and `/licences-fonts.txt`.

A free, non-commercial hackathon project, not affiliated with or endorsed by any team, league, Riot Games, GRID, Cloud9 or JetBrains.

## Riot legal notice

Lookout isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
