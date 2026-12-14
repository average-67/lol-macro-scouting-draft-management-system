from lol_draft.services.draft.next_game import next_game, open_picks
from support.drafts import counts


def test_open_picks_ranks_the_players_champions_and_skips_the_gone() -> None:
    c = counts()
    assert open_picks(c, "us-top", "top", set())[0] == "Aatrox"
    assert "Aatrox" not in open_picks(c, "us-top", "top", {"Aatrox"})
    assert len(open_picks(c, "us-top", "top", set(), size=1)) == 1


def test_next_game_has_one_entry_per_seat_in_role_order() -> None:
    found = next_game(counts(), {"mid": "us-mid", "top": "us-top"}, set())
    assert [(p.role, p.player) for p in found] == [("top", "us-top"), ("mid", "us-mid")]
