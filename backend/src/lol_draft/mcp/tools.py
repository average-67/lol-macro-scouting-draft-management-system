# The tools: one per read endpoint of the API, the same names in the VALORANT app where the
# feature exists in both. Parameters are the endpoint's own query parameters.

from dataclasses import dataclass, field

type Prop = dict[str, object]

TEAM: Prop = {"type": "string", "description": "Team slug from list_teams."}
WINDOW: Prop = {
    "type": "string",
    "description": 'Window: "all", a season year, an event, a patch range or "last-5", '
    '"last-10", "last-20" from get_filters.',
}
OPPONENT: Prop = {"type": "string", "description": "The other team's slug from list_teams."}
SIDE: Prop = {"type": "string", "enum": ["blue", "red"], "description": "Only games on this side."}
GAME: Prop = {"type": "integer", "minimum": 1, "maximum": 5, "description": "Only this game, 1-5."}


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    path: str  # the endpoint; {team} comes from the arguments
    properties: dict[str, Prop] = field(default_factory=dict)
    required: tuple[str, ...] = ()
    count_note: str | None = (
        "Every count comes as x of n with its unit; a count under 8 is marked thin."
    )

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


def _team(name: str, description: str, feature: str, extra: dict[str, Prop] | None = None) -> Tool:
    props = {"team": TEAM, "window": WINDOW, **(extra or {})}
    return Tool(name, description, f"/api/teams/{{team}}/{feature}", props, ("team",))


def _pair(name: str, description: str, feature: str) -> Tool:
    props = {"team": TEAM, "opponent": OPPONENT, "window": WINDOW}
    return Tool(name, description, f"/api/teams/{{team}}/{feature}", props, ("team", "opponent"))


TOOLS = (
    Tool("list_teams", "List the teams that can be scouted, with their slugs.", "/api/teams"),
    _team(
        "get_filters",
        "List the windows (with first and last date), opponents, players and champions of one "
        "team.",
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
            "patch": {"type": "string", "description": 'Only games on this patch, e.g. "16.14".'},
        },
    ),
    Tool(
        "get_replay",
        "Replay a series' drafts: the board's call at each of the team's steps against what it "
        "took, with a running hit count. Without series, the series that can be replayed.",
        "/api/teams/{team}/replay",
        {
            "team": TEAM,
            "series": {"type": "string", "description": "A series key from get_history."},
        },
        ("team",),
    ),
    _pair("get_matchup", "Compare a team with its next opponent before the series.", "matchup"),
    _pair("get_sheet", "The one-page draft sheet against one opponent.", "sheet"),
    _team(
        "get_players",
        "A team's lineup with each player's champion pool.",
        "players",
        {"side": SIDE, "game_number": GAME},
    ),
    _team(
        "get_habits",
        "How a team drafts: champions, first bans and picks, side choices.",
        "habits",
        {"side": SIDE, "game_number": GAME},
    ),
    _team("get_flags", "Habits of a team that cleared the flag threshold.", "flags"),
    _team("get_protect", "Which of a team's picks opponents ban.", "protect"),
    _team("get_objectives", "A team's turrets, dragons, vision and jungle start.", "objectives"),
    _team("get_economy", "A team's gold lead at 15:00 and lane and player economy.", "economy"),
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
    Tool(
        "get_reference",
        "What the held-out tests showed, and every test behind the markers.",
        "/api/reference",
    ),
)
BY_NAME = {t.name: t for t in TOOLS}
