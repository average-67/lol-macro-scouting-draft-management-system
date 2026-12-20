from lol_draft.core.rules import REPEATS_MIN_GAMES
from lol_draft.schemas.enums import RepeatKind
from lol_draft.services.draft_habits import by_game_number, repeats
from lol_draft.services.rows import TeamGame


def game(
    team: str, number: int, picks: dict[str, str], bans: tuple[str, ...] = (), series: str = "s"
) -> TeamGame:
    return TeamGame(
        game=f"{series}{number}{team}",
        team=team,
        opponent="x",
        event="e",
        season=2026,
        number=number,
        red=False,
        won=True,
        first_pick=True,
        after_loss=False,
        after_win=False,
        locked=set(),
        series=series,
        own={("pick", 1): set(picks.values()), ("ban", 1): set(bans)},
        order={"pick": list(picks.values())},
        player_of={c: p for p, c in picks.items()},
    )


def test_repeats_rank_by_count_and_need_the_minimum_games() -> None:
    mine = [game("a", 1, {"p": "Vi"}, ("Zed",), series=str(i)) for i in range(REPEATS_MIN_GAMES)]
    mine[0] = game("a", 1, {"p": "Ahri"}, ("Zed",), series="0")
    other = [game("b", 1, {"q": "Vi"})]
    out = repeats(mine, other)
    assert [(r.kind, r.champion, r.rate.count) for r in out] == [
        (RepeatKind.ban, "Zed", 8),
        (RepeatKind.pick, "Vi", 7),
        (RepeatKind.first_pick, "Vi", 7),
    ]
    assert (out[1].league.count, out[1].league.total) == (1, 1)
    assert repeats(mine[:-1], other) == []


def test_a_pick_is_new_when_no_lineup_player_played_it_before() -> None:
    mine = [
        game("a", 1, {"p": "Vi", "q": "Nami"}),
        game("a", 2, {"p": "Nami", "q": "Vi"}, series="t"),  # swapped: still played by one
        game("a", 3, {"p": "Ahri", "q": "Vi"}, series="u"),
    ]
    rows = by_game_number(mine)
    assert [r.game_number for r in rows] == [1, 2, 3, 4, 5]
    assert [(r.new_picks.count, r.new_picks.total) for r in rows[:4]] == [
        (2, 2),
        (0, 2),
        (1, 2),
        (0, 0),
    ]
    assert rows[3].games == 0
