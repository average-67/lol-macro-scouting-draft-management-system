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
