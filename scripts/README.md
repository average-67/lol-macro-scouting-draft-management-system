# Scripts

What a person runs by hand. The app itself needs none of them: every night the [grid loader](../grid_loader/README.md) keeps the data fresh.

| Script | Why it exists | When to run it |
| -- | -- | -- |
| `load-data.sh` | fills the local database from GRID's files | the first time, and after new files |
| `copy-data.sh` | copies a whole database that has the data | to skip the load, if you have an address to copy from |
| `fetch_items.py` | gets the list of finished items for each patch | when a new patch changes the items |

## load-data.sh

```sh
scripts/load-data.sh
```

You need Docker, uv, and the hackathon's files in `../stl-hackathon-2026-grid-starter`. A folder `../grid-open-access` with saved GRID Open Access answers is used when it is there. Where else the folders may be is in [data-pipeline.md](../docs/data-pipeline.md#two-ways-in-one-way-through). What you write after the name goes to `grid-loader load`, for example `--hackathon <folder>`.

1. It starts the PostgreSQL of `compose.yaml` and waits until it answers.
1. `grid-loader load` makes the tables if they are missing, reads the files, compares them with the database and writes only the difference. The first time that is everything, about five minutes. Run again without new files, it writes no match.
1. `lol-draft evaluate` tests our calls on the loaded games, so that the Accuracy page has its numbers. The file `docs/evaluation.md` stays as it is.

A running app shows the new data within five minutes.

## copy-data.sh

```sh
scripts/copy-data.sh postgresql://user@host/database
```

**It deletes the local database first.** The one it copies from is only read. You need Docker, and `pg_dump` 18 on your computer. It takes about 20 seconds.

1. It starts the local PostgreSQL, drops the database `lookout-db` and makes it empty.
1. It streams a dump of the other database into it. No file is written.
1. It brings the tables and views to the version of this folder, and restarts the API.

The data is GRID's: copy it only between our own private databases, see [what may be shown](../docs/data-pipeline.md#what-may-be-shown).

## fetch_items.py

```sh
uv run python scripts/fetch_items.py
```

GRID says what a player bought, but not which items are finished ones. This script asks Riot's Data Dragon for the items of each patch from 15.1 on. An item is finished when it is built from parts, costs at least 1,500 gold and builds into nothing the shop sells. The result is `grid_loader/src/grid_loader/data/items.json`, which is in git. The next `grid-loader load` uses it.
