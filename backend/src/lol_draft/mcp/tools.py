from lol_draft.mcp.tool import Prop, Tool
from lol_draft.schemas.enums import HistoryHow, MapKind, MapPhase

TEAM: Prop = {"type": "string", "description": "Team slug from list_teams."}
WINDOW: Prop = {
    "type": "string",
    "description": 'Window: "all", a season year, an event, or a patch range from get_filters.',
}
OPPONENT: Prop = {"type": "string", "description": "The other team's slug from list_teams."}
SIDE: Prop = {"type": "string", "enum": ["blue", "red"], "description": "Only games on this side."}
GAME: Prop = {"type": "integer", "minimum": 1, "maximum": 5, "description": "Only this game, 1-5."}
PLAYER: Prop = {"type": "string", "description": "Only this player."}
ROLE: Prop = {
    "type": "string",
    "enum": ["top", "jungle", "mid", "bot", "support"],
    "description": "Only this role.",
}
GONE: Prop = {
    "type": "array",
    "items": {"type": "string"},
    "description": "Champions locked by earlier games of the series (Fearless).",
}


def _team(
    name: str,
    description: str,
    feature: str,
    extra: dict[str, Prop] | None = None,
    required: tuple[str, ...] = (),
) -> Tool:
    props = {"team": TEAM, "window": WINDOW, **(extra or {})}
    return Tool(name, description, f"/api/teams/{{team}}/{feature}", props, ("team", *required))


def _pair(name: str, description: str, feature: str) -> Tool:
    return _team(name, description, feature, {"opponent": OPPONENT}, ("opponent",))


TOOLS = (
    Tool("list_teams", "List the teams that can be scouted, with their slugs.", "/api/teams"),
    _team(
        "get_filters",
        "List the seasons, events and patches of one team with their games, and the opponents "
        "that answer in a window.",
        "filters",
    ),
    _team(
        "get_history",
        "List a team's series and games with date, opponent, result, side, picks and bans; "
        "with opponent, their meetings. History, never a forecast.",
        "history",
        {
            "opponent": OPPONENT,
            "champion": {"type": "string", "description": "Only games with this champion."},
            "how": {
                "type": "string",
                "enum": [how.value for how in HistoryHow],
                "description": "With champion: what the team did with it.",
            },
            "game_number": GAME,
            "patch": {"type": "string", "description": 'Only games on this patch, e.g. "16.14".'},
            "player": {"type": "string", "description": "Only games this player played."},
            "side": SIDE,
            "result": {
                "type": "string",
                "enum": ["won", "lost"],
                "description": "Only won or lost.",
            },
        },
    ),
    Tool(
        "get_replay",
        "Replay a series' drafts: the board's call at each of the team's steps against what it "
        "took, with a running hit count. The series is a get_history key with replay true.",
        "/api/teams/{team}/replay/{series}",
        {
            "team": TEAM,
            "series": {"type": "string", "description": "A series key from get_history."},
        },
        ("team", "series"),
    ),
    Tool(
        "get_forecast",
        "The likeliest first bans and first picks of a team against one opponent, a ranked list "
        "from counts.",
        "/api/teams/{team}/forecast",
        {"team": TEAM, "opponent": OPPONENT, "gone": GONE},
        ("team", "opponent"),
    ),
    _team(
        "get_lines",
        "The bans two teams aim at each other, with the player hit and the likeliest replacements.",
        "lines",
        {"opponent": OPPONENT, "gone": GONE},
        ("opponent",),
    ),
    _pair("get_matchup", "Compare a team with its next opponent before the series.", "matchup"),
    _pair(
        "get_sheet",
        "The rows of the draft sheet against one opponent: players, first bans, bans, flags.",
        "sheet",
    ),
    _team(
        "get_players",
        "A team's lineup with each player's champion pool.",
        "players",
        {
            "side": SIDE,
            "game_number": GAME,
            "player": PLAYER,
            "role": ROLE,
            "champion": {"type": "string", "description": "Only the pool rows on this champion."},
        },
    ),
    _team(
        "get_champions",
        "How a team plays each champion: games, wins, players, side, items, ultimates per game.",
        "champions",
        {
            "player": PLAYER,
            "role": ROLE,
            "champion": {"type": "string", "description": "Only the rows on this champion."},
        },
    ),
    _team(
        "get_items",
        "When each player finishes a first item and what they build, beside the league.",
        "items",
        {"player": PLAYER, "role": ROLE},
    ),
    _team(
        "get_habits",
        "How a team drafts: champions, first bans and picks, side choices.",
        "habits",
        {"side": SIDE, "game_number": GAME},
    ),
    _team("get_flags", "Calls about a team that held up: bans, side, traits.", "flags"),
    _team(
        "get_objectives",
        "A team's turrets, first inhibitor, dragons, vision and jungle start.",
        "objectives",
        {"side": SIDE},
    ),
    _team(
        "get_economy",
        "A team's gold lead at 15:00 and lane and player economy.",
        "economy",
        {"side": SIDE, "player": PLAYER, "role": ROLE},
    ),
    _team(
        "get_map",
        "Where a team's wards, kills or deaths fall, per cell of a 20 x 20 grid of the map.",
        "maps/{kind}",
        {
            "kind": {
                "type": "string",
                "enum": [kind.value for kind in MapKind],
                "description": "What the cells count.",
            },
            "phase": {
                "type": "string",
                "enum": [phase.value for phase in MapPhase],
                "description": "Only this part of the game: laning to 14:00, mid to 25:00, late.",
            },
        },
        ("kind",),
    ),
    Tool(
        "list_champions", "List every champion seen in a draft.", "/api/champions", count_note=None
    ),
    Tool(
        "get_lane_counters",
        "Champions expected to lead a champion's lane at 15:00. A lane fact, not a win chance.",
        "/api/champions/{champion}/lane-counters",
        {
            "champion": {"type": "string", "description": "Champion name from list_champions."},
            "role": {**ROLE, "description": "The lane; without it, the champion's usual role."},
        },
        ("champion",),
    ),
    Tool(
        "list_players",
        "List the country and region of each player.",
        "/api/players",
        count_note=None,
    ),
    Tool(
        "get_accuracy",
        "How often each call the app makes came true on unseen games, and what is only a record.",
        "/api/accuracy",
    ),
    Tool(
        "get_presence",
        "League-wide picks and bans of every champion in one league and patch, "
        "with plain game counts.",
        "/api/champions/presence",
        {
            "league": {"type": "string", "description": 'League name, e.g. "LEC".'},
            "patch": {"type": "string", "description": 'Patch, e.g. "16.1".'},
        },
        count_note=None,
    ),
)
BY_NAME = {t.name: t for t in TOOLS}
