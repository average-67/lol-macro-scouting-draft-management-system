from typing import TYPE_CHECKING, Any

from lol_draft.schemas.catalog import Marker
from lol_draft.schemas.enums import MarkerKind

if TYPE_CHECKING:
    from collections.abc import Iterator

type Row = dict[str, Any]


def _patch_changes(games: list[Row]) -> Iterator[Marker]:
    latest = None
    for g in games:
        if not g["patch"]:
            continue
        if latest and g["patch"] != latest:
            day = g["started_at"].date().isoformat()
            yield Marker(kind=MarkerKind.patch, date_key=day, value=g["patch"])
        latest = g["patch"]


def _new_players(seats: list[Row]) -> Iterator[Marker]:
    lineups: dict[int, tuple[str, set[str]]] = {}
    for s in seats:
        day = s["started_at"].date().isoformat()
        lineups.setdefault(s["game"], (day, set()))[1].add(s["name"])
    before: set[str] | None = None
    for day, names in lineups.values():
        for name in sorted(names - before) if before is not None else ():
            yield Marker(kind=MarkerKind.roster, date_key=day, value=name)
        before = names


def markers(games: list[Row], seats: list[Row]) -> list[Marker]:
    return sorted([*_patch_changes(games), *_new_players(seats)], key=lambda m: m.date_key)
