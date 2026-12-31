from typing import TYPE_CHECKING

import psycopg
import pytest

from fake_files import CHAMPIONS
from grid_loader.read import champions
from lookout_database import CHECKS, throwaway
from world import World

if TYPE_CHECKING:
    from collections.abc import Iterator

MIXED_PAIRS = """insert into assist_pairs
  select a.game_id, a.player_id, b.player_id, 1 from player_games a
  join player_games b on b.game_id = a.game_id and b.team_id <> a.team_id"""
BREAKS = {
    "games without exactly two teams": "delete from team_games where is_winner",
    "games without a winner": "update team_games set is_winner = false",
    "hackathon games without ten players": "delete from player_games where kills > 0",
    "teams of a game that are not in its match": "update matches set team_1_id = -1",
    "matches with a gap in game numbers": "update games set game_number = 7 where game_number = 1",
    "matches whose status does not fit their games": "delete from games",
    "scores that differ from the games won": (
        "update matches set team_1_score = 9 where status = 'played'"
    ),
    "killers or victims in the wrong team": "update events.kills set killer_team_id = -1",
    "movement in the wrong team": "update events.movement set team_id = -1",
    "hackathon games without movement of ten players": "delete from events.movement",
    "pairs of players in two teams, more than 1 in 1000 "
    "(Renata's ultimate makes enemies help, so a few are right)": MIXED_PAIRS,
    "hackathon games without 20 draft steps": "delete from draft_steps where step_number = 20",
    "picks without their player (hackathon games)": "delete from player_games",
    "hackathon games with missing numbers": "update team_games set barons = null",
    "open access games with numbers they cannot have": "update player_games set item_runes = '{}'",
    "team totals that differ from the events": "update team_games set towers = 11",
    "kills that differ from the kill list": "update player_games set kills = 99",
    "deaths that are not in the kill list, more than 5": "update player_games set deaths = 99",
    "assists that differ from the pairs (hackathon games)": "update player_games set assists = 99",
    "player minutes that go back": """insert into player_minutes (game_id, player_id, minute, xp)
      select game_id, player_id, minute, -100 * minute
      from player_games, generate_series(98, 99) minute""",
    "objectives or movement after the end of the game": (
        "update events.objectives set happened_at = 9999"
    ),
    "players without their champion or kills": "update player_games set kills = null",
}
VIEWS = """select format('%I.%I', schemaname, viewname) from pg_views
  where schemaname in ('public', 'api') order by 1"""


@pytest.fixture(scope="module")
def loaded(server: str, tmp_path_factory: pytest.TempPathFactory) -> Iterator[psycopg.Connection]:
    with throwaway.database(server) as url:
        monkey = pytest.MonkeyPatch()
        monkey.setattr(champions, "newest", lambda: CHAMPIONS)
        World(tmp_path_factory.mktemp("world"), url).load()
        monkey.undo()
        with psycopg.connect(url) as connection:
            yield connection


def _wrong(db: psycopg.Connection) -> set[str]:
    return {name for name, wrong in db.execute(CHECKS.read_bytes()).fetchall() if wrong}


def test_every_check_has_a_break(loaded: psycopg.Connection) -> None:
    assert {name for name, _ in loaded.execute(CHECKS.read_bytes()).fetchall()} == set(BREAKS)


@pytest.mark.parametrize("check", BREAKS)
def test_a_check_finds_what_it_is_for(loaded: psycopg.Connection, check: str) -> None:
    assert _wrong(loaded) == set()
    with loaded.transaction(force_rollback=True):
        loaded.execute("set local session_replication_role = replica")
        assert loaded.execute(BREAKS[check].encode()).rowcount > 0
        assert check in _wrong(loaded)


def test_every_view_answers_over_loaded_matches(loaded: psycopg.Connection) -> None:
    views = [name for (name,) in loaded.execute(VIEWS).fetchall()]
    assert views
    for view in views:
        loaded.execute(f"select * from {view}".encode()).fetchall()
