# The per-event and per-minute rows of one game, from what `GameState` collected: pure functions,
# one per table.

from lol_draft.ingest import metrics
from lol_draft.ingest.rows import Checkpoint, Kill, LevelUp, Take, WardEvent

CHECKPOINT_MINUTES = (5, 10, 15, 20, 25, 30)
DRAGON_SUFFIX = "Drake"
ELDER = "ElderDragon"

type Frames = dict[str, metrics.Frame | None]  # team -> its map view
# clock, killer team, killer, victim team, victim, killer's spot, victim's spot, assisting players
type KillEvent = tuple[
    int, str, str, str, str, metrics.Point | None, metrics.Point | None, list[str]
]
type MonsterTake = tuple[int, str, str, str]  # clock, kind, team, player
type Plate = tuple[int, str, str]  # clock, team, lane
type PlateTake = tuple[int, str, str, str]  # clock, team, lane, player


def _seen(frames: Frames, team: str, at: metrics.Point | None) -> metrics.Point | None:
    frame = frames.get(team)
    return None if frame is None or at is None else metrics.view(frame, *at)


# a game counts at every minute it reached: a 17 minute game has the 5, 10 and 15 minute rows
def checkpoints(
    duration_s: int | None,
    worth: list[metrics.Worth],
    experience: list[metrics.Worth],
    creeps: list[metrics.Worth],
) -> list[Checkpoint]:
    return [
        Checkpoint(
            m,
            metrics.gold_at(worth, m * 60, m * 60 - 60),
            metrics.line_at(experience, m * 60),
            metrics.line_at(creeps, m * 60),
        )
        for m in CHECKPOINT_MINUTES
        if duration_s is not None and duration_s >= m * 60
    ]


def kills(events: list[KillEvent], frames: Frames) -> list[Kill]:
    return [
        Kill(
            t,
            killer,
            victim,
            killer_team,
            victim_team,
            helpers,
            _seen(frames, killer_team, at),
            _seen(frames, killer_team, target),
        )
        for t, killer_team, killer, victim_team, victim, at, target, helpers in sorted(
            events, key=lambda e: e[0]
        )
    ]


def level_ups(levels: dict[str, dict[int, int]]) -> list[LevelUp]:
    found = [LevelUp(player, level, t) for player, by in levels.items() for level, t in by.items()]
    return sorted(found, key=lambda u: (u.t, u.player, u.level))


def _monster(kind: str) -> tuple[str, str | None] | None:
    if kind.startswith(metrics.SCUTTLE):
        return "scuttle", kind.removeprefix(metrics.SCUTTLE).lower()
    if kind == ELDER:
        return "dragon", "elder"
    if kind.endswith(DRAGON_SUFFIX):
        return "dragon", kind.removesuffix(DRAGON_SUFFIX).lower()
    found = metrics.epic(kind)
    return None if found is None else (found, None)


# Every kill of a monster is a row (grubs killed together stay separate rows). A turret is one row
# however many events named it, credited to the player when one of them did; a plate is a team
# event, credited to the player event of the same second and lane.
def takes(
    monsters: list[MonsterTake],
    towers: list[tuple[int, str, str]],
    tower_player: dict[str, str],
    plates: list[Plate],
    plate_players: list[PlateTake],
) -> list[Take]:
    out = []
    for t, kind, team, player in monsters:
        found = _monster(kind)
        if found:
            out.append(Take(t, found[0], found[1], team, player, None))
    seen = set()
    for t, team, turret in sorted(towers):
        found = metrics.TOWER.search(turret)
        if turret not in seen and found:
            out.append(Take(t, "tower", found[2], team, tower_player.get(turret), found[1]))
        seen.add(turret)
    left = list(plate_players)
    for t, team, lane in sorted(plates):
        credit = next((p for p in left if p[:3] == (t, team, lane)), None)
        if credit:
            left.remove(credit)
        out.append(Take(t, "plate", None, team, credit and credit[3], lane))
    return sorted(out, key=lambda x: (x.t, x.kind, x.team))


def wards(
    lost: list[tuple[str, str, metrics.Point | None, int, str]],
    bought: list[tuple[str, str, int, str]],
    ward_ids: set[str],
    frames: Frames,
) -> list[WardEvent]:
    placed = [
        WardEvent(clock, "placed", team, player, _seen(frames, team, spot))
        for item, team, spot, clock, player in lost
        if item in ward_ids
    ]
    bought_ = [
        WardEvent(clock, "bought", team, player, None)
        for item, team, clock, player in bought
        if item in ward_ids
    ]
    return sorted([*placed, *bought_], key=lambda w: (w.t, w.kind, w.player))
