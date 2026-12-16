from pydantic import Field

from lol_draft.core.evidence import Claimed, Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import FirstThing, SideVerdict, Trend
from lol_draft.schemas.jungle import Jungle
from lol_draft.schemas.scope import Scoped


class MacroLine(Out):
    """One team average beside the league's, pulled toward the league by its sample size."""

    team: float = Field(
        description="The team's mean over its games in scope; the league mean with under 2 games."
    )
    league: float = Field(description="Mean over the comparison set; 0 for gold at 15 (zero-sum).")
    league_games: int = Field(description="Comparison-set teamgames with a value.")
    shrunk: float = Field(
        description="team pulled toward league with a fixed number of pseudo-games: the value "
        "to read when games are few."
    )
    games: Rate = Field(
        description="x = games with a value; n = the team's games in scope (10:00 or longer)."
    )
    trend: Trend | None = Field(
        default=None,
        description="Gold at 15 only: ahead or behind with 10+ games and over 500 gold shrunk, "
        "else even. Null on every other line.",
    )


# Blue takes first herald/grubs in ~64% of games, red first dragon in ~63% (17-D3 S1).
class SidesBaseline(Out):
    """The league's rate for one first take, weighted by the team's own blue and red games."""

    share: float = Field(description="League rate weighted by the team's side mix, 0..1.")
    blue: Rate = Field(
        description="x = league teamgames on blue that took it first; n = league teamgames "
        "on blue where someone did."
    )
    red: Rate = Field(description="The same on red.")
    their_blue: int = Field(description="The team's counted games on blue.")
    their_red: int = Field(description="The team's counted games on red.")


class TestedLine(MacroLine, Claimed):
    """A line whose claim a held-out repeat test recomputes: `test` names it in /api/reference."""


class ControlWards(MacroLine, Claimed):
    """Control Wards bought per minute, read off the purchase events; where they were placed is
    inferred.

    The line (`team`, `league`, `shrunk`) is purchases per minute. `test` is macro_control_wards.
    """

    placed: Rate = Field(
        description="x = control wards placed past the halfway line; n = control wards placed, "
        "in the team's games in scope (unit wards). The data has no ward events: a ward counts "
        "when a Control Ward leaves a player's inventory, where it was. History."
    )


class FirstTake(Claimed):
    """Who took the game's first turret, and when."""

    took: Rate = Field(
        description="x = games they took the game's first turret; n = games where someone did."
    )
    clock: float | None = Field(
        description="Median game clock (seconds) when they took it; null under 2 takes."
    )
    league_clock: float | None = Field(
        description="The same for every other team in the comparison set; null under 2."
    )
    league: SidesBaseline | None = Field(
        description="The league's rate weighted by the team's side mix; null with no games."
    )


class FirstSide(Claimed):
    """How often the team took one first, against the league's rate for the team's side mix."""

    first: FirstThing = Field(description="herald, dragon or grubs.")
    took: Rate = Field(description="x = games they took it first; n = their games in scope.")
    league: SidesBaseline | None = Field(
        description="The league's rate weighted by their blue and red games; null with no games."
    )


class Turret(Claimed):
    """One lane turret: how often and when they took it, and lost their own."""

    turret: str = Field(description='Lane and tier, top1..bot3; "top1" is the outer top turret.')
    took: Rate = Field(description="x = games they destroyed it; n = their games.")
    clock: float | None = Field(description="Median clock (seconds) when they did; null under 2.")
    league: Rate = Field(
        description="x = league teamgames that destroyed it; n = league teamgames."
    )
    league_clock: float | None = Field(description="Median clock over those; null under 2.")
    lost: Rate = Field(description="x = games they lost their own; n = their games.")
    lost_clock: float | None = Field(description="Median clock when they lost it; null under 2.")


class FirstFact(Claimed):
    """A league fact: how often the game's winner had one first."""

    first: FirstThing = Field(description="The first: tower, herald, dragon, blood or grubs.")
    rate: Rate = Field(description="x = games the winner had it; n = games someone had it.")


class BlueWins(Out):
    """Blue-side wins in the team's latest league and season, judged on series count."""

    rate: Rate = Field(description="x = blue wins; n = games, that league and season.")
    series_count: int = Field(
        description="Series behind rate: games in a series are not independent."
    )
    verdict: SideVerdict = Field(
        description="blue or red when the series-count Wilson range excludes 0.5, else "
        "within_chance."
    )
    pooled: Rate = Field(description="x = blue wins; n = games, every league in scope.")


class LateStyle(Claimed):
    """How the team plays the late game: grouped or split, read from where its players stand.

    From 20:00 on a position is read every 15 s: the players outside their base (more than
    3,500 units from their start; at least four) are grouped when they form one chain with no
    gap over 4,500 units, else split. Descriptive (`evidence` history): a style, not a forecast.
    """

    grouped: Rate = Field(
        description="x = snapshots with the players outside base grouped; n = snapshots with "
        "four or more players outside base (unit snapshots)."
    )
    league: Rate = Field(description="The same over every other team's games in the window.")
    games: int = Field(description="The team's games the snapshots come from.")


class ObjectivesOut(Scoped):
    """Turrets, the first turret, dragons, vision and the league's firsts."""

    turrets: list[Turret] = Field(description="The nine lane turrets, top1 to bot3.")
    first_turret: FirstTake = Field(description="The game's first turret.")
    first_takes: list[FirstSide] = Field(
        description="Herald, dragon and grubs: their first-take rate beside the league's for "
        "their side mix."
    )
    dragon_share: TestedLine = Field(description="Share of the game's dragons they took, 0..1.")
    control_wards: ControlWards = Field(
        description="Control Wards bought per minute (the line), and the share placed past the "
        "halfway line between the bases (`placed`)."
    )
    vision: TestedLine = Field(description="Vision score per minute.")
    wards_cleared: TestedLine = Field(
        description="Wards cleared per minute, against the team's latest event."
    )
    competition: str = Field(
        description="The team's latest home league (competition) in scope, for the facts."
    )
    season: int = Field(description="The season of that league, for the facts.")
    firsts: list[FirstFact] = Field(
        description="That league and season: how often the winner had each first."
    )
    blue_wins: BlueWins = Field(description="Blue-side wins in that league and season.")
    late_game: LateStyle | None = Field(
        default=None,
        description="Grouped or split late game; null when no game has a late-game snapshot.",
    )
    jungle: Jungle | None = Field(
        default=None,
        description="Where the jungler starts, against the league (the whole window: null with "
        "side, and with no game of a known start).",
    )
