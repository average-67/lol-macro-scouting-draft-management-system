from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import AccuracyKind, BanImpactCode, RepeatKind, Side
from lol_draft.schemas.fearless import Fearless
from lol_draft.schemas.window import Windowed


class Record(Out):
    """The team's win record in scope, by side."""

    games: Share = Field(description="count = wins; total = games.")
    blue: Share = Field(description="count = wins on blue; total = games on blue.")
    red: Share = Field(description="count = wins on red; total = games on red.")
    league_blue: Share = Field(
        description="count = blue-side wins; total = the games in scope of every league the team "
        "did not play."
    )


class BanImpact(Out):
    """How the team's results differ when its player's champion is banned against it or open."""

    kind: AccuracyKind = Field(
        default=AccuracyKind.ban_impact,
        description="The call: its row of this `kind` in /api/accuracy says whether it held up.",
    )

    banned: Share = Field(
        description="count = games they won; total = their games where the champion was in their "
        "lineup's decayed pool and the opponent banned it."
    )
    open: Share = Field(
        description="count = games they won; total = their games where it was in the pool and "
        "banned "
        "by neither team and not locked by an earlier game of the series."
    )
    code: BanImpactCode = Field(
        default=BanImpactCode.no_clear_drop,
        description="The league line, from test ban_impact: small_drop when banning a pool "
        "champion lowered results a little across the league, no_clear_drop when it did not. "
        "The champion's own counts are a record, never a forecast.",
    )


class ChampionStat(Out):
    """One champion the team picked, banned or faced, with its counts."""

    champion: str = Field(description="Champion name.")
    picked: Share = Field(description="count = games they picked it; total = their games.")
    league: Share = Field(
        description="count = teamgames in scope that picked it; total = teamgames in scope, both "
        "over the games of every league the team did not play."
    )
    won: Share = Field(description="count = games they won with it; total = games they picked it.")
    ban_impact: BanImpact | None = Field(
        default=None,
        description="Their results when the champion was in their lineup's pool and banned "
        "against them, beside when it was open; null when it was never in their pool in scope.",
    )
    banned: Share = Field(description="count = games they banned it; total = their games.")
    banned_against: Share = Field(
        description="count = games their opponent banned it; total = their games."
    )


class ChampionCount(Out):
    """A champion with its count."""

    champion: str = Field(description="Champion name.")
    rate: Share = Field(
        description="count = games (or bans) it is counted in; total = the base named."
    )


class Combo(Out):
    """One way a game can start: side and pick order, team against league."""

    side: Side = Field(description="The team's side.")
    first_pick: bool = Field(description="True when the team picked first.")
    rate: Share = Field(
        description="count = their games that started this way; total = their games."
    )
    league: Share = Field(
        description="The same over the games in scope of every league the team did not play, "
        "both sides."
    )
    won: Share = Field(
        description="count = their games that started this way and that they won; total = their "
        "games "
        "that started this way. A record: no test shows it repeats."
    )
    league_won: Share = Field(
        description="The same as won over the games the team did not play that started this way."
    )


class SideChoice(Out):
    """Side and pick order chosen in games after winning or losing the previous game.

    The `red` share after a win is the `after_win_red` flag.
    """

    red: Share = Field(description="count = such games they played on red; total = such games.")
    first_pick: Share = Field(
        description="count = such games they picked first; total = such games."
    )
    league_red: Share = Field(
        description="The same as red over such games in scope the team did not play."
    )
    league_first_pick: Share = Field(
        description="The same as first_pick over such games in scope the team did not play."
    )
    combos: list[Combo] = Field(description="Side and pick order together, the four starts.")


class Repeat(Out):
    """A champion the team took again and again: what they did, a record."""

    kind: RepeatKind = Field(description="pick, ban or first_pick (their first pick of a game).")
    champion: str = Field(description="Champion name.")
    rate: Share = Field(description="count = their games they did it; total = their games.")
    league: Share = Field(
        description="The same over the games in scope of every league the team did not play, "
        "both sides."
    )


class GameNumberRow(Out):
    """The team's drafts in one game number of the series."""

    game_number: int = Field(description="Game number in the series, 1 to 5.")
    games: int = Field(description="Their games with this number in scope.")
    top_picks: list[ChampionCount] = Field(
        description="Most picked: count = games; total = their games of this number; top 6."
    )
    top_bans: list[ChampionCount] = Field(
        description="Most banned: count = games; total = their games of this number; top 6."
    )
    new_picks: Share = Field(
        description="count = picks no player of the lineup had played earlier in the window; "
        "total = their picks of this number."
    )


class HabitsOut(Windowed):
    """How a team drafts: champions, opening and side choice.

    The league here is every league in the window, not only the team's own.
    """

    record: Record = Field(description="Win record in scope.")
    champions: list[ChampionStat] = Field(
        description="Every champion they picked, banned or had banned against them, most games "
        "first (ties by name)."
    )
    first_bans: list[ChampionCount] = Field(
        description="Banned in the first ban phase: count = games; total = their games; top 6."
    )
    first_picks: list[ChampionCount] = Field(
        description="Their first pick of the game: count = games; total = their games; top 6."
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
    repeats: list[Repeat] = Field(
        description="Picks, bans and first picks they took in at least 2 games, most games first; "
        "empty under 8 games in scope."
    )
    by_game_number: list[GameNumberRow] | None = Field(
        default=None,
        description="Games 1 to 5 of the series (the whole window only: null with game_number "
        "or side).",
    )
