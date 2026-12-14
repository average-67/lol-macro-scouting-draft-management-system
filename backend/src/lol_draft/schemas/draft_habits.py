from pydantic import Field

from lol_draft.core.evidence import Claimed, Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Held, Role, Side
from lol_draft.schemas.fearless import Fearless
from lol_draft.schemas.scope import Scoped


class Record(Out):
    """The team's win record in scope, by side."""

    games: Rate = Field(description="x = wins; n = games.")
    blue: Rate = Field(description="x = wins on blue; n = games on blue.")
    red: Rate = Field(description="x = wins on red; n = games on red.")
    league_blue: Rate = Field(
        description="x = blue-side wins; n = every other team's blue-side games in scope."
    )


class BanImpact(Claimed):
    """How the team's results differ when its player's champion is banned against it or open."""

    banned: Rate = Field(
        description="x = games they won; n = their games where the champion was in their "
        "lineup's decayed pool and the opponent banned it."
    )
    open: Rate = Field(
        description="x = games they won; n = their games where it was in the pool and banned "
        "by neither team and not locked by an earlier game of the series."
    )


class ChampionStat(Out):
    """One champion the team picked, banned or faced, with its counts."""

    champion: str = Field(description="Champion name.")
    picked: Rate = Field(description="x = games they picked it; n = their games.")
    league: Rate = Field(
        description="x = teamgames in scope that picked it; n = teamgames in scope, other teams."
    )
    lift: float = Field(
        description="picked x/n minus league x/n, 4 decimals: how much more often they "
        "pick it than the other teams."
    )
    shrunk: float = Field(
        description="The picked share pulled toward the league's share with 80 pseudo-games, 0..1: "
        "the figure the list is ordered by, so a share over few games does not lead. An "
        "estimate (test champion_shrink in /api/reference); `picked` stays the count."
    )
    previous: Rate | None = Field(
        default=None,
        description="The same count in the team's previous window (the season before for a "
        "season, the earlier event for an event, any league); null with no previous window or "
        "fewer than 8 of their games in it.",
    )
    held: Held | None = Field(
        default=None,
        description="Against previous: new = 0 there and the 95% Wilson low now above its high; "
        "faded = share fell by 0.15 or more and the 95% ranges do not overlap; held = otherwise; "
        "null when previous is null or either window has under 8 games.",
    )
    won: Rate = Field(description="x = games they won with it; n = games they picked it.")
    ban_impact: BanImpact | None = Field(
        default=None,
        description="Their results when the champion was in their lineup's pool and banned "
        "against them, beside when it was open (test ban_impact, a league line in "
        "/api/reference); null when it was never in their pool in scope.",
    )
    banned: Rate = Field(description="x = games they banned it; n = their games.")
    banned_against: Rate = Field(description="x = games their opponent banned it; n = their games.")
    picked_against: Rate = Field(description="x = games their opponent picked it; n = their games.")
    played_by: dict[str, int] = Field(
        description="Player name -> games on it, most first (ties by name)."
    )
    roles: dict[Role, int] = Field(
        description="Role it was played in -> games, most first; 2+ roles = a flex pick."
    )


class ChampionRate(Claimed):
    """A champion the team picks far more often than the league does."""

    champion: str = Field(description="Champion name.")
    picked: Rate = Field(description="x = games they picked it; n = their games.")
    league: Rate = Field(
        description="x = teamgames in scope that picked it; n = teamgames in scope, other teams."
    )
    lift: float = Field(description="picked x/n minus league x/n, 4 decimals; 0.15 or more.")


class ChampionCount(Out):
    """A champion with its count."""

    champion: str = Field(description="Champion name.")
    rate: Rate = Field(description="x = games (or bans) it is counted in; n = the base named.")
    previous: Rate | None = Field(
        default=None,
        description="The same count in the team's previous window (the season before for a "
        "season, the earlier event for an event, any league); null with no previous window or "
        "fewer than 8 of their games in it.",
    )
    held: Held | None = Field(
        default=None,
        description="Against previous: new = 0 there and the 95% Wilson low now above its high; "
        "faded = share fell by 0.15 or more and the 95% ranges do not overlap; held = otherwise; "
        "null when previous is null or either window has under 8 games.",
    )


class Combo(Claimed):
    """One way a game can start: side and pick order, team against league."""

    side: Side = Field(description="The team's side.")
    first_pick: bool = Field(description="True when the team picked first.")
    rate: Rate = Field(description="x = their games that started this way; n = their games.")
    league: Rate = Field(description="The same over every other team-game in the same set.")
    won: Rate = Field(
        description="x = their games that started this way and that they won; n = their games "
        "that started this way. A record: no test shows it repeats."
    )
    league_won: Rate = Field(
        description="The same as won over every other team-game that started this way."
    )


class SideChoice(Claimed):
    """Side and pick order chosen in games after winning or losing the previous game.

    `evidence` is for `red` alone: repeats after a win (test after_win_red), history after a loss.
    `first_pick` and the combos stay history.
    """

    red: Rate = Field(description="x = such games they played on red; n = such games.")
    first_pick: Rate = Field(description="x = such games they picked first; n = such games.")
    league_red: Rate = Field(description="The same as red over every other team in scope.")
    league_first_pick: Rate = Field(
        description="The same as first_pick over every other team in scope."
    )
    combos: list[Combo] = Field(description="Side and pick order together, the four starts.")


class HabitsOut(Scoped):
    """How a team drafts: champions, opening and side choice."""

    games: int = Field(description="The team's games in scope.")
    record: Record = Field(description="Win record in scope.")
    champions: list[ChampionStat] = Field(
        description="Every champion they picked, banned or faced as an opponent pick, furthest "
        "from the league first: the size of `shrunk` minus the league's share, either way (ties: "
        "most games, then name)."
    )
    specials: list[ChampionRate] = Field(
        description="Their picks with lift 0.15 or more over the league, 8+ of their games in "
        "scope and a 99.9% Wilson low above the league share, biggest lift first (ties by "
        "name)."
    )
    first_bans: list[ChampionCount] = Field(
        description="Banned in the first ban phase: x = games; n = their games; top 6."
    )
    first_picks: list[ChampionCount] = Field(
        description="Their first pick of the game: x = games; n = their games; top 6."
    )
    starts: list[Combo] = Field(description="The four side and pick order starts.")
    after_loss: SideChoice | None = Field(
        description="Games after losing the previous game of the series; null when none."
    )
    after_win: SideChoice | None = Field(
        description="Games after winning the previous game of the series; null when none."
    )
    fearless: Fearless | None = Field(
        default=None,
        description="How the team's main champions hold up through a Fearless series, by game "
        "of the series (the whole window only: null with game_number or side).",
    )
