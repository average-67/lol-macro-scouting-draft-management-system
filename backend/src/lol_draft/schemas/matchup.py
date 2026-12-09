from pydantic import Field

from lol_draft.core.evidence import Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.draft_habits import ChampionCount, TargetBan
from lol_draft.schemas.enums import StrengthReason, StrengthWord
from lol_draft.schemas.players import PoolChampion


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


class MatchupPreview(Out):
    """Before game 1: the two teams' bans against each other and the other team's first picks."""

    our_bans: list[TargetBan] = Field(
        description="`team`'s 5 most frequent bans against `opponent` in the window: x = games "
        "banned against them; n = games against them. Empty under 2 meetings. History, never a "
        "forecast."
    )
    their_bans_on_us: list[TargetBan] = Field(
        description="The same for `opponent`'s bans against `team`."
    )
    their_first_picks: list[ChampionCount] = Field(
        description="`opponent`'s first pick of the game: x = games; n = their games; top 6."
    )


class EmptyPool(Out):
    """A player with at most one comfort champion open, with the whole comfort pool named."""

    player: str = Field(description="Player name.")
    champions: list[str] = Field(
        description="Comfort champions (3+ games by the player in the team's latest league and "
        "season), sorted by name."
    )
    left: int = Field(description="How many of them are open: 0 or 1.")
    band: Rate | None = Field(
        description="League band for this count: x = picks new on stage in games 3-5; n = "
        "picks by players with this many comfort picks left (2025-26); null when none."
    )

    pool: list[PoolChampion] = Field(
        description="Every comfort champion of the player, open or not, with the player's games "
        "on it in the window (x = games on it; n = the player's games in the window); most "
        "games first, ties by name. Empty when the window has no game of theirs."
    )


class BanPair(Out):
    """One ban rank: the champion each team banned that often against the other."""

    ours: str = Field(description="Champion `team` banned at this rank against `opponent`.")
    ours_rate: Rate = Field(
        description="x = meetings where `team` banned `ours`; n = their meetings in the window "
        "(unit: meetings)."
    )
    theirs: str = Field(description="Champion `opponent` banned at this rank against `team`.")
    theirs_rate: Rate = Field(
        description="x = meetings where `opponent` banned `theirs`; n = the same meetings "
        "(unit: meetings)."
    )


class GameSide(Out):
    """How `opponent` started one game number of a series, over every series in the window."""

    game_number: int = Field(description="Place in the series, 1-5.")
    side: Rate = Field(description="x = their games on red; n = their games with this number.")
    first_pick: Rate = Field(
        description="x = their games they picked first; n = their games with this number."
    )


class MatchupOut(Out):
    """Two teams before a series: records, the bans they aim at each other, thin pools."""

    strength: Strength = Field(description="Both season records and the word.")
    preview: MatchupPreview = Field(description="Head-to-head bans and the first picks to expect.")
    mirror_bans: list[BanPair] = Field(
        description="Ranks 1-3 of each side's most banned champions in their meetings, as pairs, "
        "each with its own ban rate; most banned first, ties by name; empty under the floor."
    )
    side_by_game: list[GameSide] = Field(
        description="`opponent`'s side and pick order per game number, 1-5, those with games."
    )
    bans_aimed: list[ChampionCount] = Field(
        description="The 5 champions every opponent banned most against `team` in the window: "
        "x = games banned against them; n = their games."
    )
    empty_pools: list[EmptyPool] = Field(
        description="`opponent`'s current players with at most one comfort champion (3+ games "
        "in the latest league season), top to support: a ban or two empties their pool."
    )
