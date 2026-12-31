from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.common import Compared
from lol_draft.schemas.enums import FirstThing
from lol_draft.schemas.game.jungle import EarlyJungle, Jungle
from lol_draft.schemas.window import Windowed


class DragonShare(Out):
    """The dragons the team took of all dragons in its games, beside the league's."""

    dragons: Share = Field(
        description="count = dragons they took; total = dragons taken by either team, in their "
        "games in scope."
    )
    league: Share = Field(
        description="The same over the same leagues' games the team did not play, both sides."
    )


class Vision(Out):
    """Vision score per minute, the team's mean beside the league's."""

    vision_per_min: float | None = Field(
        description="The team's mean over its games with a value; null under 2 games."
    )
    league_vision_per_min: float | None = Field(
        description="Mean over the same leagues' games the team did not play; null under 2."
    )
    games: Share = Field(
        description="count = games with a value; total = the team's games in scope (10:00 or "
        "longer)."
    )


class WardsCleared(Out):
    """Wards cleared per minute, the team's mean beside the league's latest event."""

    wards_cleared_per_min: float | None = Field(
        description="The team's mean over its games with a value; null under 2 games."
    )
    league_wards_cleared_per_min: float | None = Field(
        description="Mean over the games of the team's latest event it did not play; null under 2."
    )
    games: Share = Field(
        description="count = games with a value; total = the team's games in scope (10:00 or "
        "longer)."
    )


class SidesBaseline(Out):
    """The league's rate for one first take, weighted by the team's own blue and red games."""

    share: float = Field(
        description="League rate weighted by the team's side mix, 0..1. The league: the "
        "same leagues' games the team did not play, both sides."
    )
    blue: Share = Field(
        description="count = league teamgames on blue that took it first; total = league teamgames "
        "on blue where someone did."
    )
    red: Share = Field(description="The same on red.")


class FirstTake(Out):
    """Who took the game's first turret, and when."""

    took: Share = Field(
        description="count = games they took the game's first turret; total = games where someone "
        "did. A tie in the same second counts for neither team."
    )
    clock_s: float | None = Field(
        description="Median game clock (seconds) when they took it; null under 2 takes."
    )
    league_clock_s: float | None = Field(
        description="The same over the same leagues' games the team did not play; null under 2."
    )
    league: SidesBaseline | None = Field(
        description="The league's rate weighted by the team's side mix; null with no games."
    )


class InhibitorLane(Out):
    """The lane of the game's first inhibitor."""

    lane: str = Field(description="top, mid or bot.")
    took: Share = Field(
        description="count = in this lane; total = games they took the first inhibitor."
    )
    lost: Share = Field(
        description="count = in this lane; total = games they lost the first inhibitor."
    )


class FirstInhibitor(Out):
    """Who took the game's first inhibitor, when and where: a record."""

    took: Share = Field(
        description="count = games they took the game's first inhibitor; total = games where one "
        "fell. A tie in the same second counts for neither team."
    )
    lost: Share = Field(description="The same for games the opponent took it.")
    clock_s: float | None = Field(
        description="Median game clock (seconds) when they took it; null under 2 takes."
    )
    lost_clock_s: float | None = Field(
        description="Median game clock when the opponent took it; null under 2 losses."
    )
    league_clock_s: float | None = Field(
        description="Median game clock of the first inhibitor, whoever took it, over the "
        "same leagues' games the team did not play; null under 2."
    )
    lanes: list[InhibitorLane] = Field(
        description="top, mid and bot. Two lanes in the same second count for neither lane."
    )


class FirstSide(Out):
    """How often the team took one first, against the league's rate for the team's side mix."""

    first: FirstThing = Field(description="herald, dragon or grubs.")
    took: Share = Field(
        description="count = games they took it first; total = their games in scope where "
        "someone did, as in `league`."
    )
    clock_s: float | None = Field(
        description="Median game clock (seconds) when they took it, over the games they took it "
        "first; null under 2 takes."
    )
    league_clock_s: float | None = Field(
        description="The same over the same leagues' games the team did not play; null under 2."
    )
    league: SidesBaseline | None = Field(
        description="The league's rate weighted by their blue and red games; null with no games."
    )


class Turret(Out):
    """One lane turret: how often and when they took it, and lost their own."""

    turret: str = Field(description='Lane and tier, top1..bot3; "top1" is the outer top turret.')
    took: Share = Field(description="count = games they destroyed it; total = their games.")
    clock_s: float | None = Field(description="Median clock (seconds) when they did; null under 2.")
    league: Share = Field(
        description="count = teamgames that destroyed it; total = teamgames, both over the "
        "same leagues' games the team did not play."
    )
    league_clock_s: float | None = Field(description="Median clock over those; null under 2.")
    lost: Share = Field(description="count = games they lost their own; total = their games.")
    lost_clock_s: float | None = Field(description="Median clock when they lost it; null under 2.")


class EpicByNine(Out):
    """Games in which the team took a herald, grubs or dragon by 9:00, beside the league's."""

    took: Share = Field(
        description="count = games they took one of the three by 9:00; total = their games in "
        "scope with objective times."
    )
    league: Share = Field(
        description="The same over the same leagues' games the team did not play, both sides."
    )


class FirstClear(Out):
    """How early one jungle champion of the team killed its first scuttle or grubs."""

    champion: str = Field(description="The champion the team's jungler played.")
    games: int = Field(description="Games with that jungler champion and a scuttle or grub kill.")
    median_s: float | None = Field(
        description="Median game clock (seconds) of the team's first scuttle or grub kill; null "
        "under 2 games."
    )


class VisionBefore(Out):
    """Control Wards the team placed in the 90 seconds before it took one kind of objective."""

    objective: str = Field(description="dragon, baron, atakhan or grubs.")
    with_ward: Share = Field(
        description="count = takes with a Control Ward placed by the team in that zone in the 90 "
        "seconds before; total = the team's takes of it in games with placement data. Control "
        "Wards only: stealth wards and trinkets are not in the data. Zone: the pit (grubs, baron "
        "and Atakhan share the baron pit)."
    )
    no_data_games: int = Field(
        description="The team's games in scope inside 2026-01 to 2026-06, left out of this block."
    )


class FirstBlood(Out):
    """The first kill of the game: how often the team got it, when, and what came of it."""

    took: Compared = Field(description="count = first kills of the game; total = games.")
    clock_s: float | None = Field(
        description="Median game clock (seconds) when they got it; null under 2."
    )
    won: Share = Field(description="count = games won; total = games with the first kill.")


class DragonSoul(Out):
    """Games in which the team took four elemental dragons."""

    reached: Compared = Field(description="count = games with the soul; total = games.")
    won: Share = Field(description="count = games won; total = games with the soul.")


class Barons(Out):
    """What the team gets out of a Baron."""

    games: Compared = Field(description="count = games with a Baron; total = games.")
    barons: int = Field(description="Barons the team took in scope.")
    buildings_per_baron: float | None = Field(
        description="Turrets and inhibitors taken within 180 s of a Baron, per Baron; null "
        "under 2 Barons."
    )
    league_buildings_per_baron: float | None = Field(
        description="The same over the same leagues' games the team did not play; null under 2."
    )
    gold_per_baron: float | None = Field(
        description="Gold earned while the buff lasted, per Baron; null under 2 Barons."
    )
    league_gold_per_baron: float | None = Field(
        description="The same over the same leagues' games the team did not play; null under 2."
    )


class ObjectivesOut(Windowed):
    """Turrets, the first turret, first takes, dragons and vision.

    The same leagues: those of the team's own games.
    """

    turrets: list[Turret] = Field(description="The nine lane turrets, top1 to bot3.")
    first_turret: FirstTake = Field(description="The game's first turret.")
    first_takes: list[FirstSide] = Field(
        description="Herald, dragon and grubs: their first-take rate beside the league's for "
        "their side mix."
    )
    first_inhibitor: FirstInhibitor = Field(description="The game's first inhibitor.")
    first_epic_by_9: EpicByNine = Field(description="A herald, grubs or dragon by 9:00.")
    first_clears: list[FirstClear] = Field(
        description="Per jungle champion of the team, most games first (ties by name): the time "
        "of its first scuttle or grub kill."
    )
    dragon_share: DragonShare = Field(description="The dragons they took of all dragons.")
    vision: Vision = Field(description="Vision score per minute.")
    wards_cleared: WardsCleared = Field(
        description="Wards cleared per minute, against the team's latest event."
    )
    vision_before: list[VisionBefore] = Field(
        default=[],
        description="A record per objective kind, in the order dragon, baron, atakhan, grubs: "
        "how often the team had a Control Ward down before its takes. Empty when no game "
        "in scope has placement data.",
    )
    jungle: Jungle | None = Field(
        default=None,
        description="Where the jungler starts, against the league (the whole window: null with "
        "side, and with no game of a known start).",
    )
    early_jungle: EarlyJungle = Field(
        description="Level 1, scuttles and the jungler's kills by lane, before 14:00."
    )
    first_blood: FirstBlood = Field(description="The first kill of the game.")
    dragon_soul: DragonSoul = Field(description="The dragon soul: reached, and games won with it.")
    barons: Barons = Field(description="What follows a Baron.")
    late_grouping: Compared = Field(
        description="From 20:00 on, every 15 s with four or more players away from the base: "
        "count = moments they stood as one group; total = all such moments."
    )
