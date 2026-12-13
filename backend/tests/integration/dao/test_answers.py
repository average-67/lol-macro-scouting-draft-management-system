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
from lol_draft.schemas.enums import ErrorCode, Feature, Side

if TYPE_CHECKING:
    from pathlib import Path

KEY = {"team": "", "window": "", "opponent": "", "slice": ""}


def test_answers_and_manifest_read_back(tmp_path: Path) -> None:
    out = tmp_path / "app.duckdb"
    write(
        {
            "answers": [
                {**KEY, "feature": "macro", "team": "a", "window": "all", "payload": [1]},
                {
                    **KEY,
                    "feature": "macro",
                    "team": "a",
                    "window": "all",
                    "slice": "game:2",
                    "payload": 2,
                },
                {**KEY, "feature": Feature.reference, "payload": []},
            ],
            "suppressed": [
                {**KEY, "feature": "macro", "team": "a", "window": "all", "slice": "game:3"},
            ],
            "manifest": [{"key": "version", "value": EXPORT_VERSION}],
        },
        out,
        app_schema.metadata,
    )
    dao = AnswerDao(connect(out, read_only=True))
    key = AnswerKey("a", "all")
    assert dao.find("macro", key) == [1]
    assert dao.find("macro", AnswerKey("a", "2026")) is None
    assert dao.find("macro", key._replace(slice="game:2")) == 2
    assert dao.find("macro", key._replace(slice="side:red")) is None
    assert dao.find(Feature.reference, WHOLE_KEY) == []
    assert dao.below_floor("macro", key._replace(slice="game:3"))
    assert not dao.below_floor("macro", key._replace(slice="game:2"))
    assert dao.manifest("version") == EXPORT_VERSION
    assert dao.manifest("nope") is None


def test_an_unknown_key_part_is_refused() -> None:
    with pytest.raises(TypeError):
        AnswerKey.of("a", "all", map="x")  # ty: ignore[unknown-argument]


def test_the_key_fields_are_the_table_key() -> None:
    assert AnswerKey._fields == ANSWER_KEY[1:]


def _params(dao: AnswerDao, key: AnswerKey) -> tuple[ErrorCode, dict]:
    with pytest.raises(NotFound) as raised:
        dao.read("macro", key)
    return raised.value.code, raised.value.params


def test_a_miss_names_its_cuts_in_order(tmp_path: Path) -> None:
    out = tmp_path / "app.duckdb"
    marker = {**KEY, "feature": "macro", "team": "a", "window": "all", "slice": "game:3"}
    write({"answers": [], "suppressed": [marker]}, out, app_schema.metadata)
    dao = AnswerDao(connect(out, read_only=True))
    third = AnswerKey.of("a", "all", part=Part(game_number=3))
    assert _params(dao, third) == (
        ErrorCode.below_privacy_floor,
        {"team": "a", "window": "all", "feature": "macro", "game_number": 3},
    )
    fourth = AnswerKey.of("a", "all", part=Part(game_number=4))
    assert _params(dao, fourth) == (
        ErrorCode.no_games_in_window,
        {"team": "a", "window": "all", "game_number": 4},
    )
    red = AnswerKey.of("a", "all", part=Part(side=Side.red))
    assert list(_params(dao, red)[1]) == ["team", "window", "side"]
    assert _params(dao, AnswerKey.of("a", "all", opponent="b"))[1]["opponent"] == "b"
    assert _params(dao, AnswerKey.of("a", "all", phase="mid"))[1]["phase"] == "mid"
    assert _params(dao, AnswerKey.of("a", "all"))[1] == {"team": "a", "window": "all"}
