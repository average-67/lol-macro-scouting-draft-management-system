# Backend

Lookout's API: Python and FastAPI over the PostgreSQL database in [database/](../database). It counts; the pages in [frontend/](../frontend) write the sentences.

| Command | What it does |
| -- | -- |
| `uv run lol-draft serve` | starts the API; needs `DATABASE_URL` |
| `uv run lol-draft evaluate` | tests the calls on past games, writes [docs/evaluation.md](../docs/evaluation.md) and saves the result in the database. A call that comes out differently from what the app serves is printed; with `--strict` it also ends with exit code 1, which we use on our full database before a release |
| `uv run lol-draft openapi` | writes the contract the frontend is generated from; `--check` only compares |

`docker compose up` in the repository root starts it with everything it needs. The API then describes itself at http://localhost:8100/api/docs.

## Try an endpoint

[http/](http) has a request with checks for every endpoint. Open a file in PyCharm or WebStorm, choose the environment and press Run, or start "HTTP" from the run configurations. `tests/unit/test_http_files.py` fails when an endpoint has no request.

## Test it

```sh
uv run pytest backend
```

The tests build a small invented league on a throwaway PostgreSQL server. No test reads real data.

## Find your way

| Folder in `src/lol_draft/` | What is in it |
| -- | -- |
| `api/` | routes, middleware, errors |
| [`services/`](src/lol_draft/services/README.md) | what each page shows |
| [`evaluate/`](src/lol_draft/evaluate/README.md) | the tests of our calls |
| `dao/` | all SQL |
| `schemas/` | the shape of every answer |
| `core/` | rules of the game and arithmetic |

How it works is in [docs/api.md](../docs/api.md), the rules of the code are in [AGENTS.md](AGENTS.md).
