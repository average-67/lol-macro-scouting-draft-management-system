from typing import get_args

from pydantic import BaseModel

from lol_draft.schemas.champions.champions import ChampionsOut
from lol_draft.schemas.champions.draft_habits import HabitsOut
from lol_draft.schemas.champions.items import ItemsOut
from lol_draft.schemas.checks.accuracy import AccuracyOut
from lol_draft.schemas.draft.board import Board, Forecast
from lol_draft.schemas.draft.counters import LaneCounters
from lol_draft.schemas.draft.ledger import Ledger
from lol_draft.schemas.game.economy import EconomyOut
from lol_draft.schemas.game.maps import MapOut
from lol_draft.schemas.game.objectives import ObjectivesOut
from lol_draft.schemas.matchup.matchup import MatchupOut
from lol_draft.schemas.matchup.sheet import SheetOut
from lol_draft.schemas.players import PlayersOut

PROSE = {"text", "label", "word", "note", "why", "verdict_text"}
PER_GAME = {"game_id", "series_id", "started_at", "date", "player_id", "team_id"}
RAW = {"y", "t", "round"}


def walk_field_names(model: type[BaseModel], seen: set[type] | None = None) -> set[str]:
    seen = seen if seen is not None else set()
    if model in seen:
        return set()
    seen.add(model)
    names = set(model.model_fields)
    for f in model.model_fields.values():
        stack = [f.annotation]
        while stack:
            t = stack.pop()
            if isinstance(t, type) and issubclass(t, BaseModel):
                names |= walk_field_names(t, seen)
            stack += get_args(t)
    return names


def test_no_prose_fields() -> None:
    for model in (
        PlayersOut,
        ChampionsOut,
        ItemsOut,
        HabitsOut,
        ObjectivesOut,
        EconomyOut,
        MapOut,
        AccuracyOut,
    ):
        assert not PROSE & walk_field_names(model), model
    assert "record" in walk_field_names(HabitsOut)
    assert not (PROSE - {"word", "why"}) & walk_field_names(MatchupOut)
    assert not (PROSE - {"why"}) & walk_field_names(SheetOut)


def test_no_prose_in_the_draft() -> None:
    for model in (Board, Forecast, Ledger, LaneCounters):
        assert not (PROSE - {"why"}) & walk_field_names(model), model
    assert "code" in walk_field_names(Board)


def test_no_answer_names_one_game_or_a_date() -> None:
    answers = (
        PlayersOut,
        HabitsOut,
        ObjectivesOut,
        EconomyOut,
        MapOut,
        MatchupOut,
        SheetOut,
        AccuracyOut,
        Board,
        Forecast,
        Ledger,
        LaneCounters,
    )
    for model in answers:
        assert not PER_GAME & walk_field_names(model), model


def test_the_map_view_carries_no_raw_position() -> None:
    assert not RAW & walk_field_names(MapOut)
