import os
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from lol_draft.dao import build_schema
from lol_draft.dao.build_reads.drafts import Seen, seen
from lol_draft.dao.engine import connect
from lol_draft.ingest import build as ingest_build
from lol_draft.ingest.build import FeedJob, feed_games, ingest
from support.build_db import BuildDb, Side
from support.grid import FakeGrid, FakeTeam, game

if TYPE_CHECKING:
    from pathlib import Path

    import pytest
    from sqlalchemy import Engine

    from lol_draft.ingest.rows import GameRows

PICKS = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
OTHER = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def make(tmp_path: Path, as_of: datetime | None = None) -> Seen:
    a = FakeTeam.of("Alpha", "Atop", "Ajg", "Amid", "Aadc", "LECTest1")
    b = FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path / "grid")
    grid.add(
        "LEC - Spring 2026",
        datetime(2026, 3, 1, tzinfo=UTC),
        game(a, b, PICKS, OTHER, dragons={"blue": 2, "red": 1}),
        game(b, a, OTHER, PICKS, winner="red"),
    )
    grid.add("LEC - Spring 2026", datetime(2026, 3, 8, tzinfo=UTC), game(a, b, PICKS, OTHER))
    grid.write()
    ingest(grid.root, tmp_path / "build.duckdb", workers=1)
    engine = connect(tmp_path / "build.duckdb", read_only=True)
    try:
        with engine.connect() as conn:
            return seen(conn, as_of)
    finally:
        engine.dispose()


def test_builds_four_tables(tmp_path: Path) -> None:
    t = make(tmp_path)
    assert (len(t.games), len(t.draft), len(t.players)) == (3, 60, 30)


def test_roles_placeholder_and_draft_roles(tmp_path: Path) -> None:
    t = make(tmp_path)
    roles = {p["champion"]: p["role"] for p in t.players if p["champion"] in PICKS}
    assert roles == {
        "Aatrox": "top",
        "Vi": "jungle",
        "Ahri": "mid",
        "Jinx": "bot",
        "Nami": "support",
    }
    assert {p["name"] for p in t.players if p["placeholder"]} == {"LECTest1"}
    assert all(a["role"] is not None for a in t.draft if a["kind"] == "pick")
    assert {a["phase"] for a in t.draft if a["seq"] <= 6} == {1}
    assert [a["phase"] for a in t.draft if a["seq"] == 13] == [2, 2, 2]


def test_team_rows(tmp_path: Path) -> None:
    make(tmp_path)
    teams = build_schema.teams.c
    engine = connect(tmp_path / "build.duckdb", read_only=True)
    with engine.connect() as db:
        first = db.execute(
            select(teams.dragons, teams.dragons_total).order_by(teams.started_at).limit(2)
        ).all()
        picks = select(func.count()).where(build_schema.games.c.first_pick_team.is_(None))
        assert db.execute(picks).scalar_one() == 0
    engine.dispose()
    assert sorted(d for d, _ in first) == [1, 2]
    assert [total for _, total in first] == [3, 3]


def test_seen_keeps_only_earlier_games(tmp_path: Path) -> None:
    t = make(tmp_path, as_of=datetime(2026, 3, 1, 0, 30, tzinfo=UTC))
    assert (len(t.games), len(t.draft), len(t.players)) == (1, 20, 10)


def test_seen_excludes_all_games_equal_to_the_as_of_cutoff(tmp_path: Path) -> None:
    db = BuildDb()
    blue = Side("alpha", PICKS)
    red = Side("beta", OTHER)
    db.game(blue, red)
    db.game(red, blue)
    cutoff = datetime(2026, 3, 1, tzinfo=UTC)
    for rows in (db.games, db.draft, db.players, db.teams):
        for row in rows:
            row["started_at"] = cutoff
    build = db.write(tmp_path / "build.duckdb")
    try:
        with build.connect() as conn:
            at_cutoff = seen(conn, cutoff)
            after_cutoff = seen(conn, cutoff + timedelta(microseconds=1))
    finally:
        build.dispose()

    assert (
        len(at_cutoff.games),
        len(at_cutoff.draft),
        len(at_cutoff.players),
    ) == (0, 0, 0)
    assert len(after_cutoff.games) == 2


def test_build_database_mirrors_the_tables(tmp_path: Path) -> None:
    grid = FakeGrid(tmp_path / "grid")
    grid.add(
        "LEC - Spring 2026",
        datetime(2026, 3, 1, tzinfo=UTC),
        game(
            FakeTeam.of("Alpha"),
            FakeTeam.of("Beta"),
            PICKS,
            OTHER,
            control_wards={"blue": (2, 1)},
            kills=[("blue", 240)],
        ),
    )
    grid.write()
    report = ingest(grid.root, tmp_path / "build.duckdb", workers=1)
    assert {k: v for k, v in report.counts.items() if k.startswith("rows:")} == {
        "rows:games": 1,
        "rows:draft": 20,
        "rows:players": 10,
        "rows:teams": 2,
        "rows:names": 2,
        "rows:player_checkpoints": 300,
        "rows:team_checkpoints": 60,
        "rows:kills": 1,
        "rows:level_ups": 20,
        "rows:objective_takes": 0,
        "rows:control_wards": 6,
        "rows:item_trades": 33,
        "rows:items_held": 31,
        "rows:ultimates": 20,
        "rows:inhibitors": 0,
    }
    assert report.counts["games:without_feed"] == 0
    assert report.counts["check:draft_agree"] == 1
    assert report.counts["check:fearless_repeats"] == 0
    assert (tmp_path / "ingest_report.json").is_file()
    engine = connect(tmp_path / "build.duckdb", read_only=True)
    try:
        _check_rows(engine)
    finally:
        engine.dispose()
    # a second ingest replaces the rows instead of adding to them
    again = ingest(grid.root, tmp_path / "build.duckdb", workers=1)
    assert again.counts == report.counts
    # workers read the feeds in their own processes and give the same build
    pooled = tmp_path / "pooled" / "build.duckdb"
    pooled.parent.mkdir()
    assert ingest(grid.root, pooled, workers=2).counts == report.counts


def _check_rows(engine: Engine) -> None:
    with engine.connect() as db:
        for table in build_schema.metadata.sorted_tables:
            sources = db.execute(select(table.c.source).distinct()).scalars().all()
            assert set(sources) <= {"grid"}
        assert db.execute(select(func.count()).select_from(build_schema.draft)).scalar() == 20
        # the spot lists of structs round-trip
        teams = build_schema.teams.c
        spot_columns = ["ward_spots", "kill_spots", "death_spots"]
        stored = db.execute(
            select(teams.team, *(teams[c] for c in spot_columns)).order_by(teams.team)
        ).all()
        assert all(isinstance(spot, dict) for r in stored for spots in r[1:] for spot in spots)
        assert sum(len(r[1]) + len(r[2]) for r in stored) == 4  # 3 wards, 1 kill


def test_players_carry_the_roster_file_position(tmp_path: Path) -> None:
    t = make(tmp_path)
    assert all(p["position"] is not None for p in t.players)
    assert [p["position"] for p in t.players if p["game"] == t.players[0]["game"]] == sorted(
        p["position"] for p in t.players if p["game"] == t.players[0]["game"]
    )
    assert len({p["position"] for p in t.players}) == len(t.players)


def test_a_feed_is_read_again_only_when_it_changes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path / "grid")
    grid.add("LEC - Spring 2026", datetime(2026, 3, 1, tzinfo=UTC), game(a, b, PICKS, OTHER))
    grid.write()
    feed = next((grid.root / "lol").rglob("*.zst"))
    job = FeedJob(feed, tmp_path / "series", "code")
    job.cache.mkdir()
    first = feed_games(job)
    reads: list[Path] = []
    real = ingest_build.parse_feed

    def counted(path: Path) -> list[GameRows]:
        reads.append(path)
        return real(path)

    monkeypatch.setattr(ingest_build, "parse_feed", counted)
    assert feed_games(job) == first
    assert reads == []
    os.utime(feed, ns=(0, feed.stat().st_mtime_ns + 1))  # a new write, as a data drop would make
    assert feed_games(job) == first
    assert reads == [feed]


def test_event_tables(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    full = game(
        a,
        b,
        PICKS,
        OTHER,
        dragons={"blue": 1},
        kills=[("blue", 240)],
        monsters=[("blue", "VoidGrub", 400)],
        towers=[("blue", "red-turret-bot-1", 600)],
        plates=[("blue", "top", 300)],
        control_wards={"blue": (1, 1)},
    )
    short = game(a, b, PICKS, OTHER, minutes=17)
    grid = FakeGrid(tmp_path / "grid")
    grid.add("LEC - Spring 2026", datetime(2026, 3, 1, tzinfo=UTC), full, short)
    grid.write()
    ingest(grid.root, tmp_path / "build.duckdb", workers=1)
    top = a.players[0].pid
    engine = connect(tmp_path / "build.duckdb", read_only=True)
    try:
        with engine.connect() as db:
            checkpoints = db.execute(
                select(build_schema.player_checkpoints).where(
                    build_schema.player_checkpoints.c.player == top
                )
            ).mappings()
            by_game: dict[str, dict[int, dict]] = {}
            for r in checkpoints:
                by_game.setdefault(r["game"], {})[r["minute"]] = dict(r)
            kills = db.execute(select(build_schema.kills)).mappings().all()
            takes = {
                (r.kind, r.variant): r
                for r in db.execute(select(build_schema.objective_takes)).all()
                if r.game == full.gid
            }
            wards = db.execute(
                select(build_schema.control_wards.c.kind, build_schema.control_wards.c.spot_x)
                .where(build_schema.control_wards.c.game == full.gid)
                .order_by(build_schema.control_wards.c.kind)
            ).all()
            leads = (
                db.execute(
                    select(build_schema.team_checkpoints.c.minute).where(
                        build_schema.team_checkpoints.c.game == short.gid,
                        build_schema.team_checkpoints.c.team == a.tid,
                    )
                )
                .scalars()
                .all()
            )
    finally:
        engine.dispose()
    assert sorted(by_game[short.gid]) == list(range(1, 18))
    assert sorted(by_game[full.gid]) == list(range(1, 31))
    assert by_game[full.gid][5]["net_worth"] == 2000
    assert by_game[full.gid][5]["xp"] == 1000
    assert by_game[full.gid][10]["cs"] == 72
    assert by_game[full.gid][30]["net_worth"] == 9500
    assert by_game[full.gid][25]["xp"] is None  # no sample within 6 minutes of it
    assert sorted(leads) == list(range(1, 18))
    assert len(kills) == 1
    assert kills[0]["killer"] == a.players[1].pid
    assert kills[0]["victim"] == b.players[2].pid
    assert kills[0]["assists"] == [a.players[2].pid]
    assert None not in (kills[0]["killer_x"], kills[0]["victim_y"])
    assert set(takes) == {("dragon", "ocean"), ("grubs", None), ("tower", "1"), ("plate", None)}
    assert takes["dragon", "ocean"].player == a.players[1].pid
    assert (takes["tower", "1"].lane, takes["tower", "1"].player) == ("bot", None)
    assert takes["plate", None].lane == "top"
    assert [w.kind for w in wards] == ["bought", "bought", "placed", "placed"]
