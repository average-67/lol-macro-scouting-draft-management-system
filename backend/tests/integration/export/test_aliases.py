from dataclasses import replace
from typing import TYPE_CHECKING

from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.core.settings import Settings
from lol_draft.export.answer_rows import filters
from lol_draft.export.build import run
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

    from lol_draft.schemas.catalog import Filters

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _filters(tmp_path: Path, patches: list[tuple[str, str, int]]) -> Filters:
    db = BuildDb()
    for patch, event, n in patches:
        for _ in range(n):
            db.game(Side("a", A5), Side("b", B5), event=event, season=2026)
            db.games[-1]["patch"] = patch
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            return filters(conn, "a")
    finally:
        engine.dispose()


def test_a_window_lists_the_other_keys_that_name_the_same_games(tmp_path: Path) -> None:
    found = _filters(tmp_path, [("16.1", "Cup", 12), ("16.2", "Cup", 12), ("16.3", "Cup", 12)])
    also = {w.value: w.also for w in found.windows}

    assert also["2026~patches-16.1-16.2"] == ["cup~patches-16.1-16.2", "patches-16.1-16.2"]


def test_a_base_window_lists_the_range_keys_with_its_games(tmp_path: Path) -> None:
    found = _filters(tmp_path, [("16.1", "Cup", 12), ("16.2", "Cup", 12)])
    also = {w.value: w.also for w in found.windows}

    # both patches are every game: the season, the event and "all" are one set
    assert "2026~patches-16.1-16.2" in also["all"]
    assert "patches-16.1-16.2" in also["all"]


def test_a_window_with_no_other_name_has_an_empty_also(tmp_path: Path) -> None:
    found = _filters(tmp_path, [("16.1", "Cup", 12), ("16.2", "Cup", 12)])

    assert {w.value: w.also for w in found.windows if w.value == "2026"} == {"2026": []}


# b goes on to a third patch, so the patches a's meta window counts are only another name of b's own
# season range
def test_an_opponent_with_the_same_games_under_another_key_keeps_its_matchup(
    tmp_path: Path,
) -> None:
    db = BuildDb()
    for patch, rival, n in [("16.1", "a", 12), ("16.2", "a", 12), ("16.3", "c", 40)]:
        for _ in range(n):
            db.game(Side(rival, A5), Side("b", B5), event="Cup", season=2026)
            db.games[-1]["patch"] = patch
    db.names.update({"a": "Alpha", "b": "Beta", "c": "Gamma"})
    build, out = db.write(tmp_path / "build.duckdb"), tmp_path / "app.duckdb"
    try:
        run(build, out)
    finally:
        build.dispose()
    client = TestClient(create_app(replace(Settings.from_env(), app_db=out)))
    mine = client.get("/api/teams/alpha/filters").json()
    window = mine["window"]["key"]
    assert (
        client.get("/api/teams/beta/filters", params={"window": window}).json()["window"]["key"]
        == f"2026~{window}"
    )
    assert mine["opponents"] == [{"value": "beta", "games": 12}]

    found = client.get("/api/teams/alpha/matchup", params={"opponent": "beta"})

    assert found.status_code == 200, found.text
    assert found.json()["window"]["key"] == window
