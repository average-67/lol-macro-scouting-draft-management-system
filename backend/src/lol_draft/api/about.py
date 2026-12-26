# The text of the API docs (/docs).

DESCRIPTION = """
League of Legends draft preparation for coaches: scouting reports, map play, a live Fearless
draft board and series ledger, built on the GRID esports data.

**One data path.** Every answer is read from the aggregate-only app database written by
`lol-draft export` (`backend/data/app.duckdb`), the same wherever the API runs; `lol-draft serve`
refuses to start without it. Every answer counts the games up to the data cut (`data_cut` in
`/api/health`).

**No GRID IDs.** Teams are keyed by name slug (`/api/teams`), players by name, series by
`YYYY-MM-DD-slugA-slugB`.

**Every number is a count, a share or a measure.** A share is `count` of `total` (12 of 20
games); the client divides it and greys a small `total`. A measure is a value in the unit of its
field name (gold, per minute), beside its `games`. Two kinds of content: a record (what
happened, no marker) and a flag (a call whose held-out test passed, in /api/teams/{team}/flags;
/api/accuracy says how sure we are).

**Windows** are seasons and events (tournaments), never day counts;
`/api/teams/{team}/filters` lists the values a team has games in. Game filters (`window`,
`opponent`, `game_number`, `side`, `patch`, `phase`) narrow the games an answer counts, row filters
(`player`, `role`, `champion`) narrow its rows; one a route cannot apply is 422.

**Access.** With a password set, every route but `/api/health` sits behind a password gate: HTTP
Basic, any user name, the shared password; without it the answer is 401. Browser origins are
allowed by CORS; each client is limited to a number of requests a minute (429).

**Settings** (environment variables): `LOL_DRAFT_PASSWORD` turns the password gate on;
`LOL_DRAFT_CORS_ORIGINS` is a comma-separated list of allowed origins (unset: localhost,
127.0.0.1 and file:// pages only); `LOL_DRAFT_RATE_LIMIT` is the requests per client a minute;
`LOL_DRAFT_APP_DB` points the API at another app database.

**Team features** (`/api/teams/{team}/...`): a window is "all", one season or one event, and
nothing stored for the request (a window or slice with no games) answers 404
`no_games_in_window`, or `no_round_detail` when the team has games there but none with in-game
detail (result-only data) and the feature needs it: objectives, economy, items and the maps.
The draft board, ledger, forecast and lane answers read the app
database's counters, counted at the data cut. Aggregates only: no dates, no single game.

**Draft lists** count each player's games by recency bucket, and carry codes and counts only
(`Why.code`): the client words them.

Errors: every 404, 413, 422, 401 and 429 is `{"code", "params"}`: a stable code and the values
for its
message; the client words it.

**Data licence.** Built on GRID esports data licensed for the Cloud9 x JetBrains hackathon
only. The data is never published; the API serves aggregates only.

**Riot notice.** Lookout is not endorsed by Riot Games; League of Legends is a trademark of Riot
Games, Inc. Game images come from Riot's Data Dragon; no Riot logos are used.
"""
TAGS = [
    {
        "name": "data",
        "description": "What the data holds: health, teams, champions, filters, and the "
        "league-wide accuracy of each call (held-out tests against plain guesses).",
    },
    {"name": "team", "description": "One team's features, each beside the league."},
    {
        "name": "draft",
        "description": "The draft itself: forecast before it, the live board and the Fearless "
        "ledger of a series in progress.",
    },
    {"name": "champions", "description": "One champion's lane answers."},
]
