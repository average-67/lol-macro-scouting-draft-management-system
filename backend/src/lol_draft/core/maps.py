from typing import TYPE_CHECKING

from lol_draft.schemas.enums import MapKind, MapPhase

if TYPE_CHECKING:
    from datetime import datetime

MIN_MINUTES = 10
GAME_GRID = 20
GRIDS = {
    MapKind.wards: 10,
    MapKind.kills: 5,
    MapKind.deaths: 5,
    MapKind.jungler: 10,
    MapKind.jungler_kills: 10,
}
BASE = 0.2
IMAGE_X = (619 / 14990, 13946 / 14990)
IMAGE_Y = (506 / 15100, 13930 / 15100)
EDGE = 1 - 1e-9


LANING_END = 840

PHASES: dict[MapPhase, tuple[int, int | None]] = {
    MapPhase.laning: (0, LANING_END),
    MapPhase.mid: (LANING_END, 1500),
    MapPhase.late: (1500, None),
}


WARD_GAP = ("2026-01-01", "2026-06-30")


def in_ward_gap(started_at: datetime | None) -> bool:
    return started_at is None or WARD_GAP[0] <= started_at.date().isoformat() <= WARD_GAP[1]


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


def blue_view(x: float, y: float, *, red: bool) -> tuple[float, float]:
    return (1 - y, 1 - x) if red else (x, y)


def in_zone(kind: str, spot: tuple[float, float]) -> bool:
    x, y = spot
    return any((x - px) ** 2 + (y - py) ** 2 <= PIT_RADIUS**2 for px, py in PITS[kind])
