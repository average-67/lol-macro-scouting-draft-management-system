from dataclasses import dataclass, field

from lol_draft.schemas.enums import HistoryHow

type Prop = dict[str, object]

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


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    path: str
    properties: dict[str, Prop] = field(default_factory=dict)
    required: tuple[str, ...] = ()
    count_note: str | None = "Every share comes as count of total; the client greys a small total."

    def schema(self) -> dict[str, object]:
        return {
            "name": self.name,
            "description": f"{self.description} {self.count_note}"
            if self.count_note
            else self.description,
            "inputSchema": {
                "type": "object",
                "properties": self.properties,
                "required": list(self.required),
                "additionalProperties": False,
            },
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
        "When each player finishes his first item and what he builds, beside the league.",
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
