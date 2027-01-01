# API

FastAPI over the views of the schema `api`. It counts and answers with values; the pages write the sentences. The code is in [backend/](../backend).

The running API describes itself at `/api/docs`: every route starts with the decision of a coach that it helps with.

## Layers

```mermaid
flowchart LR
  request(["request"])
  middleware["middleware<br/>guard, cache"]
  routes["routes<br/>one per question"]
  services["services<br/>count"]
  dao["dao<br/>all SQL"]
  db[("views of<br/>schema api")]
  request --> middleware --> routes --> services --> dao --> db
```

| Layer | Job | May use |
| -- | -- | -- |
| `api` | routes, parameters, limits, errors | everything below but `evaluate` |
| `evaluate` | tests our calls on past games, see [forecasts.md](forecasts.md) | `services` and below |
| `services` | counts what each page shows, grouped by subject | `dao`, `schemas`, `core` |
| `dao` | reads the views, the only place with SQL | `schemas`, `core` |
| `schemas`, `core` | the shape of the answers; the rules of the game and the arithmetic | nothing of the above |

Imports point one way only. [A test](../backend/tests/unit/test_import_rules.py) fails when one points back, when SQL is written outside `dao`, or when a file other than `core/settings.py` reads the environment.

## What an answer looks like

```json
{ "count": 12, "total": 20 }
```

- **Every share is a `Share`**, the count and the total behind it. A page shows it as "60% (12/20 games)". So no percentage travels without its sample.
- **Values and codes, no sentences.** The same answer serves a page, a printed report and a test.
- **No GRID IDs.** Teams are slugs, players are handles, a series is `date-team-team`.
- **A record or a flag.** A record says what happened. A flag is a call that held up in a test. `/api/accuracy` lists every test with its result.

## Which games count

The routes of a team share their filters, as query parameters. The most important one is `window`:

| `window` | Games |
| -- | -- |
| `all`, or nothing | every game we have |
| `2026` | a season |
| `lcs-split-3-2026` | an event |
| `2025,2026` or `lcs-split-2-2026,lcs-split-3-2026` | a few seasons or events: a game counts when it is in one of them |
| `patches-16.14-16.15` | a range of patches |
| `2026~patches-16.14-16.15` | a range of patches inside the seasons or events |

Every route starts from all games, so a filter means the same everywhere. The order of a list does not matter: `2026,2025` and `2025,2026` are one answer. A name this team does not have is 404 `window_not_found`; a season or event with no game in the patch range is 404 `no_games_in_window`.

`GET /api/teams/{team}/filters` lists what a team can choose, newest first for seasons, events and patches, and most games first for the rest. Each entry has its `games`, and seasons, events and patches also have `detail`: how many of those games have a timeline. With `detail` 0 there are results only. There are no "last 30 days" windows: teams change with patches, events and seasons.

A filter that a route does not know is refused, never ignored. So an answer always counts what was asked.

**The league beside a team** counts the games this team did not play, on both sides. The team's opponents in its own games are left out as well, because their numbers there are the team's own, turned round.

**Small samples.** Under 8 games the page greys a number and gives no verdict.

**Results only.** Many games have a result and final numbers but no timeline. They count in records, drafts and history, and never in a number built from events. If nothing with a timeline is left, the answer is 404 `no_round_detail`.

## Why it is fast

- **One load, one object.** Everything the API knows about one load is one `Dataset`, which never changes. A new load is read beside the old one, then swapped in. The answers of the old load go with it, so there is nothing to clear by hand.
- **Rows are read once** per load, and kept in memory.
- **A ready answer is kept** as finished JSON, by its path and its filters. The first time a question takes 2 to 100 ms, after that about 3 ms.

## Protection

- The API has no public address. Caddy passes `/api` on to it, see [infrastructure.md](infrastructure.md).
- A client may send 1,200 requests a minute, and 20 for single games, which hold a replay. More gets 429.
- The API connects to the database read-only, and every answer carries strict security headers.
- A request body may have 64 KB at most.

## Errors

Every error has one shape: `{"code": "...", "params": {...}}`. The page turns the code into a sentence that says what to do next.

| Status | Codes |
| -- | -- |
| 404 | `team_not_found`, `window_not_found`, `champion_not_found`, `league_not_found`; `no_games_in_window` (nothing for these filters); `no_round_detail` (games there, but results only) |
| 422 | `invalid_request`, `invalid_opponent`, `same_team`; in a draft for example `wrong_turn`, `banned_this_game`, `picked_earlier` |
| 429 | `rate_limited` |

## The contract

[contract/openapi.json](../contract/openapi.json) is written from the code by `uv run lol-draft openapi`. `npm run api` makes the frontend's typed client from it. CI fails when the file and the code differ, so the two sides cannot drift apart.

[backend/http/](../backend/http) has a request with checks for every endpoint, to run from PyCharm or WebStorm. A test fails when an endpoint has none.
