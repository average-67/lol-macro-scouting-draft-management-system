from pydantic import Field

from lol_draft.core.evidence import Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.counters import LaneAnswer
from lol_draft.schemas.enums import CheckKey, Role


class ComfortLeft(Out):
    """One player's comfort champions still open in the series."""

    player: str = Field(description="Player name.")
    champions: list[str] = Field(
        description="Pool champions (decayed score of the player's games, half-life 20, at least "
        "1.5) not yet locked, sorted by name."
    )
    left: int = Field(
        description="How many of them are open: the count to read, with its league `band`; "
        "the fewer, the likelier a pick new to the player."
    )
    band: Rate | None = Field(
        description="League band for this count: x = picks new to the player; n = picks by "
        "players with this many pool champions left (2025-26), 5 for 5 or more."
    )
    denied: list[str] = Field(
        description="Pool champions gone for this game: locked, banned or picked so far; "
        "sorted by name."
    )
    instead: list[str] = Field(
        description="The 3 open champions the player is likeliest to pick in his role (the "
        "draft board's pick rate), likeliest first; empty when no pool champion is denied. "
        "Held out: /api/reference `evaluation[]` key `instead`."
    )


class Coverage(Out):
    """Can every remaining game still be filled with each player's open comfort picks?"""

    filled: int = Field(
        description="Player x remaining-game slots matched to an open comfort champion, each "
        "champion used once across the team. How many open picks each player has is "
        "`comfort_left[].left`, with its league band."
    )
    total: int = Field(description="All such slots: players x games left; 0 once the series ends.")


class StreakEnded(Out):
    """A champion the team banned in each of the last two games and left open now."""

    team: str = Field(description="Slug of the team that dropped the ban.")
    champion: str = Field(description="Champion name.")
    baseline: tuple[Rate, Rate] = Field(
        description="League context (11 F2, games 3+, 2025-26): first, x = dropped two-game "
        "ban streaks whose champion was picked or banned in that game, n = such streaks; "
        "second, the x expected from those champions' meta presence over the same n."
    )


class StageSummary(Out):
    """One completed game for one team: picks its players had played before, and new ones."""

    team: str = Field(description="Team slug.")
    game_number: int = Field(description="Game number in the series, 1 to 5.")
    expected: int = Field(
        description="Picks a current player of the team had played before the data cut."
    )
    picks: int = Field(description="The team's picks in the game (5 when complete).")
    new: list[str] = Field(description="Picks no current player had played before, draft order.")
    league: Rate = Field(
        description="League context for this game number: x = picks new on stage; n = picks "
        "(2025-26, players with 10+ games; games 5+ use game 5)."
    )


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
    open: list[LaneAnswer] = Field(description="Answers still available; biggest edge first.")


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
    """Each team's shortlist for the next game of a Fearless series."""

    test: CheckKey = Field(
        description="Key of the held-out test in /api/reference `tests[]` and `evaluation[]` "
        "(hits x/n against the player's most-played open champions): the evidence and the "
        "count live there."
    )
    teams: dict[str, list[NextPick]] = Field(
        description="Team slug -> one entry per seat of the team's latest lineup, top to "
        "support; the lineup is assumed to stay. Empty before game 1 and once the series ends."
    )


class Ledger(Out):
    """The Fearless ledger of a series: what is locked and what each team has left."""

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
    streak_ended: list[StreakEnded] = Field(
        description="Two-game ban streaks dropped now; empty before game 3 or once the series ends."
    )
    new_on_stage: list[StageSummary] = Field(
        description="Per completed game, one entry per team, in game order."
    )
    answers_left: list[AnswersLeft] = Field(
        description="Per pick of the game in progress, in draft order; empty between games."
    )
