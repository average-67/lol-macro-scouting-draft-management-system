# AGENTS.md (backend)

FastAPI + Polars API. Design: [docs/superpowers/specs/2026-12-03-backend-rebuild-design.md](../docs/superpowers/specs/2026-12-03-backend-rebuild-design.md).

## Structure

- Code lives in `src/lol_draft/`.
- `ingest/`: reads the GRID data (`meta.py`, `feed.py`, `align.py`, `roles.py`) and writes four Parquet tables to `.cache/tables` (`build.py`); `bundle.py` writes the hosted bundle and `scan.py` is the licence scanner. Nothing else writes data.
- `engine/`: pure functions over a `Tables` object (`tables.py`). Every answer takes `as_of` and reads games only through `Tables.before(as_of)`, so the replay and the leakage test run the same code as the API. Response models live in `engine/models.py`; shared evidence types (`Rate`, `Line`, `wilson`, `shrink`) in `engine/evidence.py`.
- `api/`: `app.py` builds the FastAPI app from a `Tables`; `routes.py` is HTTP only.
- `cli.py`: the `lol-draft` commands (`ingest`, `replay`, `bundle`, `scan`, `serve`, `openapi`).
- Imports point one way: `ingest` and `engine` never import `api`; `engine` never imports `ingest`.

## Rules

- Every number in a response is a `Rate` or carries one (`x/n` with a unit).
- Walk-forward only: no engine function reads a game that started at or after its `as_of`.
- Windows are patches, splits, events and seasons, never day counts.
- Verdict text comes from the engine, so wording is unit-tested; the client never builds it.
- No GRID IDs in any response: teams and players by name slug, series by `date-team-team` keys.

## Conventions

- Fix ruff findings instead of adding `noqa`; add a rule to the ignore list only with a reason. No `fmt: skip`, no `type: ignore`.
- Records in frozen dataclasses or Pydantic models; behaviour in small functions or classes. Docstrings and comments only for the why, a unit or a rule.
- Pass tables between steps as Polars DataFrames.
- Tests build GRID-shaped data in code (`tests/support/grid.py`, `tmp_path`) and never read the real data repo. Test folders are namespace packages without `__init__.py`.
- After changing API models or routes, regenerate `contract/openapi.json` (`uv run lol-draft openapi`).

## Commands

Run from the repo root: `uv run pytest` · `uv run ruff format` · `uv run ruff check --fix` · `uv run ty check` · `uv run lol-draft ingest`
