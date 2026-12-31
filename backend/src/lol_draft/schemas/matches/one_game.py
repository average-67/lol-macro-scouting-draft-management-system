from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import DragonKind, Lane, Role, Side, StepWho, TakeKind


class Seat(Out):
    """One player of the game with the final score."""

    who: StepWho = Field(description="team or opponent.")
    role: Role | None = Field(description="The role; null when none could be voted.")
    name: str = Field(description="Player name as the data gives it.")
    champion: str = Field(description="The champion played.")
    kills: int = Field(description="Kills.")
    deaths: int = Field(description="Deaths.")
    assists: int = Field(description="Assists.")
    cs: int | None = Field(description="Creeps, lane and jungle; null without the number.")
    gold: int | None = Field(description="Gold earned; null without the number.")
    damage: int | None = Field(
        description="All damage dealt, minions and turrets included; null without in-game detail."
    )
    vision: int | None = Field(description="Vision score; null without in-game detail.")


class LeadPoint(Out):
    """The gold lead at one minute."""

    minute: int = Field(description="Minute of the game.")
    gold_lead: int = Field(description="The team's gold minus the opponent's.")


class Take(Out):
    """One objective of the game."""

    t: int = Field(description="Game clock in seconds.")
    who: StepWho = Field(description="Who took it: team or opponent.")
    kind: TakeKind = Field(description="What was taken; the three grubs are one row each.")
    lane: Lane | None = Field(description="The lane of a turret or inhibitor; else null.")
    dragon: DragonKind | None = Field(description="The kind of a dragon; else null.")


class Spot(Out):
    """A place on the map image, rounded to a cell of `grid` by `grid`."""

    u: float = Field(description="Cell centre across the image, 0 at the left edge.")
    v: float = Field(description="Cell centre down the image, 0 at the top edge.")


class Kill(Spot):
    """One kill of the game."""

    t: int = Field(description="Game clock in seconds.")
    who: StepWho = Field(description="Whose kill it is: team or opponent.")
    killer: str | None = Field(description="Who got it; null for a turret, minions or monsters.")
    victim: str = Field(description="Who died.")


class Step(Spot):
    """Where a player stood."""

    t: int = Field(description="Game clock in seconds.")


class Path(Out):
    """Where one player went, a place every 15 s; none while dead."""

    who: StepWho = Field(description="team or opponent.")
    name: str = Field(description="Player name, as in `seats`.")
    steps: list[Step] = Field(description="The places in time order.")


class OneGameOut(Out):
    """One game of a series: the score, the gold, the objectives and the map."""

    key: str = Field(description="The series, the `date-team-team` key of /history.")
    game_number: int = Field(description="Place in the series, 1-5.")
    opponent: str = Field(description="The opponent's team slug.")
    side: Side = Field(description="The team's side.")
    won: bool = Field(description="Whether the team won.")
    length_s: int = Field(description="Length of the game in seconds.")
    detail: bool = Field(
        description="Whether the game has in-game detail; false: `seats` only, the lists below "
        "are empty."
    )
    kills: Share = Field(description="count = the team's kills; total = kills of both teams.")
    seats: list[Seat] = Field(description="Ten players: the team top to support, the opponent.")
    gold: list[LeadPoint] = Field(description="The gold lead by minute.")
    takes: list[Take] = Field(description="The objectives in time order.")
    fights: list[Kill] = Field(description="The kills in time order.")
    paths: list[Path] = Field(description="Where the ten players went.")
    grid: int = Field(description="Cells per side of the map image the places are rounded to.")
