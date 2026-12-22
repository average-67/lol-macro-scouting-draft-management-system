from lol_draft.dao.build_reads.drafts import Seen
from lol_draft.services.draft.counter_rows import rating_rows


def test_rating_rows_ignore_games_without_a_season() -> None:
    seen = Seen(
        games=[
            {
                "game": "g1",
                "winner": "a",
                "league": "LCS",
                "season": None,
                "blue": "a",
                "red": "b",
            }
        ],
        draft=[],
        players=[],
    )

    expected = {"team_rating": [], "rating_fit": [], "champion_record": []}
    assert rating_rows(seen, {}) == expected
