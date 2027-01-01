from dataclasses import replace
from typing import TYPE_CHECKING, LiteralString

import psycopg
import pytest

from fake_files import FakeMatch, day
from grid_loader import update
from grid_loader.database import log
from grid_loader.database import write as writer
from grid_loader.database.connection import LOCK, BusyError
from grid_loader.database.known import EmptyDatabaseError
from grid_loader.database.log import RefusedError
from grid_loader.database.write import CheckFailedError
from grid_loader.settings import Folders
from world import BLUE, GREEN, RED, World, content, last_log, one

if TYPE_CHECKING:
    from pathlib import Path

MANY = 25


@pytest.fixture
def world(tmp_path: Path, url: str) -> World:
    return World(tmp_path, url)


def _numbers(world: World) -> tuple[int, int, int, int]:
    done = world.load()
    return done.added, done.changed, done.removed, done.unchanged


def _many() -> list[FakeMatch]:
    return [
        FakeMatch(f"n{i:02}", BLUE, GREEN, day(4, 1 + i), winners=("blue",)) for i in range(MANY)
    ]


def test_a_full_load_fills_every_table_and_the_next_one_writes_nothing(
    world: World, db: psycopg.Connection
) -> None:
    assert _numbers(world) == (6, 0, 0, 0)
    before = content(db)
    empty = {name for name, rows in before.items() if not rows}
    assert empty <= {"public.evaluations", "public.evaluation_runs"}, empty
    assert _numbers(world) == (0, 0, 0, 6)
    assert content(db) == before
    assert one(db, "select count(*) from data_loading.load_log_matches") == (6,)


def test_the_numbers_of_a_hackathon_game(world: World, db: psycopg.Connection) -> None:
    world.load()
    game = "(select min(g.id) from games g join matches m on m.id = match_id where best_of = 3)"
    kill = one(
        db,
        "select happened_at, k.name, v.name, respawn_seconds, cardinality(assister_ids) "
        "from events.kills e join players k on k.id = killer_id join players v on v.id = victim_id "
        f"where game_id = {game}",
    )
    assert kill == (300, "Blue2", "Red2", 12, 1)
    roles = db.execute(
        "select role::text from player_games join teams t on t.id = team_id "
        f"join players p on p.id = player_id where game_id = {game} and t.name = 'Blue' "
        "order by p.name"
    ).fetchall()
    assert [role for (role,) in roles] == ["top", "jungle", "mid", "bot", "support"]
    kinds = db.execute(
        f"select kind::text, count(*) from events.objectives where game_id = {game} group by 1"
    )
    assert dict(kinds.fetchall()) == {"dragon": 1, "tower": 3, "inhibitor": 1}
    wards = db.execute(f"select action::text from events.control_wards where game_id = {game}")
    assert sorted(action for (action,) in wards) == ["bought", "placed"]
    assert one(db, f"select count(*) from events.ultimates where game_id = {game}") == (2,)
    assert one(db, f"select happened_at, ended_at from events.buffs where game_id = {game}") == (
        700,
        800,
    )


def test_matches_without_games_say_why(world: World, db: psycopg.Connection) -> None:
    world.load()
    found = db.execute(
        "select status::text, excluded_reason::text, count(*) from matches group by 1, 2"
    ).fetchall()
    assert set(found) == {
        ("played", None, 4),
        ("planned", None, 1),
        ("excluded", "marked as wrong by GRID", 1),
    }


def test_a_planned_match_that_was_played_keeps_its_number(
    world: World, db: psycopg.Connection
) -> None:
    world.load()
    (planned,) = one(db, "select id from matches where status = 'planned'")
    world.listed_at = day(6, 7)
    assert _numbers(world) == (0, 1, 0, 5)
    assert one(db, "select status::text from matches where id = %s", planned) == ("played",)


def test_only_a_changed_match_is_written_again(world: World, db: psycopg.Connection) -> None:
    world.load()
    before = content(db)
    db.execute(
        "update player_games set kills = 99 where game_id = (select min(id) from games);"
        "update data_loading.match_hashes set content_hash = 'old' where match_id = "
        "(select match_id from games order by id limit 1)"
    )
    assert content(db) != before
    assert _numbers(world) == (0, 1, 0, 5)
    assert content(db) == before


@pytest.mark.parametrize("name", ["players", "teams"])
def test_a_page_address_can_go_from_one_row_to_another(
    world: World, db: psycopg.Connection, name: LiteralString
) -> None:
    world.load()
    before = content(db)
    db.execute(
        f"create temp table saved as select * from {name} order by id limit 1;"
        f"update {name} set slug = 'another', name = 'another' where id = (select id from saved);"
        "update saved set id = 999;"
        f"insert into {name} select * from saved"
    )
    assert content(db) != before
    world.load()
    assert content(db) == before


def test_a_large_change_needs_a_reason(world: World, db: psycopg.Connection) -> None:
    world.open_access = _many()
    world.load()
    before = content(db)
    world.open_access = world.open_access[: MANY // 2]
    with pytest.raises(RefusedError, match="would be removed"):
        world.load()
    assert content(db) == before
    assert last_log(db)[0] == "refused"
    world.open_access = _many()
    db.execute("update data_loading.match_hashes set content_hash = 'old'")
    with pytest.raises(RefusedError, match="although the rules did not"):
        world.load()
    changes = world.load(accept="a test")
    assert changes.changed == MANY + 2
    assert content(db) == before
    assert last_log(db) == ("completed", "a test")


def test_older_files_than_the_database_are_refused(world: World) -> None:
    world.load()
    world.listed_at = day(5, 30)
    with pytest.raises(RefusedError, match="newer than the match files"):
        world.load()


def test_a_failed_check_saves_nothing(
    world: World, db: psycopg.Connection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    broken = tmp_path / "checks.sql"
    broken.write_text("select 'always wrong', 1")
    monkeypatch.setattr(writer, "CHECKS", broken)
    with pytest.raises(CheckFailedError, match="always wrong"):
        world.load()
    assert one(db, "select count(*) from matches") == (0,)
    assert last_log(db) == ("failed", "a check failed: always wrong: 1")


def test_an_empty_database_fills_from_the_hackathon_files_alone(
    world: World, db: psycopg.Connection
) -> None:
    alone = Folders.checked(world.folders().hackathon, world.folder / "nothing")
    assert update.load(world.url, alone).added == len(world.hackathon)
    assert one(db, "select count(*) from games where not has_timeline") == (0,)
    assert update.load(world.url, alone).added == 0


def test_the_hackathon_files_alone_never_remove_the_other_matches(world: World) -> None:
    world.load()
    alone = Folders.checked(world.folders().hackathon, world.folder / "nothing")
    with pytest.raises(RefusedError, match="newer than the match files"):
        update.load(world.url, alone)


def test_a_change_in_any_rule_file_is_a_new_version(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    rule = tmp_path / log.RULES[0] / "sources/hackathon.py"
    rule.parent.mkdir(parents=True)
    monkeypatch.setattr(log, "PACKAGE", tmp_path)
    monkeypatch.setattr(log, "RULES", log.RULES[:1])
    rule.write_text("one")
    before = log.code_version()
    rule.write_text("two")
    assert log.code_version() != before


def test_a_plan_writes_nothing(world: World, db: psycopg.Connection) -> None:
    assert update.plan(world.url, world.folders()).added == 6
    assert one(db, "select count(*) from matches") == (0,)
    assert one(db, "select count(*) from data_loading.load_logs") == (0,)


def test_two_updates_do_not_run_at_once(world: World, db: psycopg.Connection) -> None:
    db.execute("select pg_advisory_lock(%s)", (LOCK,))
    with pytest.raises(BusyError):
        world.load()


def test_an_update_that_was_killed_is_marked(world: World, db: psycopg.Connection) -> None:
    world.load()
    db.execute("insert into data_loading.load_logs (kind, code_version) values ('full', 'x')")
    world.load()
    status, message = one(
        db, "select status::text, message from data_loading.load_logs where code_version = 'x'"
    )
    assert status == "failed"
    assert "stopped half way" in message


def test_a_database_without_its_numbers_is_not_touched(
    world: World, db: psycopg.Connection
) -> None:
    world.load()
    db.execute("delete from data_loading.grid_ids")
    with pytest.raises(EmptyDatabaseError):
        world.load()


def test_a_new_league_and_an_unknown_champion_are_told(
    world: World, db: psycopg.Connection
) -> None:
    world.open_access.append(
        FakeMatch("o9", BLUE, RED, day(4, 20), event="Moon League - Spring 2026")
    )
    world.load()
    assert "NEW LEAGUE: Moon League" in last_log(db)[1]
    assert one(
        db,
        "select tier from tournaments t join leagues l on l.id = league_id "
        "where l.name = 'Moon League'",
    ) == (None,)


def test_an_older_match_gets_the_patch_of_the_one_before(
    world: World, db: psycopg.Connection
) -> None:
    world.open_access[0] = replace(world.open_access[0], patch=None)
    world.load()
    assert one(db, "select count(*) from games where patch_id is null") == (0,)
