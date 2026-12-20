from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.board import Forecast
from lol_draft.schemas.counters import LaneCounter
from lol_draft.schemas.enums import FirstThing, Role


class ComfortLeft(Out):
    """One player's comfort champions still open in the series."""

    player: str = Field(description="Player name.")
    champions: list[str] = Field(
        description="Pool champions (decayed score of the player's games, half-life 20, at least "
        "1.5) not yet locked, sorted by name."
    )
    left: int = Field(
        description="How many of them are open: the count to read; "
        "the fewer, the likelier a pick new to the player."
    )
    denied: list[str] = Field(
        description="Pool champions gone for this game: locked, banned or picked so far; "
        "sorted by name."
    )
    instead: list[str] = Field(
        description="The 3 open champions the player is likeliest to pick in his role (the "
        "draft board's pick rate), likeliest first; empty when no pool champion is denied. "
        "Its accuracy row is `instead_in_list` in /api/accuracy."
    )


class Coverage(Out):
    """Can every remaining game still be filled with each player's open comfort picks?"""

    filled: int = Field(
        description="Player x remaining-game slots matched to an open comfort champion, each "
        "champion used once across the team. How many open picks each player has is "
        "`comfort_left[].left`."
    )
    total: int = Field(description="All such slots: players x games left; 0 once the series ends.")


class StageSummary(Out):
    """One completed game for one team: picks its players had played before, and new ones."""

    team: str = Field(description="Team slug.")
    game_number: int = Field(description="Game number in the series, 1 to 5.")
    expected: int = Field(
        description="Picks a current player of the team had played before the data cut."
    )
    picks: int = Field(description="The team's picks in the game (5 when complete).")
    new: list[str] = Field(description="Picks no current player had played before, draft order.")


class AnswersLeft(Out):
    """For one pick of the current game: its lane answers, gone or still open."""

    team: str = Field(description="Slug of the team that picked the champion.")
    champion: str = Field(description="The picked champion.")
    role: Role | None = Field(
        description="The champion's main role in the data; null when it has no games."
    )
    gone: list[str] = Field(
        description="Answers (expected +250 gold at 15:00) already locked, banned or picked in "
        "the series; biggest edge first."
    )
    open: list[LaneCounter] = Field(description="Answers still available; biggest edge first.")


class NextPick(Out):
    """One player's shortlist for the next game: open champions in his role, likeliest first."""

    role: Role = Field(description="The role of the seat.")
    player: str = Field(description="Player name: the one in this seat in the team's latest game.")
    champions: list[str] = Field(
        description="The 10 open champions (not locked, not picked in the game in progress) "
        "the player is likeliest to pick in the role, likeliest first: the league's picks in "
        "the role over the last 60 games plus the player's own recent games, half-life 10."
    )


class NextGame(Out):
    """Each team's shortlist for the next game of a Fearless series.

    `test` is next_game: hits count/total against the player's most-played open champions, in
    /api/accuracy `evaluation[]`.
    """

    teams: dict[str, list[NextPick]] = Field(
        description="Team slug -> one entry per seat of the team's latest lineup, top to "
        "support; the lineup is assumed to stay. Empty before game 1 and once the series ends."
    )


class PlanGoal(Out):
    """One early goal: how often the team took it first in its latest games."""

    first: FirstThing = Field(description="herald, grubs or dragon.")
    rate: Share = Field(
        description="count = games they took it first; total = their latest 10 games with the data."
    )


class PressurePoint(Out):
    """The player with the fewest open comfort picks, from the third game of the series on."""

    player: str = Field(description="Player name: the only one with the fewest open picks.")
    open: Share = Field(
        description="count = his open comfort picks; total = his comfort picks (unit picks)."
    )


class StressRow(Out):
    """What covers a player if his likeliest open pick is banned.

    `test` is instead: the same 3 open picks `comfort_left[].instead` names, held out in
    /api/accuracy `evaluation[]`.
    """

    player: str = Field(description="Player name.")
    role: Role = Field(description="The role of the seat.")
    top: str = Field(description="His likeliest open pick in the role.")
    cover: list[str] = Field(
        description="The 3 open champions he is likeliest to pick in the role without `top`, "
        "likeliest first."
    )


class PlanCard(Out):
    """One team's card for one coming game of the series: lists, goals, pressure and cover."""

    game_number: int = Field(description="The game of the series the card is for.")
    forecast: Forecast = Field(
        description="Its likeliest bans and first picks with the champions locked so far taken "
        "out: the same lists as /api/teams/{team}/forecast with `gone`."
    )
    goals: list[PlanGoal] = Field(
        description="Early goals in the order herald, grubs, dragon: history, never a forecast; "
        "empty when the team has no game with the data."
    )
    pressure: PressurePoint | None = Field(
        description="Null before the third game, with fewer than 3 players with a pool, or when "
        "two players share the fewest open picks."
    )
    stress: list[StressRow] = Field(description="One per seat, top to support.")


class PoolGame(Out):
    """One player's open comfort picks at the start of one game of the series."""

    game_number: int = Field(description="Game number in the series, 1 to 5.")
    team: str = Field(description="Team slug.")
    player: str = Field(description="Player name.")
    open: Share = Field(
        description="count = his comfort champions not locked by the games before this one; "
        "total = his comfort champions (unit picks)."
    )


class GameStart(Out):
    """How one game of the series started: side and First Selection are two separate fields."""

    game_number: int = Field(description="Game number in the series, 1 to 5.")
    blue: str = Field(description="Slug of the team on blue side.")
    first_pick: str = Field(description="Slug of the team that picks first.")
    first_selection_holder: str | None = Field(
        description="Slug of the team with First Selection: game 1 from the rulebook "
        "(`game1_holder`, null when not given), later games the previous game's loser."
    )


class SeriesStatus(Out):
    """Where the series stands."""

    best_of: int = Field(description="Series length: 1, 3 or 5.")
    game_number: int = Field(
        description="The current game, or the next one between games; the last game once over."
    )
    wins: dict[str, int] = Field(description="Team slug -> games won so far (the score).")
    over: bool = Field(description="True once a team has won best_of // 2 + 1 games.")


class Ledger(Out):
    """The Fearless ledger of a series: what is locked and what each team has left."""

    state: SeriesStatus = Field(description="Score, game number and series length.")
    pool_by_game: list[PoolGame] = Field(
        description="Per game played or in progress, per player of each team (teams in request "
        "order, top to support): how many comfort champions were still open at its start."
    )
    side_by_game: list[GameStart] = Field(
        description="Per game played or in progress: blue side, first pick and First Selection "
        "holder, game order."
    )
    locked: list[str] = Field(
        description="Champions picked in completed games: gone for both teams for the rest of "
        "the series (hard Fearless), sorted by name."
    )
    banned: list[str] = Field(
        description="Champions banned in the game in progress: gone for this game only, open "
        "again in the next; draft order."
    )
    next_game: NextGame = Field(description="The 10 likeliest open champions per seat, next game.")
    comfort_left: dict[str, list[ComfortLeft]] = Field(
        description="Team slug -> one entry per current player, top to support."
    )
    coverage: dict[str, Coverage] = Field(
        description="Team slug -> how far open comfort picks cover the games left."
    )
    new_on_stage: list[StageSummary] = Field(
        description="Per completed game, one entry per team, in game order."
    )
    answers_left: list[AnswersLeft] = Field(
        description="Per pick of the game in progress, in draft order; empty between games."
    )
    plan: dict[str, list[PlanCard]] = Field(
        description="Team slug -> one plan card per remaining game, from the next game to game "
        "`best_of`; locks of games not yet played are unknown, so the lists use what is locked "
        "now. Empty before game 1 and once the series ends."
    )
