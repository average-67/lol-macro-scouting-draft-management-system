import json
from compression import zstd
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from lol_draft.ingest.open_access import (
    OpenAccess,
    OpenRows,
    OpenStates,
    Overlap,
    RolePrior,
    event_parts,
)
from support import open_access

if TYPE_CHECKING:
    from pathlib import Path

LATE = datetime(2100, 1, 1, tzinfo=UTC)
ROLES = ["top", "jungle", "mid", "bot", "support"]
CHAMPIONS = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]


def trained() -> RolePrior:
    prior = RolePrior()
    for _ in range(3):
        for champion, role in zip(CHAMPIONS, ROLES, strict=True):
            prior.add(f"p-{champion}", champion, role)
    return prior


def test_event_parts_split_the_stage() -> None:
    assert event_parts("LEC - Winter 2024 (Regular Season: Week 3)") == (
        "LEC - Winter 2024",
        "Regular Season",
    )
    assert event_parts("MSI 2026") == ("MSI 2026", None)


def test_seating_follows_the_champion_history() -> None:
    mixed = list(reversed(CHAMPIONS))
    seated = trained().seat([(f"new{i}", c) for i, c in enumerate(mixed)])
    assert seated == list(reversed(ROLES))


def test_a_players_own_history_outweighs_the_champion() -> None:
    prior = trained()
    for _ in range(5):
        prior.add("flex", "Vi", "top")
        prior.add("flex2", "Aatrox", "jungle")
    seated = prior.seat(
        [("flex", "Vi"), ("flex2", "Aatrox"), ("a", "Ahri"), ("b", "Jinx"), ("c", "Nami")]
    )
    assert seated[:2] == ["top", "jungle"]


def make_folder(tmp_path: Path) -> Path:
    blue = open_access.team("1", "Alpha", CHAMPIONS, side="blue", won=True)
    red = open_access.team("2", "Beta", CHAMPIONS, side="red", won=False)
    ok = open_access.game("g1", 1, blue, red)
    draw = open_access.game("g2", 2, {**blue, "won": False}, red)
    short = open_access.game("g3", 3, blue, {**red, "players": red["players"][:4]})
    folder = tmp_path / "oa"
    open_access.write(folder, {"s1": ("LEC - Spring 2026 (Regular: Week 1)", [ok, draw, short])})
    state = folder / "state" / "s2.json.zst"
    with zstd.open(state, "wt") as f:
        json.dump({"data": {"seriesState": {"valid": False, "finished": True, "games": [ok]}}}, f)
    return folder


def test_states_keep_finished_games_with_one_winner(tmp_path: Path) -> None:
    found = OpenStates(make_folder(tmp_path)).games()
    assert [g.game["id"] for g in found] == ["g1", "g3"]
    assert (found[0].event, found[0].stage, found[0].winner) == (
        "LEC - Spring 2026",
        "Regular",
        "1",
    )


def test_rows_read_the_state(tmp_path: Path) -> None:
    found = OpenStates(make_folder(tmp_path)).games()
    rows = OpenRows(trained()).build(found)
    game = next(g for g in rows["games"] if g["game"] == "g1")
    assert (game["blue"], game["red"], game["patch"], game["minutes"]) == ("1", "2", "16.1", 30.0)
    assert (game["season"], game["league"], game["first_pick_team"]) == (2026, "LEC", "1")
    assert {r["source"] for t in rows.values() for r in t} == {"open_access"}
    roles = {
        p["champion"]: p["role"] for p in rows["players"] if p["game"] == "g1" and p["team"] == "1"
    }
    assert roles == dict(zip(CHAMPIONS, ROLES, strict=True))
    # a team of four has no seating: no roles are guessed
    assert {p["role"] for p in rows["players"] if p["game"] == "g3" and p["team"] == "2"} == {None}
    assert [a["phase"] for a in rows["draft"] if a["game"] == "g1"][:12] == [1] * 6 + [1] * 6


def test_overlap_counts_what_differs(tmp_path: Path) -> None:
    found = OpenStates(make_folder(tmp_path)).games()
    state = OpenRows(trained()).build(found[:1])
    grid = {
        "games": [{**state["games"][0], "patch": "15.9", "minutes": 31.0}],
        "draft": [{**a, "champion": "Other"} if a["seq"] == 7 else a for a in state["draft"]],
        "players": state["players"],
    }
    found_counts = Overlap(grid).check(state)
    assert (found_counts["games"], found_counts["patch"], found_counts["length"]) == (1, 0, 0)
    assert (found_counts["winner"], found_counts["sides"], found_counts["event"]) == (1, 1, 1)
    assert (found_counts["draft_steps"], found_counts["draft_steps_same"]) == (16, 15)
    assert (found_counts["champions"], found_counts["champions_same"]) == (10, 10)


def test_a_game_without_a_patch_takes_the_one_of_the_nearest_earlier_game(tmp_path: Path) -> None:
    blue = open_access.team("1", "Alpha", CHAMPIONS, side="blue", won=True)
    red = open_access.team("2", "Beta", CHAMPIONS, side="red", won=False)
    held = [("2026-02-01", "16.3"), ("2026-02-20", "16.4"), ("2026-04-01", "16.7")]
    games = [
        {**open_access.game("g1", 1, blue, red), "titleVersion": None},
        {**open_access.game("g2", 2, blue, red), "startedAt": "2026-01-01T10:00:00Z"},
        {
            **open_access.game("g3", 3, blue, red),
            "titleVersion": None,
            "startedAt": "2025-12-01T10:00:00Z",
        },
    ]
    folder = tmp_path / "oa"
    open_access.write(folder, {"s1": ("LEC - Spring 2026 (Regular: Week 1)", games)})
    grid: dict[str, list[dict]] = {t: [] for t in ("names", "players", "draft", "games")}
    grid["games"] = [
        {"game": day, "series": day, "patch": p, "blue": "1", "red": "3"}
        | {"started_at": datetime.fromisoformat(f"{day}T00Z")}
        for day, p in held
    ]
    added = OpenAccess(folder).rows(grid, set()).tables["games"]
    assert {g["game"]: g["patch"] for g in added} == {"g1": "16.4", "g2": "16.1", "g3": None}


def test_only_games_of_a_starter_team_are_added(tmp_path: Path) -> None:
    def match(gid: str, blue: str, red: str) -> dict:
        teams = [
            open_access.team(t, t, CHAMPIONS, side=side, won=side == "blue")
            for t, side in ((blue, "blue"), (red, "red"))
        ]
        return open_access.game(gid, 1, *teams)

    folder, event = tmp_path / "oa", "LEC - Spring 2026"
    games = {"s1": match("g1", "8", "1"), "s2": match("g2", "8", "9")}
    open_access.write(folder, {sid: (event, [g]) for sid, g in games.items()})
    grid: dict[str, list[dict]] = {t: [] for t in ("names", "players", "draft", "games")}
    grid["games"] = [
        {"game": "g0", "series": "s0", "patch": "16.1", "started_at": None, "blue": "1", "red": "2"}
    ]
    tables = OpenAccess(folder).rows(grid, set()).tables
    assert [g["game"] for g in tables["games"]] == ["g1"]
    assert {n["team"] for n in tables["names"]} == {"1", "8"}
    # 8 met a starter team, so its other game is added too, but not for a day after both
    for day, wanted in ((datetime(2020, 1, 1, tzinfo=UTC), ["g1", "g2"]), (LATE, ["g1"])):
        tables = OpenAccess(folder, day).rows(grid, set()).tables
        assert [g["game"] for g in tables["games"]] == wanted
