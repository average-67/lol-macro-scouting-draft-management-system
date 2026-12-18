from fastapi import APIRouter

from lol_draft.api.deps import Answers, CatalogDep, Policy, TeamPath, WindowKey, problem
from lol_draft.core.errors import NotFound
from lol_draft.dao.answers import WHOLE_KEY
from lol_draft.schemas.catalog import ChampionEntry, Filters, HealthOut, PlayerPlacesOut, TeamEntry
from lol_draft.schemas.enums import ErrorCode, Feature
from lol_draft.schemas.reference import ReferenceOut
from lol_draft.schemas.scope import ScopeOut

NO_DATA = problem(404, "the export stored no reference", ErrorCode.not_found)


def router() -> APIRouter:
    r = APIRouter(prefix="/api", tags=["data"])

    @r.get(
        "/health",
        summary="Check that the data is loaded",
        description="Decision: which data the answers rest on, and up to which event.\n\n"
        "Whether the app database holds games, how many games and teams, the data cut (the "
        "event of the latest game) and the export's layout version. Every other answer counts "
        "the games up to the data cut.",
        response_description="Data status, size, data cut and export version.",
    )
    def health(catalog: CatalogDep) -> HealthOut:
        return catalog.health()

    @r.get(
        "/teams",
        summary="List the teams that can be scouted",
        description="Decision: which team to scout or prepare against.\n\n"
        "Every team with a game before the data cut, by display name. `slug` is "
        "the team key in every other route; `season`, `events` and `games` describe the "
        "team's latest season.",
        response_description="Teams, sorted by name.",
    )
    def teams(catalog: CatalogDep) -> list[TeamEntry]:
        return catalog.teams()

    @r.get(
        "/players",
        summary="List the players' countries and regions",
        description="Decision: which flag to put next to a player, and which players to filter "
        "by where they are from.\n\n"
        "Each handle's country and region. Show the source with the flags.",
        response_description="Source, snapshot date and handle -> country and region.",
    )
    def player_places(catalog: CatalogDep) -> PlayerPlacesOut:
        p = catalog.profiles
        return PlayerPlacesOut(
            source=p.players_source, fetched=p.players_fetched, players=p.players
        )

    @r.get(
        "/champions",
        summary="List every champion seen in a draft",
        description="Decision: which champion to name when filling a draft.\n\n"
        "Champion names as the data spells them (picks and bans, all leagues), "
        "with the key of the Data Dragon square icon. Show Riot's legal notice with the icons.",
        response_description="Champions, sorted by name.",
    )
    def champions(catalog: CatalogDep) -> list[ChampionEntry]:
        return catalog.champions()

    @r.get(
        "/reference",
        summary="Show the league-wide reference: facts, win gate, list test, notes",
        description="Decision: how far to trust the draft lists and how much weight to give "
        "the draft against the teams' form.\n\n"
        "League facts measured once on 2025-26, each a code with its counts; the win gate per "
        "season (does record plus draft call winners better than the record alone; `evidence` "
        "repeats only when the two 95% ranges do not overlap); `tests`, keyed by `key`, the "
        "value of every `test` field in the answers; the walk-forward test of the draft lists "
        "the API serves, every step scored with only the games before it, against the league's "
        "plain list; and the fixed notes as codes with their numbers. The client words them.",
        response_description="The reference.",
        responses=NO_DATA,
    )
    def reference(answers: Answers) -> ReferenceOut:
        found = answers.find(Feature.reference, WHOLE_KEY)
        if found is None:  # an export always writes it: this app database is broken
            raise NotFound(ErrorCode.not_found, path="/api/reference")
        return ReferenceOut.model_validate(found)

    return r


def scoped() -> APIRouter:
    r = APIRouter(prefix="/api/teams/{team}", tags=["data"])

    @r.get(
        "/filters",
        summary="List the windows one team can be scouted in",
        description="Decision: which season or event window to scout this team in.\n\n"
        "The seasons, events and patches the team has games in before the data cut, with game "
        "counts, and the `window` values the team routes take. `ranges` lists every patch range "
        "inside a season, an event or all games, with its count and, when it is not served, why. "
        "Windows are seasons, events and patches, never day counts. For one window (`window`, "
        "else the default of the team routes, echoed in `scope`): the `opponents`, `sides`, "
        "`slices` (game numbers), `players`, `champions` and `roles` the routes answer for, with "
        "their games; a value not listed gives 404 or 422.",
        response_description="Filter values, newest first.",
        responses=problem(
            404,
            "unknown team or window",
            ErrorCode.team_not_found,
            ErrorCode.window_not_found,
        )
        | problem(422, "a value over its length limit", ErrorCode.invalid_request),
    )
    def filters(
        team: TeamPath, catalog: CatalogDep, policy: Policy, window: WindowKey = None
    ) -> Filters:
        f = policy.filters(team, window, None, meta=True)
        return catalog.filter_values(team, ScopeOut(window=f.window, played=f.games))

    return r
