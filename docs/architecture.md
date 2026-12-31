# Architecture

Four small services around one PostgreSQL database. A match GRID publishes today is on a coach's screen tomorrow morning, without a build and without anyone's computer.

```mermaid
flowchart LR
  GRID(["GRID<br/>matches, drafts, events"])
  coach(["Coach's browser"])

  subgraph app [Lookout]
    loader["grid_loader<br/>every night"]
    db[("PostgreSQL<br/>lookout-db")]
    backend["backend<br/>FastAPI"]
    frontend["frontend<br/>React behind Caddy"]
  end

  assets["Assets server<br/>logos, flags"]
  ddragon["Riot Data Dragon<br/>champions, items, map"]

  GRID -->|what changed| loader
  loader -->|one transaction| db
  db -->|views of schema api| backend
  backend -->|JSON| frontend
  frontend --> coach
  assets --> coach
  ddragon --> coach
```

| Service | Folder | What it does | Open to the internet |
| -- | -- | -- | -- |
| Pages | [frontend/](../frontend) | Caddy serves the built React app and passes `/api` on | yes, the only one |
| API | [backend/](../backend) | reads the database, counts, answers in JSON | no |
| Loader | [grid_loader/](../grid_loader) | asks GRID what changed, checks it, writes it, stops | no address at all |
| Database | [database/](../database) | tables, views and their history | no |

Each service has its own Dockerfile and is built only when its own files change. [compose.yaml](../compose.yaml) starts the same four on a laptop, so what we test is what runs. [Vantage](https://github.com/average-67/vantage), the sister app for VALORANT, has the same layout and its own database.

## From GRID to the page

1. **Load.** `grid_loader` compares each match with the fingerprint of the last load. New, changed and removed matches go into temporary tables, then into the real ones, in one transaction.
1. **Check.** [checks.sql](../database/sql/checks.sql) runs inside that transaction. One wrong row, and nothing is saved. An update that would change more than 10% of the matches stops and waits for a person.
1. **Notice.** The API looks for a new load every five minutes. It reads the new data beside the old, then swaps. Nobody waits and nobody sees half a load.
1. **Answer.** Each question is counted once and then kept until the next load. The questions coaches ask first are counted before the first visit.

A bad night is safe: the last good data stays, and `data_loading.load_logs` says what went wrong.

## The database

One rule decides where a thing goes: **a table holds what GRID sends, once. Everything we count from it is a view.** Two numbers on two pages cannot disagree, because there is one place where each is counted, and a new metric needs no new load.

```mermaid
flowchart LR
  subgraph tables [Tables, written by the loader]
    public["public<br/>leagues, teams, players,<br/>matches, games, drafts, totals"]
    events["events<br/>what happened inside a game,<br/>second by second"]
    raw["raw<br/>GRID's own final numbers,<br/>every field"]
    log["data_loading<br/>loads, fingerprints,<br/>GRID IDs, evaluations"]
  end
  views["views in public<br/>facts per game, player, minute"]
  api["schema api<br/>what the API reads"]
  public --> views
  events --> views
  views --> api
  public --> api
```

| Schema | Holds | Why it is apart |
| -- | -- | -- |
| `public` | the tournament tree and one row per game, team and player | small, read by almost every question |
| `events` | kills, objectives, items, levels, ultimates, wards, movement | large, and only games with a timeline have it |
| `raw` | every number of GRID's final state as JSON | a field nobody uses yet is already saved |
| `data_loading` | the log of loads, a fingerprint per match, evaluations | the only place with GRID IDs, which never reach the API |
| `api` | views shaped for the pages | the API reads nothing else |

```mermaid
erDiagram
  leagues ||--o{ tournaments : has
  tournaments ||--o{ matches : has
  matches ||--|{ games : "is played as"
  patches ||--o{ games : "is played on"
  games ||--|{ draft_steps : "bans and picks"
  games ||--|{ team_games : "one per side"
  games ||--|{ player_games : "one per player"
  teams ||--o{ team_games : plays
  players ||--o{ player_games : plays
  champions ||--o{ draft_steps : "is chosen in"
  player_games ||--o{ player_minutes : "gold, xp, cs"
  games ||--o{ kills : ""
  games ||--o{ objectives : ""
  games ||--o{ items : ""
  games ||--o{ movement : ""
```

It holds 5,118 matches and 10,558 games of the teams in the hackathon data and their opponents, 1.3 million events, in under 1 GB.

- Our own small numbers are the keys. GRID IDs sit in one table and go no further.
- Every table has a primary key that says what a row is, and foreign keys and checks that refuse a row that makes no sense.
- Tables change only through [migrations](../database/migrations/versions). Views are files, made new by every migration run, so changing one is an edit and not a migration.
- A match that must not count, such as a remake, stays in the table with an `excluded_reason`.

### Add a number to a page

1. Write it as a column or a view in [views.sql](../database/sql/views.sql). If GRID sends a field we have no column for, it is in `raw` already.
1. Give the API what it needs in [api.sql](../database/sql/api.sql) and [tables.py](../backend/src/lol_draft/dao/tables.py). A test compares the two.
1. Count it in the service of its page and add a field to the answer in `schemas/`.
1. `uv run lol-draft openapi`, then `npm run api` in `frontend/`: the page now has the new field with its type.

No data has to be loaded again for any of this.

## The API

Layers point one way, and [a test](../backend/tests/unit/test_import_rules.py) keeps it so:

`api` (routes, limits, errors) → `services` (what each page says) → `dao` (all SQL) → the views of `api`

- Endpoints and fields are in `contract/openapi.json` and at `/api/docs` on the running API. The frontend's client is generated from that file.
- The API sends values and codes. The frontend writes the sentences.
- The whole data set of one load is one object, `Dataset`. It never changes; a new load makes a new one.
- `evaluate` plays the seasons day by day, tests each rule on games it has not seen, and saves the result in the database. A call that did not hold up is shown as a record of what happened, never as advice.

### Numbers

- A share is `Share {count, total}`, shown as "12 of 20 games". The page greys a `total` under 8 and gives no verdict on it.
- A **record** says what happened. A **flag** is a call whose test held up on later games. `/api/accuracy` lists every test.

### Windows

`window` says which games count:

| Key | Games |
| -- | -- |
| `all` | every game in scope |
| `2026` | a season |
| `lcs-split-3-2026` | an event |
| `patches-16.14-16.15` | a patch range |
| `2026~patches-16.14-16.15` | a patch range inside a season or an event |

`GET /api/teams/{team}/filters` lists the windows of a team. With no `window`, draft answers use the team's latest patches, back to 10 games; objectives, economy, items and maps use `all`.

### Errors

Every error is `{"code": "...", "params": {...}}`.

| Status | Codes to expect |
| -- | -- |
| 404 | `window_not_found`; `no_games_in_window` (nothing for these filters); `no_round_detail` (games there, but results only) |
| 422 | `invalid_request` (a filter the route does not take is refused, never ignored); `invalid_opponent` |
| 401, 429 | wrong password; too many requests |

## GRID data, what to know

Two sources, one set of tables; `games.source` says which.

- **The hackathon's files** have everything that happened inside a game. `games.has_timeline` marks them.
- **[GRID Open Access](deploy.md#grid-open-access)** has results, drafts and final numbers of many more games, and new ones every day.

Reading a feed of the hackathon's files:

- A feed is one `.jsonl.zst` per series, up to about 1 GB unpacked: stream it.
- `seriesState` is complete only when `includesFullState` is true. Merge partial states into the last full one by ID; a missing field is not a deletion.
- An event type reads `actor-action-target`. A `!` before the action reverses an earlier event, as in `player-!purchased-item`.
- `draftActions` is the source for picks and bans; events are the fallback.
- There is no role field and there are no ward events. Roles are inferred from play, wards from inventory.
- Only purchases and sales of items are events. Parts used up and items that turn into others show in full states alone, minutes apart, so their time means "by then".
- Every `player-used-ability` seen is an ultimate, once per press of R. There are no fields for summoner spells.
