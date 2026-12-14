from pydantic import Field

from lol_draft.core.evidence import HISTORY_NOTE, Claimed, Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.draft_habits import ChampionCount
from lol_draft.schemas.enums import StrengthReason, StrengthWord
from lol_draft.schemas.players import PoolChampion
from lol_draft.schemas.rating import WinEstimate
from lol_draft.schemas.scope import Scoped


class Strength(Out):
    """Two teams' season records in one word: no probability, no rating."""

    season: int | None = Field(
        description="The season the records count: the latest season of `team`'s games in the "
        "window; null when it has none."
    )
    word: StrengthWord = Field(
        description="clear_edge: the win shares differ by 15 points or more; close: less; "
        "none: no word, see reason."
    )
    reason: StrengthReason | None = Field(
        description="Why there is no word: too_few_games (either team under 10 games in the "
        "season) or no_shared_league; null when there is a word."
    )
    records: dict[str, Rate] = Field(
        description="Team slug -> its record in the season: x = games won; n = games played."
    )
    favourite: str | None = Field(
        description="Slug of the team with the better record; null with no word or equal shares."
    )


class BanAgainst(Claimed):
    """A champion one team banned against the other, beside its bans against everyone else."""

    champion: str = Field(description="Champion name.")
    rate: Rate = Field(
        description="x = meetings where the team banned it; n = the team's meetings with the "
        "other in the window."
    )
    league: Rate = Field(description="The same against every other opponent.")


class EmptyPool(Out):
    """A player with at most one comfort champion open, with the whole comfort pool named."""

    player: str = Field(description="Player name.")
    champions: list[str] = Field(
        description="Pool champions (decayed score of the player's games, half-life 20, at least "
        "1.5), sorted by name."
    )
    left: int = Field(description="How many of them are open: 0 or 1.")
    band: Rate | None = Field(
        description="League band for this count: x = picks new to the player; n = picks by "
        "players with this many pool champions left (2025-26); null when none."
    )

    pool: list[PoolChampion] = Field(
        description="Every comfort champion of the player, open or not, with the player's games "
        "on it in the window (x = games on it; n = the player's games in the window); most "
        "games first, ties by name. Empty when the window has no game of theirs."
    )


class GameSide(Out):
    """How `opponent` started one game number of a series, over every series in the window."""

    game_number: int = Field(description="Place in the series, 1-5.")
    side: Rate = Field(description="x = their games on red; n = their games with this number.")
    first_pick: Rate = Field(
        description="x = their games they picked first; n = their games with this number."
    )


class HeadToHead(Claimed):
    """What happened when `team` met `opponent` in the window: records, starts, champions."""

    games: Rate = Field(description="x = games `team` won; n = games against `opponent`.")
    series_won: Rate = Field(
        description="x = series `team` won (more games won than lost); n = series met; hidden "
        "with one series."
    )
    blue: Rate = Field(
        description="x = games `team` won on blue; n = their games against `opponent` on blue; "
        "hidden when its count or the remainder under `games` would be one game."
    )
    red: Rate = Field(description="The same on red.")
    first_pick: Rate = Field(description="x = games `team` picked first; n = games against them.")
    our_picks: list[ChampionCount] = Field(
        description="`team`'s 6 most frequent picks against `opponent`: x = games; n = meetings."
    )
    their_picks: list[ChampionCount] = Field(description="The same for `opponent`'s picks.")


class MatchupOut(Scoped):
    """Two teams before a series: records, the bans they aim at each other, thin pools."""

    strength: Strength = Field(description="Both season records and the word.")
    win: WinEstimate | None = Field(
        default=None,
        description="Win chance from rating and side; null when either team has under 10 rated "
        "games or the estimate is not calibrated (see /api/reference test win_estimate).",
    )
    our_bans: list[BanAgainst] = Field(
        description="`team`'s 5 most frequent bans against `opponent` in the window, most "
        f"first (ties by name); empty under 2 meetings. {HISTORY_NOTE}"
    )
    their_bans: list[BanAgainst] = Field(
        description="`opponent`'s 5 most frequent bans against `team` in the window, the same."
    )
    head_to_head: HeadToHead | None = Field(
        default=None,
        description="Past meetings of `team` and `opponent` in the window; null under 2 games.",
    )
    side_by_game: list[GameSide] = Field(
        description="`opponent`'s side and pick order per game number, 1-5, those with games."
    )
    empty_pools: list[EmptyPool] = Field(
        description="`opponent`'s current players with at most one pool champion (decayed score "
        "of their games), top to support: a ban or two empties their pool."
    )
