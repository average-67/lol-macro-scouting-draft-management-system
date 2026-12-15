# The routes the e2e and API tests call.

GETS = [
    "/api/health",
    "/api/teams",
    "/api/champions",
    "/api/teams/alpha-esports/filters",
    "/api/teams/alpha-esports/players?side=blue",
    "/api/teams/alpha-esports/habits?opponent=beta",
    "/api/teams/alpha-esports/flags",
    "/api/teams/alpha-esports/protect",
    "/api/teams/alpha-esports/objectives",
    "/api/teams/alpha-esports/economy",
    "/api/teams/alpha-esports/maps/kills",
    "/api/teams/alpha-esports/forecast?opponent=beta",
    "/api/teams/alpha-esports/history?opponent=beta",
    "/api/teams/alpha-esports/replay",
    "/api/teams/alpha-esports/matchup?opponent=beta",
    "/api/teams/alpha-esports/sheet?opponent=beta",
    "/api/reference",
    "/api/champions/Aatrox/lane-counters",
]
SERIES = {
    "teams": ["alpha-esports", "beta"],
    "best_of": 3,
    "game1_holder": "alpha-esports",
    "games": [
        {
            "blue": "alpha-esports",
            "red": "beta",
            "first_pick": "alpha-esports",
            "actions": [{"kind": "ban", "team": "alpha-esports", "champion": "Zed"}],
        }
    ],
}
POSTS = ["/api/draft/board", "/api/draft/fearless"]
