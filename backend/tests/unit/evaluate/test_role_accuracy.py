from lol_draft.evaluate.markdown import roles
from lol_draft.evaluate.role_accuracy import MIN_OTHER_GAMES, role_accuracy


def _game(game: str, series: str, number: int) -> dict:
    return {"game": game, "series": series, "game_number": number}


def _p(game: str, player: str, champion: str, rule: str | None, vote: str | None) -> dict:
    return {"game": game, "player": player, "champion": champion, "game_role": rule, "role": vote}


def test_series_check_compares_a_player_with_the_previous_game_of_the_series() -> None:
    games = [_game("g1", "s", 1), _game("g2", "s", 2), _game("g3", "s", 3)]
    players = [
        _p("g1", "x", "Ahri", "mid", "mid"),
        _p("g2", "x", "Ahri", "mid", "mid"),
        _p("g3", "x", "Ahri", "top", "mid"),
        _p("g1", "y", "Vi", None, "jungle"),
    ]
    r = role_accuracy(games, players)
    assert (r.series["rule"].agree, r.series["rule"].total) == (1, 2)
    assert (r.series["vote"].agree, r.series["vote"].total) == (2, 2)
    assert (r.coverage.agree, r.coverage.total) == (3, 4)
    assert (r.rule_vs_vote.agree, r.rule_vs_vote.total) == (2, 3)


def test_champion_check_leaves_the_game_out_and_needs_enough_other_games() -> None:
    n = MIN_OTHER_GAMES + 1
    games = [_game(f"g{i}", f"s{i}", 1) for i in range(n)]
    players = [_p(f"g{i}", "x", "Ahri", "mid", "mid") for i in range(n)]
    players[0]["game_role"] = "top"
    players += [_p("g1", "z", "Rare", "mid", "mid")]
    r = role_accuracy(games, players)
    assert (r.champion["rule"].agree, r.champion["rule"].total) == (MIN_OTHER_GAMES, n)
    assert "Rare" not in roles(r)
    assert f"{MIN_OTHER_GAMES}/{n} playergames" in roles(r)


def test_markdown_gives_every_number_with_its_sample() -> None:
    text = roles(role_accuracy([_game("g1", "s", 1)], [_p("g1", "x", "Ahri", "mid", "mid")]))
    assert "1/1 playergames" in text
    assert "0/0 pairs of games" in text


def test_series_check_skips_a_pair_with_a_game_between_without_a_role() -> None:
    games = [_game("g1", "s", 1), _game("g2", "s", 2), _game("g3", "s", 3)]
    players = [
        _p("g1", "x", "Ahri", "mid", "mid"),
        _p("g2", "x", "Ahri", None, None),
        _p("g3", "x", "Ahri", "top", "top"),
    ]
    assert role_accuracy(games, players).series["rule"].total == 0


def test_champion_check_accepts_any_role_tied_for_the_most_common() -> None:
    n = MIN_OTHER_GAMES + 1
    games = [_game(f"g{i}", f"s{i}", 1) for i in range(n)]
    role_votes = ["mid"] * (n // 2 + 1) + ["top"] * (n // 2)  # a mid game sees 5 mid and 5 top
    players = [_p(f"g{i}", "x", "Ahri", role_votes[i], role_votes[i]) for i in range(n)]
    r = role_accuracy(games, players)
    assert (r.champion["rule"].agree, r.champion["rule"].total) == (n // 2 + 1, n)
