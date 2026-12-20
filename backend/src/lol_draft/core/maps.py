# Map constants the build reads and the services share.

from lol_draft.schemas.enums import MapKind, MapPhase

MIN_MINUTES = 10  # 14-wards: map play counts games of 10:00 or longer
# Cells per side of each layer: a constant of the layer, never a setting. Tested on the next
# event's spots, event-forward (docs/backend-guide.md): wards repeat best at 10, kills and deaths
# at 5; the 20 grid the image was first cut in is finer than any of them needs.
GRIDS = {MapKind.wards: 10, MapKind.kills: 5, MapKind.deaths: 5}
BASE = 0.2  # x + y below this: the own base corner of the map view
# Cells are counted on the Data Dragon map image, which spans Riot units -120 to 14870 (x) and
# -120 to 14980 (y). The view's 0 and 1 are the two fountain starts, (499, 386) and
# (14445, 14316) in every feed, so a view length maps to the image by offset + scale.
IMAGE_X = (619 / 14990, 13946 / 14990)
IMAGE_Y = (506 / 15100, 13930 / 15100)
EDGE = 1 - 1e-9


# laning 0:00-14:00, mid 14:00-25:00, late 25:00 on, in game seconds (doc audit 2026-12-12, 10)
PHASES: dict[MapPhase, tuple[int, int | None]] = {
    MapPhase.laning: (0, 840),
    MapPhase.mid: (840, 1500),
    MapPhase.late: (1500, None),
}


# first and last day of the months GRID undercounts Control Ward placements (2026-01 to 2026-06)
WARD_GAP = ("2026-01-01", "2026-06-30")

# Control Ward zones for `/objectives` `vision_before`, in the blue view of the map (0, 0 the blue
# fountain, 1, 1 the red one). The pits are the Riot-unit spots (9866, 4414) and (5007, 10471)
# taken through the two fountain starts; grubs, baron and Atakhan are fought in the baron pit.
VISION_SECONDS = 90
PIT_RADIUS = 0.13
VISION_KINDS = ("dragon", "baron", "atakhan", "grubs", "tower")
PITS = {
    "dragon": (0.672, 0.289),
    "baron": (0.323, 0.725),
    "atakhan": (0.323, 0.725),
    "grubs": (0.323, 0.725),
}
TOWER_RADIUS = 0.08  # about 1100 Riot units, a Control Ward's sight plus a step
# the nine towers of one team in its own view, by lane and tier (outer, inner, inhibitor): the
# standard Summoner's Rift spots in Riot units for blue, taken through the fountain starts like PITS
TOWERS = {
    "top": [(0.035, 0.722), (0.073, 0.453), (0.048, 0.280)],
    "mid": [(0.383, 0.431), (0.326, 0.318), (0.226, 0.238)],
    "bot": [(0.717, 0.046), (0.460, 0.079), (0.271, 0.062)],
}


# a spot in the placing team's own view to the blue view (the red view is turned over the
# diagonal that joins the two other corners)
def blue_view(x: float, y: float, *, red: bool) -> tuple[float, float]:
    return (1 - y, 1 - x) if red else (x, y)


def in_zone(
    kind: str, lane: str | None, tier: str | None, spot: tuple[float, float], *, taker_red: bool
) -> bool:
    if kind == "tower":
        if lane not in TOWERS or tier not in ("1", "2", "3"):
            return False
        # the tower is the other team's: blue's own view for a red taker, red's for a blue one
        px, py = blue_view(*TOWERS[lane][int(tier) - 1], red=not taker_red)
        radius = TOWER_RADIUS
    else:
        (px, py), radius = PITS[kind], PIT_RADIUS
    x, y = spot
    return (x - px) ** 2 + (y - py) ** 2 <= radius**2
