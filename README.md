# Lookout

**Call the opponent's draft before it happens.** Lookout forecasts what the next team will ban and pick in League of Legends, step by step, from that team's own earlier games.

- **It starts with the answer.** Choose a team, for example LYON: one sentence, three calls, and the games behind each of them.
- **You can practise against it.** In the draft room, the opponent can draft itself from our forecast while you draft against it.
- **You can try to beat it.** Take a past series, call each ban and pick before you see it, and compare your score with ours.

On games it had not seen, the real ban was among our five names in 59% of steps (2,621/4,429). The league's five most banned champions got 41% (1,811/4,429).

![Beat the forecast: your call, our call and what the team took](docs/img/2026-12-31-lookout-forecast.png)

**Open it: [lookout67.up.railway.app](https://lookout67.up.railway.app)**

Built for the Cloud9 x JetBrains Hackathon 2026, Category 2. Its sister app for VALORANT is [Vantage](https://vantage67.up.railway.app).

## What it answers

- **Which champions should we ban, and what will they pick instead?** Likeliest bans and picks for each step of the draft, live while you draft.
- **What is still open in game 3?** The Fearless ledger of a series: comfort picks left per player, and the next ten likeliest.
- **Who are they?** Each player's champions, items, levels and lane economy beside the league.
- **How do they play the map?** Wards, kills, deaths, dragons, turrets and the jungler's start.
- **What happened in that game?** Every match with its score, its gold lead, each objective and a map you can play back.
- **How much can I trust this?** Every number shows the games behind it. The Accuracy page shows how often each call came true on games it had not seen, beside a plain guess.

![One game on the map, with the score at that moment](docs/img/2026-12-31-lookout-map.png)

The last step is a one-page match report to print or share.

![The report on one opponent](docs/img/2026-12-31-lookout-report.png)

## How it works

A small loader asks GRID every night what changed and writes it into PostgreSQL. A FastAPI service counts, a React app shows. One rule keeps the numbers honest: a table holds what GRID sends, once, and everything we count is a view or a function over it.

[docs/architecture.md](docs/architecture.md) shows the whole picture, and [docs/](docs/README.md) has one document each for the database, the API, the pages, the forecasts and the hosting.

| Folder | What it is |
| -- | -- |
| [frontend/](frontend/README.md) | the pages: React, TypeScript, Tailwind |
| [backend/](backend/README.md) | the API: Python, FastAPI |
| [grid_loader/](grid_loader/README.md) | the nightly load from GRID |
| [database/](database/README.md) | tables, views, checks, migrations |
| [e2e/](e2e/README.md) | browser tests of the running app |
| [scripts/](scripts/README.md) | fill or copy the database |

## Run it

You need Docker with Compose, [uv](https://docs.astral.sh/uv/), and a copy of the hackathon's [GRID starter data](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) next to this folder.

```sh
docker compose up          # the database, the API and the pages
scripts/load-data.sh       # in a second terminal: fills the database, once, in about five minutes
```

Then open http://localhost:8100. The data shows within five minutes after the load. The API describes itself at http://localhost:8100/api/docs.

- **More games, with your own GRID key.** `export GRID_KEY=…` before the script, and it also brings every match of these teams from [GRID Open Access](docs/data-pipeline.md#grid-open-access). The first time takes about half an hour, because GRID limits how fast one key may ask.
- **Loaded once.** The database keeps the data between starts. The script also writes `lookout-db.dump` into this folder, which git ignores. If the database is ever empty again, the script fills it from that file in half a minute.
- **Pictures need no download.** They come from the internet while you look at a page.

A change in `backend/src` or `frontend/src` shows at once. Settings, other ways to fill the database and the cloud are in [docs/infrastructure.md](docs/infrastructure.md).

## Check it

```sh
uv run prek run --all-files            # format, lint, types
uv run pytest                          # Python tests, on a throwaway PostgreSQL
npm --prefix frontend test             # frontend tests
npm --prefix e2e ci && npm --prefix e2e test   # a browser against the running app
```

## Docs

| Read | For |
| -- | -- |
| [AI_SHOWCASE.md](AI_SHOWCASE.md) | how AI agents and JetBrains tools built this |
| [docs/architecture.md](docs/architecture.md) | the parts, and the path of one match from GRID to a coach |
| [docs/data-pipeline.md](docs/data-pipeline.md) | how matches get into the database, and GRID's terms |
| [docs/database.md](docs/database.md) | what is stored, what is counted, and how it is checked |
| [docs/api.md](docs/api.md) | how a question is answered |
| [docs/frontend.md](docs/frontend.md) | how the pages are built |
| [docs/forecasts.md](docs/forecasts.md) | how a call is made and tested |
| [docs/infrastructure.md](docs/infrastructure.md) | running it, settings, Railway, CI |
| [docs/features.md](docs/features.md) | which questions the app answers, and where |
| [docs/design.md](docs/design.md) | colours, type, layout, motion, wording |
| [docs/evaluation.md](docs/evaluation.md) | test results (generated) |
| [docs/jetbrains.md](docs/jetbrains.md) | the log of tool sessions |

## Problems and ideas

Open a [GitHub issue](https://github.com/average-67/lookout/issues/new). Players can ask there to correct or remove their data. The page is public, so leave out private details; the app's Privacy page has our email addresses.

## Data and credits

The MIT licence covers our code only.

- **Match data:** GRID's starter data for this hackathon and [GRID Open Access](docs/data-pipeline.md#grid-open-access), an extra source of results and drafts. Neither is ever in this repository; the app shows results and statistics built from them. Official Riot Esports Data powered by GRID.
- **Champion images, the map and the item list:** Riot's Data Dragon.
- **Team and player facts:** Liquipedia, Logopedia and Leaguepedia, CC BY-SA 3.0 (`grid_loader/src/grid_loader/data/`).
- **Team names and logos:** trademarks of their owners, shown only to identify teams. No team gave us a licence. Logos are not in git, a team whose terms ask for permission first gets a badge instead, and a team that asks gets its logo removed.
- **Flags:** [flag-icons](https://github.com/lipis/flag-icons) (MIT); region flags from Liquipedia Commons.
- **Libraries and fonts in the app:** their licences are at `/licences.txt` and `/licences-fonts.txt`.

A free, non-commercial hackathon project, not affiliated with or endorsed by any team, league, Riot Games, GRID, Cloud9 or JetBrains.

## Riot legal notice

Lookout isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
