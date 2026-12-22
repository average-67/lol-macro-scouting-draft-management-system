from lol_draft.dao.build_reads.drafts import Seen
from lol_draft.services.draft.replies import ALL, PLAIN, reply_rows, trigger
from support.drafts import OURS, THEIRS, THEM, US, draft


def _seen(events: list[str | None]) -> Seen:
    games = [{"game": f"g{i}", "blue": US, "red": THEM, "event": e} for i, e in enumerate(events)]
    rows = [a for i in range(len(events)) for a in draft(f"g{i}", OURS, THEIRS, ["Zed"])]
    return Seen(games=games, draft=rows, players=[])


def _row(rows: list[dict], **want: object) -> dict:
    (found,) = (r for r in rows if all(r[k] == v for k, v in want.items()))
    return found


def test_the_trigger_is_the_enemy_last_pick_or_the_previous_action() -> None:
    before = [("ban", US, "Zed"), ("pick", US, "Aatrox"), ("pick", THEM, "Gnar"), ("ban", US, None)]
    assert trigger("pick", before, US) == "Gnar"
    assert trigger("pick", before, THEM) == "Aatrox"
    assert trigger("pick", before[:1], US) is None
    assert trigger("action", before, US) is None  # the previous action has no champion
    assert trigger("action", before[:3], US) == "Gnar"
    assert trigger("action", [], US) is None


def test_the_team_list_counts_its_picks_after_the_trigger_in_its_latest_event() -> None:
    rows = reply_rows(_seen(["E1", "E2", "E2", "E2"]), {US: "us", THEM: "them"})
    # R1 and R2 both follow the enemy's first pick; the enemy has no earlier pick for B1
    gnar = _row(rows, event="E2", team="them", rule="pick", trigger=OURS["top"], champion="Gnar")
    assert (gnar["k"], gnar["games"]) == (3, 3)
    assert not [r for r in rows if r["team"] == "them" and r["event"] == "E1"]  # earlier event
    assert _row(rows, event=ALL, team="", rule="pick", trigger=PLAIN, champion="Gnar")["games"] == 8
    assert {r["team"] for r in rows if r["event"] == "E2"} == {"us", "them", ""}


def test_a_game_without_event_counts_for_the_league_of_all_events_only() -> None:
    rows = reply_rows(_seen([None, None]), {US: "us", THEM: "them"})
    assert {r["event"] for r in rows} == {ALL}
