from typing import TYPE_CHECKING

from lol_draft.services import rows
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from support.build_db import Connect

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _db() -> BuildDb:
    db = BuildDb()
    for patch, event, season in [
        ("15.24", "Cup A", 2025),
        ("16.1", "Cup B", 2026),
        ("16.2", "Cup B", 2026),
        ("16.2", "Cup C", 2026),
        ("16.3", "Cup C", 2026),
    ]:
        db.game(Side("a", A5), Side("b", B5), event=event, season=season)
        db.games[-1]["patch"] = patch
    return db


def _count(connect: Connect, window: str) -> int:
    conn = connect(_db())
    return len({r.game for r in rows.team_games(conn, window)})


def test_a_range_alone_reads_every_season(connect: Connect) -> None:
    assert _count(connect, "patches-15.24-16.1") == 2


def test_a_season_range_stays_in_the_season(connect: Connect) -> None:
    assert _count(connect, "2026~patches-15.24-16.2") == 3


def test_an_event_range_stays_in_the_event(connect: Connect) -> None:
    assert _count(connect, "cup-c~patches-16.2-16.3") == 2
    assert _count(connect, "cup-b~patches-16.2-16.3") == 1


# last-N: the team's latest N games; the league baseline is the latest season they fall in, with
# the team's own games outside the N left out
def test_last_n_is_the_teams_latest_games_in_their_latest_season(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(6):
        db.game(Side("a", A5), Side("b", B5), event="Cup", season=2026)
    for _ in range(3):
        db.game(Side("c", A5), Side("d", B5), event="Cup", season=2026)
    ids = [g["game"] for g in db.games[:6]]
    got = rows.team_games(connect(db), "last-5@a")

    assert {r.game for r in got if r.team == "a"} == set(ids[1:])
    # the other teams' games stay as the league baseline; a's older games and their opponents go
    assert {r.team for r in got} == {"a", "b", "c", "d"}
    assert {r.game for r in got if r.team == "b"} == set(ids[1:])


# Junie review: the latest N games may span two seasons; all N stay, the baseline is the later one
def test_last_n_across_two_seasons_keeps_all_n_games(connect: Connect) -> None:
    db = BuildDb()
    for season in (2025, 2025, 2026, 2026, 2026, 2026):
        db.game(Side("a", A5), Side("b", B5), event=f"Cup {season}", season=season)
    ids = [g["game"] for g in db.games]
    got = rows.team_games(connect(db), "last-5@a")

    assert {r.game for r in got if r.team == "a"} == set(ids[1:])


# a pair window: each team's latest N games and nothing else, no league baseline
def test_last_n_of_two_teams_holds_only_their_latest_games(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(4):
        db.game(Side("a", A5), Side("c", B5), event="Cup", season=2026)
    for _ in range(4):
        db.game(Side("b", A5), Side("d", B5), event="Cup", season=2026)
    db.game(Side("e", A5), Side("f", B5), event="Cup", season=2026)
    ids = [g["game"] for g in db.games]
    got = rows.team_games(connect(db), "last-5@a@b")

    assert {r.game for r in got} == set(ids[:8])
    assert {r.game for r in got if r.team == "a"} == set(ids[:4])
