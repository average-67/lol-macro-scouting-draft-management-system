from dataclasses import replace

from lol_draft.services.draft.situation import Seat, Situation, took_at


def test_a_situation_has_no_series_bans_by_default_and_copies_by_replace() -> None:
    s = Situation("a", "b", "pick", 1, 7, frozenset({"Ahri"}), {"a": [], "b": []}, {})
    assert s.series_bans == {}
    later = replace(s, seq=8, lineups={"a": {"mid": Seat("p", "Name")}})
    assert (s.seq, later.seq, later.gone) == (7, 8, s.gone)
    assert later.lineups["a"]["mid"].name == "Name"


def test_a_step_repeats_only_when_the_same_team_starts_the_draft_again() -> None:
    previous = [("a", "Ahri"), ("b", "Zed"), ("a", None)]
    assert took_at(previous, "a", 2) == "Zed"
    assert took_at(previous, "b", 2) is None
    assert took_at(previous, "a", 3) is None
    assert took_at(previous, "a", 4) is None
    assert took_at([], "a", 1) is None
