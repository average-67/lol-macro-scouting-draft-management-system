from typing import TYPE_CHECKING

import pytest

from lol_draft.core.errors import NotFound
from lol_draft.core.part import Part
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.dao import app_schema
from lol_draft.dao.answers import WHOLE_KEY, AnswerDao, AnswerKey
from lol_draft.dao.app_schema import ANSWER_KEY
from lol_draft.dao.build_store import write
from lol_draft.dao.engine import connect
from lol_draft.schemas.enums import ErrorCode, Feature, MapPhase, Side

if TYPE_CHECKING:
    from pathlib import Path

KEY = {"team": "", "window": "", "opponent": "", "slice": ""}


def test_answers_and_manifest_read_back(tmp_path: Path) -> None:
    out = tmp_path / "app.duckdb"
    write(
        {
            "answers": [
                {**KEY, "feature": Feature.economy, "team": "a", "window": "all", "payload": [1]},
                {
                    **KEY,
                    "feature": Feature.economy,
                    "team": "a",
                    "window": "all",
                    "slice": "game:2",
                    "payload": 2,
                },
                {**KEY, "feature": Feature.accuracy, "payload": []},
            ],
            "manifest": [{"key": "version", "value": EXPORT_VERSION}],
        },
        out,
        app_schema.metadata,
    )
    dao = AnswerDao(connect(out, read_only=True))
    key = AnswerKey("a", "all")
    assert dao.find(Feature.economy, key) == [1]
    assert dao.find(Feature.economy, AnswerKey("a", "2026")) is None
    assert dao.find(Feature.economy, key._replace(slice="game:2")) == 2
    assert dao.find(Feature.economy, key._replace(slice="side:red")) is None
    assert dao.find(Feature.accuracy, WHOLE_KEY) == []
    assert dao.manifest("version") == EXPORT_VERSION
    assert dao.manifest("nope") is None


def test_the_key_fields_are_the_table_key() -> None:
    assert AnswerKey._fields == ANSWER_KEY[1:]


def _params(dao: AnswerDao, key: AnswerKey) -> tuple[ErrorCode, list]:
    with pytest.raises(NotFound) as raised:
        dao.read(Feature.economy, key)
    return raised.value.code, list(raised.value.params.items())


def _keys() -> dict[str, AnswerKey]:
    return {
        "opponent": AnswerKey.of("a", "all", opponent="b"),
        "phase": AnswerKey.of("a", "all", phase=MapPhase.mid),
        "side": AnswerKey.of("a", "all", part=Part(side=Side.red)),
        "game": AnswerKey.of("a", "all", part=Part(game_number=3)),
    }


CUT = {"opponent": "opponent", "phase": "phase", "side": "side", "game": "game_number"}
VALUE = {"opponent": "b", "phase": "mid", "side": "red", "game": 3}


@pytest.mark.parametrize("name", list(CUT))
def test_a_miss_names_its_cut(name: str, tmp_path: Path) -> None:
    out = tmp_path / "app.duckdb"
    write({"answers": []}, out, app_schema.metadata)
    none = AnswerDao(connect(out, read_only=True))
    cut = [(CUT[name], VALUE[name])]
    base = [("team", "a"), ("window", "all")]
    assert _params(none, _keys()[name]) == (ErrorCode.no_games_in_window, [*base, *cut])


def test_a_window_of_result_only_games_says_it_has_no_in_game_detail(tmp_path: Path) -> None:
    out = tmp_path / "app.duckdb"
    row = {**KEY, "team": "a", "window": "all", "payload": [1]}
    write({"answers": [{**row, "feature": Feature.players}]}, out, app_schema.metadata)
    dao = AnswerDao(connect(out, read_only=True))
    base = [("team", "a"), ("window", "all"), ("feature", Feature.objectives)]
    with pytest.raises(NotFound) as raised:
        dao.read(Feature.objectives, AnswerKey("a", "all"))
    assert (raised.value.code, list(raised.value.params.items())) == (
        ErrorCode.no_round_detail,
        base,
    )
    with pytest.raises(NotFound) as raised:  # a record feature keeps the plain code
        dao.read(Feature.history, AnswerKey("a", "all"))
    assert raised.value.code == ErrorCode.no_games_in_window
    both = tmp_path / "both.duckdb"
    answers = [{**row, "feature": Feature.players}, {**row, "feature": Feature.objectives}]
    write({"answers": answers}, both, app_schema.metadata)
    dao = AnswerDao(connect(both, read_only=True))
    with pytest.raises(NotFound) as raised:  # the window has detail: only the slice is empty
        dao.read(Feature.objectives, AnswerKey.of("a", "all", part=Part(side=Side.red)))
    assert raised.value.code == ErrorCode.no_games_in_window
