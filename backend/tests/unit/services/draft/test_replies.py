from lol_draft.core.draft import ROLES
from lol_draft.services.draft.counter_rows import counter_rows
from lol_draft.services.draft.counts import Counts
from support.drafts import OURS, THEIRS, THEM, US, draft, lineup


def _rows(c: Counts) -> list[dict]:
    return counter_rows(c, {US: US, THEM: THEM}, {})["pick_reply"]


def _shield(top: str) -> dict[str, str]:
    return dict(zip(ROLES, [top, *list(OURS.values())[1:]], strict=True))


def test_a_pick_is_counted_as_the_reply_to_the_enemy_pick_before_it() -> None:
    c = Counts()
    for i in range(3):
        c.add(draft(f"g{i}", OURS, THEIRS, ["Zed"]), lineup())
    rows = {(r["team"], r["trigger_champion"], r["champion"]): r for r in _rows(c)}
    # the first pick is nobody's reply; the second team answers it with its first pick
    answer = rows[THEM, OURS["top"], THEIRS["top"]]
    assert (answer["trigger_kind"], answer["k"], answer["games"]) == ("pick", 3, 3)
    assert all(
        r["trigger_kind"] != "pick" or r["trigger_champion"] != r["champion"] for r in rows.values()
    )


def test_a_ban_of_a_champion_of_the_team_is_answered_by_the_pick_in_its_role() -> None:
    c = Counts()
    for i in range(2):
        c.add(draft(f"g{i}", OURS, THEIRS, ["Zed"]), lineup())
    for i in range(2, 4):
        c.add(draft(f"g{i}", _shield("Gwen"), THEIRS, ["Aatrox"]), lineup())
    shield = [r for r in _rows(c) if r["trigger_kind"] == "ban" and r["team"] == US]
    assert [(r["trigger_champion"], r["champion"], r["k"], r["games"]) for r in shield] == [
        ("Aatrox", "Gwen", 2, 2)
    ]


def test_a_reply_seen_once_is_not_stored() -> None:
    c = Counts()
    c.add(draft("g0", OURS, THEIRS, ["Zed"]), lineup())
    c.add(draft("g1", OURS, THEIRS, ["Zed"]), lineup())
    c.add(draft("g2", OURS, {**THEIRS, "top": "Camille"}, ["Zed"]), lineup())
    assert all(r["k"] >= 2 for r in _rows(c))
