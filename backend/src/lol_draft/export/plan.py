# Where each feature is written: the cuts of a team's answers (window, opponent, slice) and what a
# worker process receives to write them. Keys come from AnswerKey.of, so the slice grammar stays in
# core/part.py.

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from lol_draft.core.part import PARTS, SIDE_PARTS, WHOLE, Part
from lol_draft.core.windows import is_last
from lol_draft.dao.answers import AnswerKey
from lol_draft.schemas.enums import Feature, MapKind

if TYPE_CHECKING:
    from collections.abc import Iterator

    from lol_draft.schemas.catalog import Filters


@dataclass(frozen=True, slots=True)
class Shape:
    windows: bool = False  # one answer per window of the team
    last: bool = True  # also answered over a team's last-N windows (not with an opponent)
    opponents: bool = False  # one answer per other team, beside the one without
    parts: bool = False  # one answer per game of the series and per side, beside the whole window
    macro: bool = False  # with parts: per side only, counted over the team's macro rows


# the order is the row order of the export
SHAPES: dict[Feature, Shape] = {
    Feature.filters: Shape(),
    Feature.players: Shape(windows=True, parts=True),
    Feature.draft_habits: Shape(windows=True, opponents=True, parts=True),
    Feature.fearless: Shape(windows=True),
    Feature.objectives: Shape(windows=True, parts=True, macro=True),
    Feature.economy: Shape(windows=True, parts=True, macro=True),
    Feature.jungle: Shape(windows=True),
    **{Feature(f"maps_{kind}"): Shape(windows=True) for kind in MapKind},
    Feature.matchup: Shape(windows=True, opponents=True, last=False),
}


# the keys of one team's answers, each with its part: the builder reads the part, the key is stored
def keys(
    shape: Shape, team: str, windows: list[str], teams: list[str]
) -> Iterator[tuple[AnswerKey, Part]]:
    for window in windows if shape.windows else [""]:
        if is_last(window) and not shape.last:
            continue
        team_only = is_last(window) or not shape.opponents
        others = [] if team_only else [o for o in teams if o != team]
        for opponent in ["", *others]:
            slices = SIDE_PARTS if shape.macro else PARTS
            parts = (WHOLE, *slices) if shape.parts and not opponent else (WHOLE,)
            for part in parts:
                yield AnswerKey.of(team, window, opponent=opponent, part=part), part


# what a worker needs of the catalog rows written before the teams: ids by slug, windows and
# filters by team, the lineups and the champion rows
@dataclass(frozen=True, slots=True)
class Plan:
    shapes: dict[Feature, Shape]
    ids: dict[str, str]
    windows: dict[str, list[str]]
    filters: dict[str, Filters]
    lineups: list[dict[str, Any]]
    champions: list[dict[str, Any]]

    def keys(self, feature: Feature, team: str) -> Iterator[tuple[AnswerKey, Part]]:
        return keys(self.shapes[feature], team, self.windows[team], list(self.windows))
