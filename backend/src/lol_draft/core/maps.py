# Map constants the build reads and the services share.

from typing import TYPE_CHECKING

from lol_draft.schemas.enums import MapKind, MapPhase

if TYPE_CHECKING:
    from datetime import datetime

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


# a game with no start time cannot be placed outside the months, so it counts as inside
def in_ward_gap(started_at: datetime | None) -> bool:
    return started_at is None or WARD_GAP[0] <= started_at.date().isoformat() <= WARD_GAP[1]


# Control Ward zones for `/objectives` `vision_before`, in the blue view of the map (0, 0 the blue
# fountain, 1, 1 the red one). The pits are the Riot-unit spots (9866, 4414) and (5007, 10471)
# taken through the two fountain starts; grubs and baron are fought in the baron pit. Atakhan
# spawned in either river pit: 410 takes of 2025 had a Control Ward in the baron pit in 176 games,
# in the dragon pit only in 89 and in both in 21, so its zone is both pits.
VISION_SECONDS = 90
PIT_RADIUS = 0.13
VISION_KINDS = ("dragon", "baron", "atakhan", "grubs")
DRAGON_PIT = (0.672, 0.289)
BARON_PIT = (0.323, 0.725)
PITS = {
    "dragon": (DRAGON_PIT,),
    "baron": (BARON_PIT,),
    "atakhan": (BARON_PIT, DRAGON_PIT),
    "grubs": (BARON_PIT,),
}


# a spot in the placing team's own view to the blue view (the red view is turned over the
# diagonal that joins the two other corners)
def blue_view(x: float, y: float, *, red: bool) -> tuple[float, float]:
    return (1 - y, 1 - x) if red else (x, y)


def in_zone(kind: str, spot: tuple[float, float]) -> bool:
    x, y = spot
    return any((x - px) ** 2 + (y - py) ** 2 <= PIT_RADIUS**2 for px, py in PITS[kind])
