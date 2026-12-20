# Where each feature is written: the cuts of a team's answers (window, opponent, slice) and what a
# worker process receives to write them. Keys come from AnswerKey.of, so the slice grammar stays in
# core/part.py.

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from lol_draft.core.part import PARTS, SIDE_PARTS, WHOLE, Part
from lol_draft.dao.answers import AnswerKey
from lol_draft.schemas.enums import Feature, MapKind

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import date

    from lol_draft.schemas.catalog import Filters


@dataclass(frozen=True, slots=True)
class Shape:
    windows: bool = False  # one answer per window of the team
    opponents: bool = False  # one answer per other team, beside the one without
    parts: bool = False  # one answer per game of the series and per side, beside the whole window
    macro: bool = False  # with parts: per side only, counted over the team's macro rows


# the one list of features, in the row order of the export
SHAPES: dict[Feature, Shape] = {
    Feature.filters: Shape(),
    Feature.players: Shape(windows=True, parts=True),
    Feature.habits: Shape(windows=True, parts=True),
    Feature.objectives: Shape(windows=True, parts=True, macro=True),
    Feature.economy: Shape(windows=True, parts=True, macro=True),
    Feature.flags: Shape(windows=True),  # reads the answers above: it stays after them
    **{Feature(f"maps_{kind}"): Shape(windows=True) for kind in MapKind},
    Feature.matchup: Shape(windows=True, opponents=True),
    Feature.history: Shape(windows=True),
}


# the keys of one team's answers, each with its part: the builder reads the part, the key is stored
def keys(
    shape: Shape, team: str, windows: list[str], teams: list[str]
) -> Iterator[tuple[AnswerKey, Part]]:
    for window in windows if shape.windows else [""]:
        others = [o for o in teams if o != team] if shape.opponents else []
        for opponent in ["", *others]:
            slices = SIDE_PARTS if shape.macro else PARTS
            parts = (WHOLE, *slices) if shape.parts and not opponent else (WHOLE,)
            for part in parts:
                yield AnswerKey.of(team, window, opponent=opponent, part=part), part


# how many keys `keys` yields for one window of a team, without making them
def count(shape: Shape, teams: int) -> int:
    parts = 1 + len(SIDE_PARTS if shape.macro else PARTS) if shape.parts else 1
    return parts + (teams - 1 if shape.opponents else 0)


# what a worker needs of the catalog rows written before the teams (read-only, shared with the
# parent's exporter when it runs in one process)
@dataclass(frozen=True, slots=True)
class Plan:
    ids: dict[str, str]
    windows: dict[str, list[str]]
    filters: dict[str, Filters]
    lineups: list[dict[str, Any]]
    champions: list[dict[str, Any]]
    series: dict[str, str]
    replayed: frozenset[str]
    sources: tuple[str, ...]
    since: date | None
