from pydantic import Field

from lol_draft.core.evidence import Rate
from lol_draft.schemas.base import Out, Scoped
from lol_draft.schemas.enums import DraftKind, Held, Role, Side


class TeamRecord(Out):
    """The team's win record in scope, by side."""

    games: Rate = Field(description="x = wins; n = games.")
    blue: Rate = Field(description="x = wins on blue; n = games on blue.")
    red: Rate = Field(description="x = wins on red; n = games on red.")
    league_blue: Rate = Field(
        description="x = blue-side wins; n = all games in scope, every team and league."
    )


class ChampionStat(Out):
    """One champion the team picked, banned or faced, with its counts."""

    champion: str = Field(description="Champion name.")
    picked: Rate = Field(description="x = games they picked it; n = their games.")
    league_picked: Rate = Field(
        description="x = team-games in scope that picked it; n = team-games in scope, every team."
    )
    lift: float = Field(
        description="picked x/n minus league_picked x/n, 4 decimals: how much more often they "
        "pick it than the league."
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
    banned: Rate = Field(description="x = games they banned it; n = their games.")
    banned_against: Rate = Field(description="x = games their opponent banned it; n = their games.")
    picked_against: Rate = Field(description="x = games their opponent picked it; n = their games.")
    played_by: dict[str, int] = Field(
        description="Player name -> games on it, most first (ties by name)."
    )
    roles: dict[Role, int] = Field(
        description="Role it was played in -> games, most first; 2+ roles = a flex pick."
    )


class ChampionRate(Out):
    """A champion the team picks far more often than the league does."""

    champion: str = Field(description="Champion name.")
    picked: Rate = Field(description="x = games they picked it; n = their games.")
    league_picked: Rate = Field(
        description="x = team-games in scope that picked it; n = team-games in scope, every team."
    )
    lift: float = Field(description="picked x/n minus league_picked x/n, 4 decimals; 0.15 or more.")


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


class Slot(Out):
    """The champions the team had in one draft slot or phase, top 6."""

    kind: DraftKind = Field(description="ban or pick.")
    number: int = Field(
        description="In slots: the team's n-th ban or pick, 1-5. In phases: the draft phase, 1-2."
    )
    champions: list[ChampionCount] = Field(
        description="x = games it was there; n = their games; top 6, most first."
    )


class RoleOrder(Out):
    """When the team picks one role among its five picks, beside the league."""

    role: Role = Field(description="The role.")
    team: list[Rate] = Field(
        description="Index k-1 for their k-th pick, k = 1..5: x = games the role was their "
        "k-th pick; n = their games with the role picked."
    )
    league: list[Rate] = Field(description="The same over every team-game in scope.")


class Blind(Out):
    """How often the team picks one role before the opposing laner, beside every other team."""

    role: Role = Field(description="The role.")
    rate: Rate = Field(
        description="x = games they picked the role first; n = games both teams picked it."
    )
    league: Rate = Field(description="The same over every other team in scope.")
    lift: float | None = Field(
        description="rate x/n minus league x/n, 4 decimals; null under the privacy floor."
    )


class Combo(Out):
    """One way a game can start: side and pick order, team against league."""

    side: Side = Field(description="The team's side.")
    first_pick: bool = Field(description="True when the team picked first.")
    rate: Rate = Field(description="x = their games that started this way; n = their games.")
    league: Rate = Field(description="The same over every team-game in the same set.")
    won: Rate = Field(
        description="x = their games that started this way and that they won; n = their games "
        "that started this way. A record, never a verdict: no test shows it repeats."
    )
    league_won: Rate = Field(
        description="The same as won over every team-game in the same set that started this way."
    )


class SideChoice(Out):
    """Side and pick order chosen in games after winning or losing the previous game."""

    red: Rate = Field(description="x = such games they played on red; n = such games.")
    first_pick: Rate = Field(description="x = such games they picked first; n = such games.")
    league_red: Rate = Field(description="The same as red over every team in scope.")
    league_first_pick: Rate = Field(description="The same as first_pick over every team in scope.")
    combos: list[Combo] = Field(description="Side and pick order together, the four starts.")


class TargetBan(Out):
    """A champion the team banned against the chosen opponent."""

    champion: str = Field(description="Champion name.")
    rate: Rate = Field(description="x = games they banned it against them; n = games against them.")
    others: Rate = Field(description="The same against every other opponent.")


class DraftHabitsOut(Scoped):
    """How a team drafts: champions, opening, pick order, blind picks and side choice."""

    games: int = Field(description="The team's games in scope.")
    record: TeamRecord = Field(description="Win record in scope.")
    champions: list[ChampionStat] = Field(
        description="Every champion they picked, banned or faced as an opponent pick, most "
        "games first (ties by name)."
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
    slots: list[Slot] = Field(description="ban 1-5, then pick 1-5: the team's n-th ban or pick.")
    phases: list[Slot] = Field(description="ban 1-2, then pick 1-2: the draft phase.")
    pick_order: list[RoleOrder] = Field(description="One per role with games, top to support.")
    blind: list[Blind] = Field(description="One per role with games, top to support.")
    blind_champions: list[ChampionCount] = Field(
        description="Picked before the opposing laner was known: x = games; n = their games; top 6."
    )
    starts: list[Combo] = Field(description="The four side and pick order starts.")
    after_loss: SideChoice | None = Field(
        description="Games after losing the previous game of the series; null when none."
    )
    after_win: SideChoice | None = Field(
        description="Games after winning the previous game of the series; null when none."
    )
    target_bans: list[TargetBan] = Field(
        description="Only with opponent: their 5 most frequent bans against that opponent in "
        "the window. History, never a forecast. Empty otherwise."
    )
    ban_phase1: list[ChampionCount] = Field(
        description="League fact per champion with 15+ bans in scope: x = its bans in phase 1 "
        "(the six before the first pick); n = all its bans, every team. By name."
    )
