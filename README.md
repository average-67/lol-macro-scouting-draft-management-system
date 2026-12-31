# Lookout

**Call the opponent's draft before it happens.** Lookout forecasts what the next team will ban and pick in League of Legends, step by step, from that team's own earlier games.

- **It opens on the answer.** Cloud9 against LYON: one sentence, three calls, and the games behind each of them.
- **You can practise against it.** In the draft room, the opponent can draft itself from our forecast while you draft against it.
- **You can try to beat it.** Take a past series, call each ban and pick before you see it, and compare your score with ours.

On games it had not seen, the real ban was among our five names in 59% of steps (2,618/4,429). The league's five most banned champions got 41% (1,811/4,429).

![Beat the forecast: your call, our call and what the team took](docs/img/2026-12-31-lookout-forecast.png)

Built for the Cloud9 x JetBrains Hackathon 2026, Category 2. Its sister app for VALORANT is [Vantage](https://github.com/average-67/vantage).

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

[docs/architecture.md](docs/architecture.md) has the services, the database and how to add a number to a page.

| Folder | What it is |
| -- | -- |
| [frontend/](frontend/README.md) | the pages: React, TypeScript, Tailwind |
| [backend/](backend/README.md) | the API: Python, FastAPI |
| [grid_loader/](grid_loader/README.md) | the nightly load from GRID |
| [database/](database/README.md) | tables, views, checks, migrations |
| [e2e/](e2e) | browser tests of the running app |

## Run it

You need Docker with Compose, and a copy of the hackathon's [GRID starter data](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) next to this folder.

```sh
docker compose up          # http://localhost:8100, API docs at http://localhost:8100/api/docs
```

The database starts empty. With [uv](https://docs.astral.sh/uv/) installed, fill it once from the starter data, in about four minutes:

```sh
export DATABASE_URL=postgresql://lookout@127.0.0.1:5433/lookout-db
uv run grid-loader load
uv run lol-draft evaluate
```

A change in `backend/src` or `frontend/src` shows at once. Settings and deployment are in [docs/deploy.md](docs/deploy.md).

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
| [docs/architecture.md](docs/architecture.md) | the services, the database, the API |
| [docs/features.md](docs/features.md) | what the app answers, and how well each answer held up |
| [docs/evaluation.md](docs/evaluation.md) | test results (generated) |
| [docs/decisions.md](docs/decisions.md) | why it is built this way |
| [docs/design.md](docs/design.md) | colours, type, layout, motion, wording |
| [docs/deploy.md](docs/deploy.md) | running it, settings, Railway, GRID Open Access |
| [docs/jetbrains.md](docs/jetbrains.md) | the log of tool sessions |

## Problems and ideas

Open a [GitHub issue](https://github.com/average-67/lookout/issues/new). Players can ask there to correct or remove their data. The page is public, so leave out private details; the app's Privacy page has our email addresses.

## Data and credits

The MIT licence covers our code only.

- **Match data:** GRID's starter data for this hackathon and [GRID Open Access](docs/deploy.md#grid-open-access), an extra source of results and drafts. Neither is ever in this repository; the app shows results and statistics built from them. Official Riot Esports Data powered by GRID.
- **Champion images, the map and the item list:** Riot's Data Dragon.
- **Team and player facts:** Liquipedia, Logopedia and Leaguepedia, CC BY-SA 3.0 (`grid_loader/src/grid_loader/data/`).
- **Team names and logos:** trademarks of their owners, shown only to identify teams. No team gave us a licence. Logos are not in git, a team whose terms ask for permission first gets a badge instead, and a team that asks gets its logo removed.
- **Flags:** [flag-icons](https://github.com/lipis/flag-icons) (MIT); region flags from Liquipedia Commons.
- **Libraries and fonts in the app:** their licences are at `/licences.txt` and `/licences-fonts.txt`.

A free, non-commercial hackathon project, not affiliated with or endorsed by any team, league, Riot Games, GRID, Cloud9 or JetBrains.

## Riot legal notice

Lookout isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
