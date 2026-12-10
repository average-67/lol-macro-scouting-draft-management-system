from typing import TYPE_CHECKING

import pytest

from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.dao import app_schema
from lol_draft.dao.answers import AnswerDao
from lol_draft.dao.build_store import write
from lol_draft.dao.engine import connect
from lol_draft.schemas.enums import Feature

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
    assert dao.get("macro", team="a", window="all") == [1]
    assert dao.get("macro", team="a", window="2026") is None
    assert dao.get("macro", team="a", window="all", slice="game:2") == 2
    assert dao.get("macro", team="a", window="all", slice="side:red") is None
    assert dao.get(Feature.reference) == []
    assert dao.below_floor("macro", team="a", window="all", slice="game:3")
    assert not dao.below_floor("macro", team="a", window="all", slice="game:2")
    assert dao.manifest("version") == EXPORT_VERSION
    assert dao.manifest("nope") is None


def test_an_unknown_key_part_is_refused(tmp_path: Path) -> None:
    out = tmp_path / "app.duckdb"
    write({}, out, app_schema.metadata)
    with pytest.raises(TypeError, match="not an answer key"):
        AnswerDao(connect(out, read_only=True)).get("macro", map="x")
