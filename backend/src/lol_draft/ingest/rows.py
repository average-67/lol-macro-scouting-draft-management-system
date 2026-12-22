from dataclasses import dataclass, field
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from lol_draft.ingest.metrics import Sample


# own base at (0, 0), enemy base at (1, 1), in base-to-base lengths
@dataclass(frozen=True, slots=True)
class Spot:
    t: int
    x: float
    y: float
    player: str
    assists: list[str] = field(default_factory=list)  # kills only


# a player's state at the minute of a checkpoint; none where the feed has no sample near it
@dataclass(frozen=True, slots=True)
class Checkpoint:
    minute: int
    net_worth: float | None
    xp: float | None
    cs: float | None


# positions in the killer's team view (see Spot), none when the feed gives no position
@dataclass(frozen=True, slots=True)
class Kill:
    t: int
    killer: str
    victim: str
    killer_team: str
    victim_team: str
    assists: list[str]
    killer_at: tuple[float, float] | None
    victim_at: tuple[float, float] | None


@dataclass(frozen=True, slots=True)
class Take:
    t: int
    kind: str  # dragon, grubs, herald, baron, atakhan, scuttle, tower, plate
    variant: str | None  # dragon type, scuttle river side
    team: str
    player: str | None  # the credited player, none when only the team event was seen
    lane: str | None  # towers and plates


@dataclass(frozen=True, slots=True)
class WardEvent:
    t: int
    kind: str  # bought, placed
    team: str
    player: str
    at: tuple[float, float] | None  # placed only, in the team's view


@dataclass(frozen=True, slots=True)
class LevelUp:
    player: str
    level: int
    t: int


@dataclass(frozen=True, slots=True)
class ItemTrade:
    t: int
    kind: str  # bought, sold
    team: str
    player: str
    item: str


# an item a player had at any time, bought or not
@dataclass(frozen=True, slots=True)
class ItemHeld:
    player: str
    item: str
    first_t: int  # its purchase, else the first full state (or loss) that shows it: "by then"
    at_end: bool


@dataclass(frozen=True, slots=True)
class Ultimate:
    t: int
    team: str
    player: str


@dataclass(frozen=True, slots=True)
class Inhibitor:
    t: int
    lane: str
    team: str  # took it
    player: str | None
    back_t: int | None  # none when the game ended first


@dataclass(frozen=True, slots=True)
class DraftStep:
    seq: int
    kind: str
    team: str | None
    champion: str | None


@dataclass(slots=True)
class PlayerFeed:
    player: str
    team: str
    champion: str | None
    net_worth: float | None
    gold_15: float | None
    vision_score: float | None
    wards_cleared: int
    minions_early: float
    neutral_early: float
    centre_share: float | None
    jungle_top: bool | None  # stood in the top half at about 1:35
    cs_15: float | None = None  # creeps per minute from the full state nearest 15:00
    gold_10: float | None = None  # net worth, not earned gold
    gold_20: float | None = None
    cs_at_10: float | None = None  # creeps (minions and neutral monsters) at the minute
    cs_at_15: float | None = None
    cs_at_20: float | None = None
    xp_at_10: float | None = None
    xp_at_15: float | None = None
    xp_at_20: float | None = None
    damage_share: float | None = None  # of the team's damage to champions, 0 to 1, whole game
    checkpoints: list[Checkpoint] = field(default_factory=list)  # each minute the game reached


@dataclass(slots=True)
class TeamFeed:
    team: str
    side: str
    dragons: int
    first_tower: bool
    first_herald: bool
    first_dragon: bool
    first_blood: bool
    first_grubs: bool
    control_wards: int = 0  # placed: a Control Ward leaving the inventory
    wards_bought: int = 0  # Control Wards bought, net of undone purchases
    late_grouped: int = 0  # late-game snapshots with the players outside base in one group
    late_snapshots: int = 0  # late-game snapshots with four or more players outside base
    control_wards_enemy: int = 0  # of those, placed in the enemy half
    first_blood_s: int | None = None  # clock of the game's first kill, either team
    kills_10: int = 0
    first_scuttle: bool = False  # took the game's first scuttle, not just the team's
    scuttle_side: str | None = None  # "top" or "bot": the river side of its own first scuttle
    first_epic: str | None = None  # the game's first epic monster: grubs, herald, dragon, ...
    took_first_epic: bool = False
    barons: int = 0
    invade: bool = False  # a player deep in the enemy half before 1:30
    gold_lead: list[float] = field(default_factory=list)  # own minus enemy gold, per minute
    # GRID x GRID counts in the usual map view of the team: row 0 at the bottom (own base side),
    # column 0 on the left (top lane runs up the left edge); enemy base at the top right
    ward_grid: list[int] = field(default_factory=list)
    early_grid: list[int] = field(default_factory=list)  # player positions 2:00-7:00
    setup: str | None = None  # "standard", "lane swap" or "other": laners from 1:30 to 2:30
    objectives: list[str] = field(default_factory=list)  # own epic takes in order, "kind:clock"
    towers: list[str] = field(default_factory=list)  # enemy turrets taken in order, "top1:clock"
    plates: list[str] = field(default_factory=list)  # turret plates taken in order, "top:clock"
    ward_spots: list[Spot] = field(default_factory=list)  # control wards placed (player: placer)
    kill_spots: list[Spot] = field(default_factory=list)  # where their kills died (the killer)
    death_spots: list[Spot] = field(default_factory=list)  # where they died (the victim)


@dataclass(slots=True)
class GameRows:
    game: str
    duration_s: int | None
    draft: list[DraftStep]
    players: list[PlayerFeed]
    teams: list[TeamFeed]
    positions: dict[str, list[Sample]]  # player -> samples up to 10:00, for the role rule
    kills: list[Kill] = field(default_factory=list)
    takes: list[Take] = field(default_factory=list)
    wards: list[WardEvent] = field(default_factory=list)
    level_ups: list[LevelUp] = field(default_factory=list)
    trades: list[ItemTrade] = field(default_factory=list)
    held: list[ItemHeld] = field(default_factory=list)
    ultimates: list[Ultimate] = field(default_factory=list)
    inhibitors: list[Inhibitor] = field(default_factory=list)
    draft_check: str = "none"  # agree, differ, actions_only, events_only, none
