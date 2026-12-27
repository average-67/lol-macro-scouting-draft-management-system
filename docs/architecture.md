# Architecture

How the app gets from GRID files to a coach's screen. Endpoints and fields are in `contract/openapi.json` (also at `/docs` on the running API), what each feature answers is in [features.md](features.md), and code layout is in [backend/AGENTS.md](../backend/AGENTS.md) and [frontend/AGENTS.md](../frontend/AGENTS.md).

```mermaid
flowchart LR
  G["GRID files<br/>outside the repo"] -->|ingest| B[("build.duckdb<br/>stays on this machine")]
  B -->|evaluate| E["docs/evaluation.md"]
  B -->|"export + leak scan"| A[("app.duckdb<br/>results only")]
  A --> S["API and MCP server"]
  S --> R["React app"]
```

## One data path

1. `ingest` reads the GRID feeds into the build database, `.cache/build.duckdb`. It holds licensed detail and never leaves the machine.
1. `evaluate` tests every rule on later games than it was set on and writes [evaluation.md](evaluation.md).
1. `export` computes every answer ahead of time and writes the app database, `backend/data/app.duckdb`. Its last step is a leak scan: one finding fails the run and the previous file stays.
1. `serve` reads only the app database, the same on a laptop and on the server. It refuses to start without the file, or with one written by older code (`EXPORT_VERSION`).

Most answers are looked up by feature, team, window, opponent and slice (a side or a game number). The sheet, the flags and the draft board are put together from stored rows when asked.

## Numbers

- A share is `Share {count, total}`, shown as "12 of 20 games". The app greys a `total` under 8 and gives no verdict on it.
- A **record** says what happened. A **flag** is a call whose test held up on later games. `/api/accuracy` lists the result of every test, and only flags read like advice.
- The API sends values and codes; the frontend writes the sentences.

## Windows

`window` says which games count:

| Key | Games |
| -- | -- |
| `all` | every game in scope |
| `2026` | a season |
| `lcs-split-3-2026` | an event |
| `patches-16.14-16.15` | a patch range |
| `2026~patches-16.14-16.15` | a patch range inside a season or an event |

`GET /api/teams/{team}/filters` lists the windows a team has. With no `window`, draft answers use the team's latest patches, back to 10 games. Objectives, economy, items and maps use `all`, because recent patches are mostly result-only games.

A team whose games all came with results only has no gold, items, wards and positions. `/api/teams` says so per team (`detail: false`, read from the stored answers); the app then leaves out its items, economy and the map pages instead of showing empty blocks.

## Errors

Every error is `{"code": "...", "params": {...}}`.

| Status | Codes to expect |
| -- | -- |
| 404 | `window_not_found`; `no_games_in_window` (nothing for these filters); `no_round_detail` (games there, but results only) |
| 422 | `invalid_request` (a filter the route does not take is refused, never ignored); `invalid_opponent` |
| 401, 429 | wrong password; too many requests |

## GRID data, what to know

- Start from `lol/series.csv` and `meta/*.csv`; open a feed only for in-game detail. A feed is one `.jsonl.zst` per series, up to about 1 GB unpacked: stream it with `compression.zstd.open(path, "rt")`.
- `seriesState` is complete only when `includesFullState` is true. Merge partial states into the last full one by ID; a missing field is not a deletion.
- An event type reads `actor-action-target`. A `!` before the action reverses an earlier event, as in `player-!purchased-item`.
- Count only games with `session_valid = True`. IDs are strings.
- `draftActions` is the source for picks and bans; events are the fallback.
- There is no role field and there are no ward events. Roles are inferred from play, wards from inventory. From season 2026 on, a lane quest item names the role of most players, bot laners aside (`items_held.quest_role`); it checks the inferred role and does not replace it.
- Only purchases and sales of items are events. Parts used up, items that turn into others and items a rune hands out show in full states alone, minutes apart, so their time means "by then".
- Every `player-used-ability` seen is an ultimate, once per press of R. There are no fields for runes or summoner spells.
- An inhibitor is a `fortifier`.

## MCP server

`uv run lol-draft mcp` gives an AI assistant one read-only tool per read endpoint, over a running `serve`. Each tool states the type of its answer, taken from the contract, and answers data beside the text, so a client in code mode can call it from typed code. It speaks the current MCP version (2026-07-28) and the older ones that open with a handshake. The password goes only to this machine or over https. `.mcp.json` (Claude Code) and `.junie/mcp/mcp.json` (Junie) start it. `LOL_DRAFT_API` sets the address and `LOL_DRAFT_PASSWORD` the password.
