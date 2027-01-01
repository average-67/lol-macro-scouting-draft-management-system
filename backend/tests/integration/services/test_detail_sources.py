from typing import TYPE_CHECKING

from lol_draft.core.numbers.part import WHOLE
from lol_draft.dao.reads.results import results
from lol_draft.dao.reads.seats import detail_team_rows, team_rows
from lol_draft.schemas.enums import FirstThing, MapKind
from lol_draft.services.game import economy, jungle, maps, objectives
from lol_draft.services.matches import history
from lol_draft.services.players import players
from support.world import Side, World

if TYPE_CHECKING:
    from support.world import Open

GRID_GAMES, OA_GAMES = 6, 4
KEEP = {"game", "team", "side", "minutes", "started_at", "win", "detail"}
PLAYER_KEEP = {"game", "team", "player", "name", "champion", "started_at", "win", "placeholder"}
PLAYER_KEEP |= {"role", "detail", "kills", "deaths", "assists", "team_kills"}


def _result_only(db: World, first: int) -> None:
    ids = set(range(first + 1, len(db.games) + 1))
    for table in (db.games, db.draft, db.teams, db.players):
        for r in table:
            if r["game"] in ids:
                r["detail"] = False
    for r in db.teams:
        if r["game"] in ids:
            r.update({k: None for k in r if k not in KEEP})
    for r in db.players:
        if r["game"] in ids:
            r.update({k: None for k in r if k not in PLAYER_KEEP})
    for table in (db.gold_leads, db.takes, db.wards, db.spots):
        table[:] = [r for r in table if r["game"] not in ids]


def world() -> World:
    db = World()
    for _ in range(GRID_GAMES):
        db.game(
            Side(
                "c9",
                list("ABCDE"),
                towers=["top1:600"],
                kills=[(0.5, 0.5)],
                extra={"first_herald": True, "first_grubs": True},
            ),
            Side("tl", list("FGHIJ")),
        )
    for _ in range(OA_GAMES):
        db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")))
    _result_only(db, GRID_GAMES)
    return db


def test_a_result_only_game_counts_in_the_record_and_in_no_detail_total(store: Open) -> None:
    conn = store(world())
    assert len(results(conn)) == GRID_GAMES + OA_GAMES
    assert len(team_rows(conn, "2026")) == 2 * (GRID_GAMES + OA_GAMES)
    assert len(detail_team_rows(conn, "2026")) == 2 * GRID_GAMES

    obj = objectives.build(conn, "c9", "2026")
    assert obj is not None
    assert obj.first_turret.took.total == GRID_GAMES
    assert obj.turrets[0].took.total == obj.turrets[0].lost.total == GRID_GAMES
    for take in obj.first_takes:
        assert take.took.total == GRID_GAMES
    assert obj.vision.games.total == obj.wards_cleared.games.total == GRID_GAMES
    dragons = next(t for t in obj.first_takes if t.first == FirstThing.dragon)
    assert (dragons.took.count, dragons.took.total) == (GRID_GAMES, GRID_GAMES)

    eco = economy.build(conn, "c9", "2026")
    assert eco is not None
    assert eco.gd15 is not None
    assert eco.gd15.games.total == eco.gd15.ahead_in.total == GRID_GAMES
    assert eco.control_wards is not None
    assert eco.control_wards.games.total == GRID_GAMES
    assert eco.outer_plates is not None
    assert eco.outer_plates.games.total == GRID_GAMES
    assert all(s.games.total == GRID_GAMES for s in eco.ladder)
    assert all(p.games == GRID_GAMES for p in eco.players)

    wards = maps.build(conn, "c9", "2026", MapKind.kills)
    assert wards is not None
    assert (wards.team_games, wards.league_games) == (GRID_GAMES, 2 * GRID_GAMES)


def test_jungle_and_player_traits_count_games_with_detail_only(store: Open) -> None:
    db = world()
    for _ in range(GRID_GAMES):
        db.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")))
    conn = store(db)
    found = jungle.build(conn, "c9", "2026")
    assert found is not None
    assert found.team.total == GRID_GAMES
    out = players.build(conn, "c9", "2026", WHOLE)
    traits = [t for p in out.players for t in p.traits]
    assert traits
    assert all(t.played.total == GRID_GAMES for t in traits)


def test_the_early_goals_before_a_game_skip_result_only_games(store: Open) -> None:
    conn = store(world())
    early = history._early(conn, "c9", "2026")  # noqa: SLF001
    assert len(early) == GRID_GAMES
    assert max(g.before.total for goals in early.values() for g in goals) <= history.LAST


def test_a_window_with_no_detail_game_has_no_detail_answer(store: Open) -> None:
    db = World()
    for _ in range(3):
        db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")))
    _result_only(db, 0)
    conn = store(db)
    assert objectives.build(conn, "c9", "2026") is None
    assert economy.build(conn, "c9", "2026") is None
    assert maps.build(conn, "c9", "2026", MapKind.kills) is None
    assert len(results(conn)) == 3
