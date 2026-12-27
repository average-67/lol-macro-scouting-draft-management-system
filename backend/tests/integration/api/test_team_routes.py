from datetime import timedelta
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from lol_draft.api.app import create_app
from lol_draft.dao import app_schema
from lol_draft.dao.engine import connect
from lol_draft.schemas.draft_habits import HabitsOut
from lol_draft.schemas.enums import Feature, MapKind
from lol_draft.schemas.flags import FlagsOut
from lol_draft.schemas.matchup import MatchupOut
from lol_draft.schemas.players import PlayersOut
from lol_draft.services import sheet as sheet_service
from support.grid import A5, B5, START, exported_app, game, two_team_league

if TYPE_CHECKING:
    from pathlib import Path

A, B = "alpha-esports", "beta"
FEATURES = ["players", "habits", "objectives", "economy"]


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    grid = two_team_league(tmp_path_factory.mktemp("team"))
    return TestClient(create_app(exported_app(grid)))


@pytest.mark.parametrize(
    "path", [*FEATURES, *(f"maps/{k}" for k in MapKind)], ids=lambda p: p.replace("/", "-")
)
def test_every_feature_answers_in_every_window(client: TestClient, path: str) -> None:
    for window in (None, "patches-16.1-16.1", "all", "2026", "lec-spring-2026"):
        r = client.get(f"/api/teams/{A}/{path}", params={"window": window} if window else {})
        assert r.status_code == 200, (window, r.text)


def test_a_slice_is_a_stored_variant(client: TestClient) -> None:
    url = f"/api/teams/{A}/habits"

    def counted(**params: str | int) -> int:
        return client.get(url, params=params).json()["record"]["games"]["total"]

    assert counted() == 24
    assert counted(game_number=2) == 12
    assert counted(side="red") == 12
    players = client.get(f"/api/teams/{A}/players", params={"game_number": 1}).json()
    assert {p["played"]["total"] for p in players["players"]} == {12}
    missing = client.get(url, params={"game_number": 3})
    assert (missing.status_code, missing.json()["code"]) == (404, "no_games_in_window")
    assert missing.json()["params"] == {"team": A, "window": "patches-16.1-16.1", "game_number": 3}


def test_the_window_and_games_ignore_the_cut(client: TestClient) -> None:
    url = f"/api/teams/{A}/habits"
    body = client.get(url, params={"game_number": 2}).json()
    assert (body["window"]["key"], body["games"]) == ("patches-16.1-16.1", 24)


def test_one_filter_at_a_time(client: TestClient) -> None:
    r = client.get(f"/api/teams/{A}/habits", params={"game_number": 1, "side": "blue"})
    assert (r.status_code, r.json()["code"]) == (422, "invalid_request")


def test_the_bans_between_two_teams_are_the_matchup_s_alone(client: TestClient) -> None:
    habits = client.get(f"/api/teams/{A}/habits", params={"opponent": B}).json()
    assert not {"target_bans", "bans_aimed", "slots", "phases", "blind"} & habits.keys()
    out = client.get(f"/api/teams/{A}/matchup", params={"opponent": B}).json()
    assert out["team_bans"]
    assert not {"forecast", "mirror_bans", "bans_aimed"} & out.keys()


def test_the_ward_map_has_cells(client: TestClient) -> None:
    wards = client.get(f"/api/teams/{A}/maps/wards").json()
    assert wards["team"]["columns"] == ["cell", "side", "count"]
    # `games` is the header count of the window; the layer divides by its own detail games, and
    # the games of the undercounted months are counted apart
    assert 0 < wards["team_games"] + wards["no_data_games"] <= wards["games"]
    assert client.get(f"/api/teams/{A}/maps/vision").status_code == 422


def test_matchup_requires_opponent(client: TestClient) -> None:
    for path in ("matchup", "sheet"):
        r = client.get(f"/api/teams/{A}/{path}")
        assert (r.status_code, r.json()["code"]) == (422, "invalid_request"), path
        same = client.get(f"/api/teams/{A}/{path}", params={"opponent": A})
        assert (same.status_code, same.json()["code"]) == (422, "same_team")


def test_matchup_is_stored_per_pair_and_window(client: TestClient) -> None:
    for window in (None, "all", "lec-spring-2026"):
        params = {"opponent": B} | ({"window": window} if window else {})
        out = client.get(f"/api/teams/{A}/matchup", params=params).json()
        records = out["strength"]["records"]
        assert {k: r["total"] for k, r in records.items()} == {A: 24, B: 24}
        assert out["strength"]["word"] in {"close", "edge"}
        assert all(b["rate"]["total"] == 24 for b in out["team_bans"])
    other = client.get(f"/api/teams/{B}/matchup", params={"opponent": A}).json()
    assert other["team_bans"] == out["opponent_bans"]


# the sheet is the stored players, habits, matchup and flags answers put together
def test_sheet_uses_only_answers(client: TestClient) -> None:
    params = {"opponent": B, "window": "all"}
    sheet = client.get(f"/api/teams/{A}/sheet", params=params).json()
    players = client.get(f"/api/teams/{A}/players", params={"window": "all"}).json()
    habits = client.get(f"/api/teams/{A}/habits", params={"window": "all"}).json()
    matchup = client.get(f"/api/teams/{A}/matchup", params=params).json()
    flags = client.get(f"/api/teams/{A}/flags", params={"window": "all"}).json()
    composed = sheet_service.compose(
        PlayersOut.model_validate(players),
        HabitsOut.model_validate(habits),
        MatchupOut.model_validate(matchup),
        FlagsOut.model_validate(flags),
    )
    window = {"key": "all", "kind": "all", "season": None, "event": None, "patches": []}
    assert sheet == {**composed.model_dump(mode="json"), "window": window, "games": 24}
    assert set(sheet) == {
        "window",
        "games",
        "players",
        "first_bans",
        "first_picks",
        "team_bans",
        "opponent_bans",
        "flags",
    }
    assert sheet["team_bans"] == matchup["team_bans"]
    assert sheet["first_bans"] == habits["first_bans"]
    assert sheet["first_picks"] == habits["first_picks"]


def test_a_team_with_results_only_has_its_other_flags_and_a_sheet(tmp_path: Path) -> None:
    grid = two_team_league(tmp_path)
    settings = exported_app(grid)
    writer = connect(settings.app_db, read_only=False)
    with writer.begin() as db:
        db.execute(
            delete(app_schema.answers).where(
                app_schema.answers.c.team == A,
                app_schema.answers.c.feature.in_((Feature.objectives, Feature.economy)),
            )
        )
        db.execute(delete(app_schema.answers).where(app_schema.answers.c.team == B))
    writer.dispose()
    client = TestClient(create_app(settings))

    flags = client.get(f"/api/teams/{A}/flags", params={"window": "all"})
    assert flags.status_code == 200
    assert {f["kind"] for f in flags.json()["flags"]}.isdisjoint(
        {"gd15", "vision", "wards_cleared"}
    )
    sheet = client.get(f"/api/teams/{A}/sheet", params={"opponent": B, "window": "all"})
    assert sheet.status_code == 200
    assert sheet.json()["flags"] == flags.json()["flags"]
    assert {t["slug"]: t["detail"] for t in client.get("/api/teams").json()} == {A: False, B: False}

    missing = client.get(f"/api/teams/{B}/flags", params={"window": "all"})
    assert (missing.status_code, missing.json()["code"]) == (404, "no_games_in_window")


def test_lines_put_the_two_ban_lists_of_the_matchup_side_by_side(client: TestClient) -> None:
    params = {"opponent": B, "window": "all"}
    out = client.get(f"/api/teams/{A}/lines", params=params).json()
    pair = client.get(f"/api/teams/{A}/matchup", params=params).json()
    assert [x["champion"] for x in out["target"]] == [x["subject"] for x in pair["team_bans"]]
    assert [x["champion"] for x in out["protect"]] == [x["subject"] for x in pair["opponent_bans"]]
    assert out["target"]
    assert all(
        set(x) == {"champion", "rate", "elsewhere", "in_pool_of", "instead"} for x in out["target"]
    )
    assert (out["window"], out["games"]) == (pair["window"], pair["games"])
    same = client.get(f"/api/teams/{A}/lines", params={"opponent": A})
    assert (same.status_code, same.json()["code"]) == (422, "same_team")


def test_accuracy_is_one_stored_row(client: TestClient) -> None:
    out = client.get("/api/accuracy").json()
    kinds = {r["kind"] for r in out["rows"]}
    assert {"win_gate", "after_win_red", "maps_wards", "ban_line", "head_to_head"} <= kinds
    assert {r["result"] for r in out["rows"]} <= {"holds_up", "record_only", "too_few_games"}
    assert "side_by_game" in out["history_only"]


def test_every_flag_kind_has_an_accuracy_row_that_holds_up(client: TestClient) -> None:
    held = {
        r["kind"] for r in client.get("/api/accuracy").json()["rows"] if r["result"] == "holds_up"
    }
    flags = client.get(f"/api/teams/{A}/flags", params={"window": "all"}).json()["flags"]
    assert flags
    assert {f["kind"] for f in flags} <= held
    rows = {r["kind"]: r["result"] for r in client.get("/api/accuracy").json()["rows"]}
    assert rows["protect"] == rows["ban_line"] == "record_only"
    assert client.get(f"/api/teams/{A}/protect").status_code == 404


def test_a_slice_of_one_game_is_served_and_an_empty_one_is_a_404(tmp_path: Path) -> None:
    grid = two_team_league(tmp_path)
    a, b = grid.series[0].games[0].blue, grid.series[0].games[0].red
    grid.add(
        "LEC - Spring 2026",
        START + timedelta(days=20),
        game(a, b, A5, B5),
        game(b, a, B5, A5),
        game(a, b, A5, B5),
    )
    one = TestClient(create_app(exported_app(grid)))
    url = f"/api/teams/{A}/habits"
    single = one.get(url, params={"game_number": 3})
    assert single.status_code == 200, single.text
    assert one.get(url, params={"game_number": 4}).json()["code"] == "no_games_in_window"
    assert one.get(f"/api/teams/{A}/players", params={"game_number": 3}).status_code == 200
    r2 = one.get(url, params={"game_number": 2})
    assert r2.status_code == 200, r2.text
    gone = one.get("/api/teams/nobody/habits")
    assert gone.json()["code"] == "team_not_found"


def test_the_jungle_start_is_in_objectives_for_the_whole_window_only(client: TestClient) -> None:
    whole = client.get(f"/api/teams/{A}/objectives").json()["jungle"]
    assert whole["team"]["total"] > 0
    assert client.get(f"/api/teams/{A}/objectives", params={"side": "red"}).json()["jungle"] is None
    assert client.get(f"/api/teams/{A}/jungle").status_code == 404


def test_the_fearless_buckets_are_in_the_habits_for_the_whole_window_only(
    client: TestClient,
) -> None:
    url = f"/api/teams/{A}/habits"
    whole = client.get(url).json()["fearless"]
    assert len(whole["champions"][0]["team"]) == 5
    assert client.get(url, params={"side": "red"}).json()["fearless"] is None
    assert client.get(f"/api/teams/{A}/fearless").status_code == 404
