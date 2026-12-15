import math
import re
from bisect import bisect_right
from typing import Any, Literal

type Sample = tuple[int, float, float]  # clock seconds, x, y
type Worth = tuple[int, float]  # clock seconds, net worth
type Farm = tuple[int, int, int]  # clock seconds, minions, neutral monsters
type Point = tuple[float, float]
type Frame = tuple[Point, Point, Point, float]  # origin, depth axis, side axis, base-to-base length
type Lane = Literal["top", "bot"] | None
type Monster = tuple[int, str, str]  # clock, kind, team

POSITIONS_UNTIL_S = 600  # roles need the first 10 minutes only
GOLD_AT_S = 900
GOLD_STALE_S = 840  # a net-worth sample older than 14:00 does not stand for 15:00
CS_AT_S = 900
CS_WITHIN_S = 120
JUNGLE_START_S = (75, 115)
JUNGLE_START_AT_S = 95
MAP_CENTRE = (7435.0, 7435.0)
CENTRE_RADIUS = 3000.0
SAMPLE_STEP_S = 5
SETUP_S = (90, 150)  # first waves: where the laners stand decides the lane setup
EDGE = 0.2  # a lane runs within this of the map edge, in base-to-base lengths (map view)
LANE_FROM = 0.35  # ... and starts this far from the bases
SOLO, DUO = 1, 2
LINE_MINUTES = (10, 15, 20)  # the checkpoints of the player lines (cs, xp, gold)
LINE_GAP_S = 360  # the two samples a line reads between are at most this far apart
XP_UNTIL_S = 20 * 60 + 150
LATE_FROM_S = 20 * 60  # late-game formation: snapshots from here on, one per 15 s
LATE_STEP_S = 15
LATE_BASE_R = 3500.0  # a player this near his team's start is at base, not in the formation
LATE_LINK_R = 4500.0  # single-link distance of one group
LATE_MIN_OUT = 4  # players outside base a snapshot needs to be read
SAME_TAKE_S = 90  # grubs killed within this of each other are one take
KILLS_UNTIL_S = 600
SCUTTLE = "RiftScuttler"
TOWER = re.compile(r"-turret-(top|mid|bot)-(\d)$")  # outer, inner, inhibitor turrets
EPIC = {
    "VoidGrub": "grubs",
    "RiftHerald": "herald",
    "Baron": "baron",
    "VoraciousAtakhan": "atakhan",
}


def forward_fill(samples: list[Sample], start: int, stop: int) -> list[Point]:
    times = [s[0] for s in samples]
    out = []
    for t in range(start, stop + 1, SAMPLE_STEP_S):
        i = bisect_right(times, t)
        if i:
            out.append((samples[i - 1][1], samples[i - 1][2]))
    return out


def interpolate(farm: list[Farm], t: int, column: int) -> float:
    points = [(0, 0, 0), *farm]
    times = [p[0] for p in points]
    i = bisect_right(times, t)
    if i >= len(points):
        return float(points[-1][column])
    before, after = points[i - 1], points[i]
    span = after[0] - before[0]
    if span <= 0:
        return float(after[column])
    return before[column] + (after[column] - before[column]) * (t - before[0]) / span


# the value at clock t, linear between the two samples around it; none when the game or a sample
# gap ends before it
def line_at(samples: list[Worth], t: int, gap: int = LINE_GAP_S) -> float | None:
    points = [(0, 0.0), *samples]
    i = bisect_right([p[0] for p in points], t)
    if i >= len(points):
        return None
    before, after = points[i - 1], points[i]
    if before[0] == t:
        return before[1]
    if after[0] - before[0] > gap:
        return None
    return before[1] + (after[1] - before[1]) * (t - before[0]) / (after[0] - before[0])


def farm_total(farm: list[Farm]) -> list[Worth]:
    return [(t, float(minions + neutral)) for t, minions, neutral in farm]


# Own players outside base at one snapshot: all in one group (single link) is grouped, else split.
def grouped(points: list[Point]) -> bool | None:
    if len(points) < LATE_MIN_OUT:
        return None
    seen, todo = {0}, [0]
    while todo:
        a = todo.pop()
        for b in range(len(points)):
            if b not in seen and math.dist(points[a], points[b]) <= LATE_LINK_R:
                seen.add(b)
                todo.append(b)
    return len(seen) == len(points)


def late_style(snapshots: list[list[Point]], base: Point) -> tuple[int, int]:
    found = [grouped([p for p in s if math.dist(p, base) > LATE_BASE_R]) for s in snapshots]
    read = [f for f in found if f is not None]
    return sum(read), len(read)


def cs_15(farm: list[Farm]) -> float | None:
    near = min(farm, key=lambda f: abs(f[0] - CS_AT_S), default=None)
    if (
        near is None
        or farm[-1][0] < CS_AT_S
        or near[0] <= 0
        or abs(near[0] - CS_AT_S) > CS_WITHIN_S
    ):
        return None
    return (near[1] + near[2]) / (near[0] / 60)


def gold_at(worth: list[Worth], at: int = GOLD_AT_S, stale: int = GOLD_STALE_S) -> float | None:
    before = [w for w in worth if w[0] <= at]
    if not before:
        return None
    t, value = before[-1]  # feed order: of samples in the same second, the last one stands
    return value if t >= stale else None


def centre_share(samples: list[Sample], start: int | None, stop: int | None) -> float | None:
    if start is None or stop is None or not samples:
        return None
    points = forward_fill(samples, start, min(stop, POSITIONS_UNTIL_S))
    if not points:
        return None
    near = sum(1 for x, y in points if math.dist((x, y), MAP_CENTRE) <= CENTRE_RADIUS)
    return near / len(points)


# The top half is above the y = x diagonal.
def jungle_start(positions: list[Sample]) -> bool | None:
    low, high = JUNGLE_START_S
    near = [s for s in positions if low <= s[0] <= high]
    if not near:
        return None
    _, x, y = min(near, key=lambda s: abs(s[0] - JUNGLE_START_AT_S))
    return y > x


def worth_at(samples: list[Worth], t: int) -> float:
    i = bisect_right([s[0] for s in samples], t)
    return samples[i - 1][1] if i else 0.0


# Own minus enemy net worth, per minute.
def gold_lead(mine: list[list[Worth]], theirs: list[list[Worth]], minutes: int) -> list[float]:
    out = []
    for m in range(1, minutes + 1):
        own = sum(worth_at(s, m * 60) for s in mine)
        enemy = sum(worth_at(s, m * 60) for s in theirs)
        out.append(round(own - enemy, 1))
    return out


# Feeds differ in map bounds: measure from the team's start in base-to-base lengths,
# with depth towards the enemy start and the side axis towards top lane (small x, large y).
def frame(mine: Point, theirs: Point) -> Frame | None:
    dx, dy = theirs[0] - mine[0], theirs[1] - mine[1]
    length = math.hypot(dx, dy)
    if length == 0:
        return None
    a = (dx / length, dy / length)
    b = (-a[1], a[0])
    if b[1] - b[0] < 0:
        b = (-b[0], -b[1])
    return mine, a, b, length


# the usual map view: own base bottom-left at (0, 0), enemy base top-right at (1, 1), top lane up
# the left
def view(f: Frame, x: float, y: float) -> Point:
    depth_, side = depth(f, x, y), _side(f, x, y)
    return depth_ - side, depth_ + side


def depth(f: Frame, x: float, y: float) -> float:
    (ox, oy), a, _, length = f
    return ((x - ox) * a[0] + (y - oy) * a[1]) / length


def _side(f: Frame, x: float, y: float) -> float:
    (ox, oy), _, b, length = f
    return ((x - ox) * b[0] + (y - oy) * b[1]) / length


# a map-view point to its cell, counted like the map image: row 0 at the top, column 0 on the left
def cell(x: float, y: float, grid: int) -> int:
    row = grid - 1 - min(grid - 1, max(0, int(y * grid)))
    col = min(grid - 1, max(0, int(x * grid)))
    return row * grid + col


# None includes mid and jungle.
def lane_of(x: float, y: float) -> Lane:
    if (x < EDGE and y > LANE_FROM) or (y > 1 - EDGE and x < 1 - LANE_FROM):
        return "top"
    if (y < EDGE and x > LANE_FROM) or (x > 1 - EDGE and y < 1 - LANE_FROM):
        return "bot"
    return None


def laner_lane(f: Frame, samples: list[Sample]) -> Lane:
    votes: dict[Lane, int] = {"top": 0, "bot": 0, None: 0}
    for x, y in forward_fill(samples, *SETUP_S):
        votes[lane_of(*view(f, x, y))] += 1
    return max(votes, key=lambda k: votes[k]) if any(votes.values()) else None


def setup(lanes: list[Lane]) -> str | None:
    top, bot = lanes.count("top"), lanes.count("bot")
    if top + bot == 0:
        return None
    # a support warding the river stands outside the lanes, so the solo top laner decides
    if top == SOLO and bot >= SOLO:
        return "standard"
    if top >= DUO and bot <= SOLO:
        return "lane swap"
    return "other"


def epic(kind: str) -> str | None:
    if kind.endswith("Drake") or kind == "ElderDragon":
        return "dragon"
    return EPIC.get(kind)


def tempo(kills: list[tuple[int, str]], monsters: list[Monster], team: str) -> dict[str, Any]:
    monsters = sorted(monsters)
    scuttles = [m for m in monsters if m[1].startswith(SCUTTLE)]
    own = next((m for m in scuttles if m[2] == team), None)
    epics = [m for m in monsters if epic(m[1])]
    return {
        "first_blood_s": min((t for t, _ in kills), default=None),
        "kills_10": sum(1 for t, who in kills if who == team and t < KILLS_UNTIL_S),
        "first_scuttle": bool(scuttles) and scuttles[0][2] == team,
        "scuttle_side": own[1].removeprefix(SCUTTLE).lower() if own else None,
        "first_epic": epic(epics[0][1]) if epics else None,
        "took_first_epic": bool(epics) and epics[0][2] == team,
        "barons": sum(1 for m in monsters if m[1] == "Baron" and m[2] == team),
    }


# Takes use "kind:clock"; grubs killed together count once.
def objectives(monsters: list[Monster], team: str) -> list[str]:
    out: list[tuple[str, int]] = []
    for clock, kind, taker in sorted(monsters):
        found = epic(kind)
        if taker != team or found is None:
            continue
        if out and out[-1][0] == found and clock - out[-1][1] <= SAME_TAKE_S:
            continue
        out.append((found, clock))
    return [f"{kind}:{clock}" for kind, clock in out]


# Takes use "top1:clock", tier 1 (outer) to 3 (inhibitor); duplicate turret events count once.
def towers(taken: list[tuple[int, str, str]], team: str) -> list[str]:
    out, seen = [], set()
    for clock, taker, turret in sorted(taken):
        found = TOWER.search(turret)
        if turret in seen:
            continue
        seen.add(turret)
        if taker == team and found:
            out.append(f"{found[1]}{found[2]}:{clock}")
    return out
