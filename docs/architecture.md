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

[Vantage](https://github.com/average-67/vantage), the sister app for VALORANT, has the same layout and a database of its own.

## The path of one match

1. **Load.** The loader compares each match with its fingerprint from the last load. Only new, changed and removed matches are written, in one transaction. More in [data-pipeline.md](data-pipeline.md).
1. **Check.** Before the transaction ends, a list of checks runs over the whole database. One wrong row, and nothing is saved.
1. **Notice.** The API looks for a new load every five minutes. It reads the new data beside the old, then swaps. Nobody waits, and nobody sees half a load.
1. **Answer.** A question is counted once and kept until the next load. More in [api.md](api.md).
1. **Show.** The page turns values into sentences and pictures. More in [frontend.md](frontend.md).

A bad night is safe: the last good data stays, and the log in the database says what went wrong.

## Three ideas that shape it

- **A table holds what GRID sends, once. Everything we count from it is a view or a function.** Two pages cannot show two numbers for the same thing, and a new number needs no new load. More in [database.md](database.md).
- **A call is shown as a call only if it held up on games it had not seen.** Everything else is shown as a record of what happened. More in [forecasts.md](forecasts.md).
- **As few moving parts as possible.** One database, one API process that keeps its answers in memory. There is no second store and no queue, so there is nothing to keep in step.

## Add a number to a page

1. Write it as a column or a view in [views.sql](../database/sql/views.sql). A field of GRID that has no column yet is already saved in the schema `raw`.
1. Give the API what it needs in [api.sql](../database/sql/api.sql) and [tables.py](../backend/src/lol_draft/dao/tables.py). A test compares the two.
1. Count it in the service of its page, and add a field to the answer in `schemas/`.
1. Run `uv run lol-draft openapi`, then `npm run api` in `frontend/`. The page now has the new field with its type.

No data has to be loaded again.
