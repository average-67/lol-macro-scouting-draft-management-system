from collections import Counter

from lol_draft.core.numbers.evidence import Share
from lol_draft.dao.reads.drafts import Seen
from lol_draft.services.draft.replies import EVERY, Book, after_list, reply_rows, trigger
from support.drafts import OURS, THEIRS, THEM, US, draft


def _seen(events: list[str]) -> Seen:
    games = [{"game": i, "blue": US, "red": THEM, "event": e} for i, e in enumerate(events)]
    rows = [a for i in range(len(events)) for a in draft(i, OURS, THEIRS, ["Zed"])]
    return Seen(games=games, draft=rows, players=[])


def _row(rows: list[dict], **want: object) -> dict:
    (found,) = (r for r in rows if all(r[k] == v for k, v in want.items()))
    return found


def test_the_trigger_is_the_enemy_last_pick_or_the_previous_action() -> None:
    before = [("ban", US, "Zed"), ("pick", US, "Aatrox"), ("pick", THEM, "Gnar"), ("ban", US, None)]
    assert trigger("pick", before, US) == "Gnar"
    assert trigger("pick", before, THEM) == "Aatrox"
    assert trigger("pick", before[:1], US) is None
    assert trigger("action", before, US) is None
    assert trigger("action", before[:3], US) == "Gnar"
    assert trigger("action", [], US) is None


def test_every_reply_of_both_teams_is_counted_after_its_trigger() -> None:
    rows = reply_rows(_seen(["E1", "E2", "E2", "E2"]))
    gnar = _row(rows, rule="pick", trigger=OURS["top"], champion="Gnar")
    assert (gnar["k"], gnar["games"]) == (4, 4)
    assert _row(rows, rule="pick", trigger=EVERY, champion="Gnar")["games"] == 8


def test_what_all_teams_reply_moves_a_likely_champion_up() -> None:
    book = Book()
    book.held["pick", "Gnar"] = Counter(Jax=90, Ornn=10), 100
    book.held["pick", EVERY] = Counter(Jax=100, Ornn=900), 1000
    before = [("pick", THEM, "Gnar")]
    likely = {"Ornn": 0.5, "Jax": 0.4}
    after = after_list(book, likely, US, "pick", before)
    assert [(a.champion, a.rate) for a in after] == [
        ("Jax", Share(count=90, total=100)),
        ("Ornn", Share(count=10, total=100)),
    ]
    plain = after_list(Book(), likely, US, "pick", before)
    assert [a.champion for a in plain] == ["Ornn", "Jax"]
