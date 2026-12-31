from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import AccuracyKind


class BucketRow(Out):
    """One of the team's most present champions, by game of the series, beside the league."""

    champion: str = Field(description="Champion name.")
    total: int = Field(description="Games they picked or banned it in scope: the sort order.")
    team: list[Share] = Field(
        description="Game 1..5 of a series (index 0 = game 1): count = games they picked or banned "
        "it; total = their games of that number where it was not Fearless-locked."
    )
    league: list[Share] = Field(
        description="The same over the games in scope the team did not play, both sides."
    )


class ProvenBans(Out):
    """The share of the team's bans spent on champions the opponent's lineup has proven."""

    kind: AccuracyKind = Field(
        default=AccuracyKind.proven_bans,
        description="The call: its row of this `kind` in /api/accuracy says whether it held up.",
    )

    team: Share = Field(
        description="count = bans on a champion in the decayed pool (half-life 20 games) of the "
        "opponent's lineup that game, from the games before it; total = the team's bans in scope."
    )
    league: Share = Field(
        description="The same over both teams' bans in the games in scope the team did not play."
    )


class Fearless(Out):
    """How the team's most present champions hold up through a Fearless series."""

    proven_bans: ProvenBans = Field(
        description="Bans on the opponent's proven champions: a count, test proven_bans says "
        "whether the share repeats."
    )
    champions: list[BucketRow] = Field(
        description="The 8 champions they picked or banned most, most first (ties by name)."
    )
