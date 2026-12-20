from pydantic import Field

from lol_draft.core.evidence import HISTORY_NOTE, Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.common import Suggestion
from lol_draft.schemas.draft_habits import ChampionCount
from lol_draft.schemas.enums import AccuracyKind, StrengthReason, StrengthWord
from lol_draft.schemas.players import PoolChampion
from lol_draft.schemas.rating import WinEstimate
from lol_draft.schemas.window import Windowed


class SeasonStrength(Out):
    """Two teams' season records in one word: no probability, no rating."""

    season: int | None = Field(
        description="The season the records count: the latest season of `team`'s games in the "
        "window; null when it has none."
    )
    word: StrengthWord = Field(
        description="edge: the win shares differ by 15 points or more; close: less; "
        "none: no word, see reason."
    )
    reason: StrengthReason | None = Field(
        description="Why there is no word: too_few_games (either team under 10 games in the "
        "season) or no_shared_league; null when there is a word."
    )
    records: dict[str, Share] = Field(
        description="Team slug -> its record in the season: count = games won; total = games "
        "played."
    )
    favourite: str | None = Field(
        description="Slug of the team with the better record; null with no word or equal shares."
    )


class EmptyPool(Out):
    """A player with at most one comfort champion open, with the whole comfort pool named."""

    player: str = Field(description="Player name.")
    champions: list[str] = Field(
        description="Pool champions (decayed score of the player's games, half-life 20, at least "
        "1.5), sorted by name."
    )
    left: int = Field(description="How many of them are open: 0 or 1.")

    pool: list[PoolChampion] = Field(
        description="Every comfort champion of the player, open or not, with the player's games "
        "on it in the window (count = games on it; total = the player's games in the window); most "
        "games first, ties by name. Empty when the window has no game of theirs."
    )


class PlayerBans(Out):
    """How often `team`'s bans against `opponent` hit one player's comfort pool."""

    player: str = Field(description="`opponent`'s current player, as the data names him.")
    count: int = Field(
        description="Meetings where `team` banned a champion of his comfort pool (decayed score "
        "of his games, half-life 20, at least 1.5)."
    )
    total: int = Field(description="Meetings of `team` and `opponent` in the window.")


class GameSide(Out):
    """How `opponent` started one game number of a series, over every series in the window."""

    game_number: int = Field(description="Place in the series, 1-5.")
    side: Share = Field(
        description="count = their games on red; total = their games with this number."
    )
    first_pick: Share = Field(
        description="count = their games they picked first; total = their games with this number."
    )


class HeadToHead(Out):
    """What happened when `team` met `opponent` in the window: records, starts, champions."""

    kind: AccuracyKind = Field(
        default=AccuracyKind.head_to_head,
        description="The call: its row of this `kind` in /api/accuracy says whether it held up.",
    )

    games: Share = Field(description="count = games `team` won; total = games against `opponent`.")
    series_won: Share = Field(
        description="count = series `team` won (more games won than lost); total = series met."
    )
    blue: Share = Field(
        description="count = games `team` won on blue; total = their games against `opponent` on "
        "blue; "
        "0 of 0 when `team` never played `opponent` on blue."
    )
    red: Share = Field(description="The same on red.")
    first_pick: Share = Field(
        description="count = games `team` picked first; total = games against them."
    )
    our_picks: list[ChampionCount] = Field(
        description="`team`'s 6 most frequent picks against `opponent`: count = games; total = "
        "meetings."
    )
    their_picks: list[ChampionCount] = Field(description="The same for `opponent`'s picks.")


class MatchupOut(Windowed):
    """Two teams before a series: records, the bans they aim at each other, small champion pools."""

    strength: SeasonStrength = Field(description="Both season records and the word.")
    win: WinEstimate | None = Field(
        default=None,
        description="Win chance from rating and side; null when either team has under 10 rated "
        "games or the estimate is not calibrated (see /api/accuracy test win_estimate).",
    )
    our_bans: list[Suggestion] = Field(
        description="`team`'s 5 most frequent bans against `opponent` in the window, most "
        f"first (ties by name); empty under 2 meetings. `rate`: meetings where `team` banned it; "
        f"`league`: the same over `team`'s other opponents. {HISTORY_NOTE}"
    )
    their_bans: list[Suggestion] = Field(
        description="`opponent`'s 5 most frequent bans against `team` in the window, the same."
    )
    head_to_head: HeadToHead | None = Field(
        default=None,
        description="Past meetings of `team` and `opponent` in the window; null under 2 games.",
    )
    bans_on_player: list[PlayerBans] = Field(
        description="Per `opponent` player, top to support: in how many meetings `team` banned a "
        "champion of his comfort pool. A record: the held-out test (ban targeting by player) "
        "failed, so it is no forecast; empty under 2 meetings."
    )
    side_by_game: list[GameSide] = Field(
        description="`opponent`'s side and pick order per game number, 1-5, those with games."
    )
    empty_pools: list[EmptyPool] = Field(
        description="`opponent`'s current players with at most one pool champion (decayed score "
        "of their games), top to support: a ban or two empties their pool."
    )
