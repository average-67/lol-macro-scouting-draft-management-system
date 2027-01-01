from datetime import timedelta
from typing import TYPE_CHECKING, Any

from lol_draft.core.numbers.evidence import Evidence
from lol_draft.core.numbers.traits import SPECS
from lol_draft.core.windows import ALL
from lol_draft.evaluate.draft.protect import Protect, protect_cells
from lol_draft.evaluate.habits.flags import Flags, flag_cells
from lol_draft.evaluate.habits.shrink import _season
from lol_draft.evaluate.players.builds import ultimates_over_champion
from lol_draft.evaluate.players.traits import Players
from lol_draft.schemas.enums import CheckKey, TraitKey
from lol_draft.services.matches.rows import team_games
from support.world import START, Side, World

if TYPE_CHECKING:
    from support.world import Open

A5 = ["Zed", "Yi", "Xin", "Wu", "Vi"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def test_protect_scores_game_ones_after_eight_games_of_history(store: Open) -> None:
    db = World()
    for i in range(12):
        db.game(Side("a", A5), Side("b", B5, bans=["Vi"] if i >= 8 else []), series=f"s{i}")
    build = store(db)
    cells = protect_cells(team_games(build, ALL))
    banned = sum(c[0] for c in cells[2026].values())
    lists = sum(c[1] for c in cells[2026].values())
    assert (banned, lists) == (4, 24)
    assert Protect().note(build).evidence == Evidence.untested


def test_flags_are_scored_on_the_next_event_against_the_other_teams(store: Open) -> None:
    db = World()
    for i in range(8):
        db.game(Side("a", A5, bans=["Zed"]), Side("b", B5), event="E1", series=f"e1-{i}")
    for i in range(6):
        db.game(Side("a", A5, bans=["Zed"]), Side("b", B5), event="E2", series=f"e2-{i}")
    build = store(db)
    cells, teams = flag_cells(team_games(build, ALL))
    assert teams == {"a"}
    lines = list(cells[2026].values())
    assert [(c[0], c[1], c[2], c[3]) for c in lines] == [(1, 1, 0.0, 1)] * 6
    assert Flags().note(build).key == CheckKey.ban_flags


def test_every_trait_has_a_test_and_a_spec(store: Open) -> None:
    db = World()
    for i in range(3):
        db.game(Side("a", A5), Side("b", B5), series=f"s{i}")
    notes = Players().run(store(db))
    assert {CheckKey(f"trait_{s.key}") for s in SPECS} <= {n.key for n in notes}
    assert {n.evidence for n in notes} == {Evidence.untested}
    assert {s.key for s in SPECS} == set(TraitKey)


def test_flags_ignore_games_of_an_earlier_event_played_after_the_next_one_began(
    store: Open,
) -> None:
    db = World()
    late = START + timedelta(days=30)
    for i in range(8):
        bans = ["Zed"] if i == 0 else []
        db.game(Side("a", A5, bans=bans), Side("b", B5), event="E1", when=START + timedelta(days=i))
    for i in range(6):
        db.game(Side("a", A5), Side("b", B5), event="E2", when=late + timedelta(days=i))
        db.game(
            Side("a", A5, bans=["Zed"]),
            Side("b", B5),
            event="E1",
            when=late + timedelta(days=i, hours=1),
        )
    cells, teams = flag_cells(team_games(store(db), ALL))
    assert (cells, teams) == ({}, set())


def test_games_that_start_together_are_no_history_for_each_other(store: Open) -> None:
    db = World()
    for i in range(7):
        db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=i))
    for _ in range(2):
        db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=9))
    rows = team_games(store(db), ALL)
    assert protect_cells(rows) == {}
    assert _season(rows, (80,)) == {}


def test_an_ultimate_count_is_read_against_the_champions_earlier_players_only() -> None:
    def rows(player: str, used: int, games: range) -> list[dict[str, Any]]:
        return [
            {
                "game": i,
                "started_at": i,
                "player": player,
                "champion": "Ahri",
                "ultimates": used,
            }
            for i in games
        ]

    over = ultimates_over_champion([*rows("b", 6, range(8)), *rows("a", 9, range(8, 10))])
    assert over == {(8, "a"): 3.0, (9, "a"): 3.0}
