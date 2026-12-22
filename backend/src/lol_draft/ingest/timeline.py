# The per-event and per-minute rows of one game, from what `GameState` collected: pure functions,
# one per table.

import re

from lol_draft.ingest import metrics
from lol_draft.ingest.rows import (
    Checkpoint,
    Inhibitor,
    ItemHeld,
    ItemTrade,
    Kill,
    LevelUp,
    Take,
    Ultimate,
    WardEvent,
)

CHECKPOINT_MINUTES = (5, 10, 15, 20, 25, 30)
DRAGON_SUFFIX = "Drake"
ELDER = "ElderDragon"
INHIBITOR = re.compile(r"-inhibitor-(top|mid|bot)$")
# An inhibitor is back after five minutes; the feed also has "respawns" a second after the fall.
INHIBITOR_BACK_S = 240
# A press of R this soon after the last one is the same ultimate (second cast, dash, shot, pet
# order). Gaps are a few seconds or a cooldown: of 43,038, 34 were between 20 and 30 s.
RECAST_S = 20
# R changes form, is a stance or a charge, or is ready again within seconds: more than one in
# eight of their ultimates came within 45 s of the last (145 series; the next champion has 10%).
# shortcut: only champions seen in those series, check again when a new one is picked.
NO_ULTIMATE_COUNT = frozenset(
    {
        "Anivia",
        "Corki",
        "Elise",
        "Ivern",
        "Jayce",
        "Karma",
        "Kassadin",
        "Kog'Maw",
        "LeBlanc",
        "Nidalee",
        "Quinn",
        "Sylas",
        "Udyr",
        "Zoe",
    }
)

type Frames = dict[str, metrics.Frame | None]  # team -> its map view
# clock, killer team, killer, victim team, victim, killer's spot, victim's spot, assisting players
type KillEvent = tuple[
    int, str, str, str, str, metrics.Point | None, metrics.Point | None, list[str]
]
type MonsterTake = tuple[int, str, str, str]  # clock, kind, team, player
type Trade = tuple[str, str, int, str]  # item id, team, clock, player
type Loss = tuple[str, str, metrics.Point | None, int, str]  # item id, team, spot, clock, player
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
    lost: list[Loss],
    bought: list[Trade],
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


def trades(bought: list[Trade], sold: list[Trade], names: dict[str, str]) -> list[ItemTrade]:
    found = [
        ItemTrade(t, kind, team, player, names[item])
        for kind, rows in (("bought", bought), ("sold", sold))
        for item, team, t, player in rows
        if item in names
    ]
    return sorted(found, key=lambda x: (x.t, x.player, x.kind, x.item))


# Parts used up by a finished item leave no event, so only the last full state says what is held
# at the end. An item handed out between two full states and used up shows as a loss only.
def held(
    shown: dict[tuple[str, str], int],
    last: dict[str, set[str]],
    moved: list[tuple[str, str, int]],  # player, item id, clock
    names: dict[str, str],
) -> list[ItemHeld]:
    first = dict(shown)
    for player, item, t in moved:
        if item in names:
            key = player, names[item]
            first[key] = min(first.get(key, t), t)
    return [
        ItemHeld(player, item, t, item in last.get(player, ()))
        for (player, item), t in sorted(first.items())
    ]


def ultimates(
    presses: list[tuple[int, str, str]],  # clock, team, player
    champions: dict[str, str | None],
) -> list[Ultimate]:
    out = []
    last: dict[str, int] = {}
    for t, team, player in sorted(presses):
        if champions.get(player) in NO_ULTIMATE_COUNT:
            continue
        if player not in last or t - last[player] > RECAST_S:
            out.append(Ultimate(t, team, player))
        last[player] = t
    return out


# A fall is a team event, a player event or both, as for turrets, but it can fall again.
def inhibitors(
    fallen: list[tuple[int, str, str, str | None]],  # clock, structure, taker team, taker
    returned: list[tuple[int, str]],  # clock, structure
) -> list[Inhibitor]:
    taken: dict[tuple[int, str], tuple[str, str | None]] = {}
    for t, structure, team, player in fallen:
        _, known = taken.get((t, structure), (team, None))
        taken[t, structure] = team, player or known
    out = []
    for (t, structure), (team, player) in sorted(taken.items()):
        lane = INHIBITOR.search(structure)
        if lane:
            back = [r for r, name in returned if name == structure and r - t >= INHIBITOR_BACK_S]
            out.append(Inhibitor(t, lane[1], team, player, min(back, default=None)))
    return out
