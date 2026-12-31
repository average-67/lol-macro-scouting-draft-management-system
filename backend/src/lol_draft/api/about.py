DESCRIPTION = """
League of Legends draft preparation for coaches: scouting reports, map play, single matches, a live
Fearless draft board and series ledger, built on the GRID esports data.

**Fresh every morning.** Answers are counted from the database, which takes new matches from GRID
every night. `data_cut` in `/api/health` names the last event it holds.

**Names, not IDs.** Teams are keyed by name slug (`/api/teams`), players by name, series by
`YYYY-MM-DD-slugA-slugB`.

**Numbers.** A share is `count` of `total` (12 of 20 games); the client divides it and greys a small
`total`. A measure is a value in the unit of its field name (gold, per minute), beside its `games`.
A record says what happened. A flag is a call that also held up on later games
(`/api/teams/{team}/flags`); `/api/accuracy` lists every test.

**Windows and filters.** `window` is "all", a season, an event or a range of patches;
`/api/teams/{team}/filters` lists those of a team. `opponent`, `game_number`, `side`, `patch` and
`phase` narrow the games an answer counts, `player`, `role` and `champion` narrow its rows. A filter
the route cannot apply is 422.

**Errors.** Every 401, 404, 413, 422 and 429 is `{"code", "params"}`; the client words it.
`no_games_in_window` means no game fits the filters, `no_round_detail` that the games are there but
only with their results: objectives, economy, items and the maps need more.

**Access.** With a password set, every route but `/api/health` asks for it: HTTP Basic, any user
name. Each client may send a limited number of requests a minute.

**Data licence.** Built on GRID esports data licensed for the Cloud9 x JetBrains hackathon only. The
API serves results, statistics and single matches, never the files, events or IDs of GRID.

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
