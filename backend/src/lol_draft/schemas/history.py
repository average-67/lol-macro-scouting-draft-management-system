from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Side, StepKind
from lol_draft.schemas.window import Windowed


class HistoryStep(Out):
    """One step of a game's draft, both teams in draft order."""

    seq: int = Field(description="Step of the draft order, 1-20.")
    kind: StepKind = Field(description="ban or pick.")
    team: Side = Field(description="The side that took the step.")
    champion: str | None = Field(description="What was taken; null for a ban left empty.")
    role: str | None = Field(description="The seat of a pick (top to support); null for a ban.")


class HistoryGame(Out):
    """One game of a series: how it went and what each team picked and banned."""

    number: int = Field(description="Place in the series, 1-5.")
    date: str = Field(description="Date of the game, YYYY-MM-DD.")
    patch: str | None = Field(description='Patch of the game, e.g. "16.14"; null when unknown.')
    side: Side = Field(description="The side the team played.")
    won: bool = Field(description="True when the team won the game.")
    first_pick: bool = Field(description="True when the team had first selection.")
    picks: list[str] = Field(
        description="The team's picks, top to support; unpicked seats left out."
    )
    players: list[str] = Field(
        description="Who played each pick, in the order of `picks`; empty text when unknown."
    )
    bans: list[str] = Field(description="The team's bans in draft order; empty bans left out.")
    their_picks: list[str] = Field(description="The opponent's picks, top to support.")
    their_bans: list[str] = Field(description="The opponent's bans in draft order.")
    steps: list[HistoryStep] = Field(
        description="The whole draft in order, both teams (the timeline grid)."
    )


class HistorySeries(Out):
    """One series of the team in the window, its games in play order."""

    key: str = Field(
        description="The series, `date-team-team`: the date of its first game and both team "
        "slugs in alphabetical order, `-2` and so on when the same pair met again that day. The "
        "`series` of /replay."
    )
    date: str = Field(description="Date of the series' first game in the window, YYYY-MM-DD.")
    event: str = Field(description="The event the series belongs to.")
    opponent: str = Field(description="The opponent's team slug.")
    score: Share = Field(
        description="count = games the team won; total = its games of this series in the window "
        "(whatever a cut from `games`)."
    )
    won: bool = Field(description="True when the team won more games than it lost.")
    replay: bool = Field(
        description="True when /replay has this series: the draft lists were scored on it."
    )
    games: list[HistoryGame] = Field(
        description="The games in play order; with a cut (`champion`, `patch`, `player`, `side`, "
        "`result`) only those that match."
    )


class HistoryOut(Windowed):
    """A team's series and games in the window, newest series first."""

    record: Share = Field(
        description="count = listed games the team won; total = listed games. After `opponent`, "
        "`champion`, `patch`, `player`, `side` and `result` it counts the games they leave."
    )
    series_record: Share = Field(
        description="count = listed series the team won; total = listed series (those with a game "
        "left)."
    )
    matches: list[HistorySeries] = Field(
        description="Newest series first (ties by key); empty when the cuts leave none."
    )
