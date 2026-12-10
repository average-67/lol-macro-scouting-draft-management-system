# The routes the e2e and API tests call.

GETS = [
    "/api/health",
    "/api/teams",
    "/api/champions",
    "/api/teams/alpha-esports/filters",
    "/api/teams/alpha-esports/players?side=blue",
    "/api/teams/alpha-esports/draft-habits?opponent=beta",
    "/api/teams/alpha-esports/fearless",
    "/api/teams/alpha-esports/objectives",
    "/api/teams/alpha-esports/economy",
    "/api/teams/alpha-esports/maps/kills",
    "/api/teams/alpha-esports/jungle",
    "/api/teams/alpha-esports/preview?opponent=beta",
    "/api/teams/alpha-esports/matchup?opponent=beta",
    "/api/teams/alpha-esports/sheet?opponent=beta",
    "/api/reference",
    "/api/champions/Aatrox/lanes",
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
POSTS = ["/api/draft/board", "/api/draft/ledger"]
