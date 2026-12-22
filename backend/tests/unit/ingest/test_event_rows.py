from types import SimpleNamespace

from lol_draft.ingest.event_rows import event_rows
from lol_draft.ingest.rows import Checkpoint


def player(pid: str, champion: str | None) -> SimpleNamespace:
    zero = Checkpoint(5, 0.0, 0.0, None if champion is None else 0.0)
    return SimpleNamespace(player=pid, team="t", champion=champion, checkpoints=[zero])


def test_a_listed_substitute_who_did_not_play_has_no_checkpoints() -> None:
    game = SimpleNamespace(
        game="g",
        players=[player("p1", "Ahri"), player("p2", None)],
        teams=[SimpleNamespace(team="t", gold_lead=[0.0] * 5)],
        kills=[],
        level_ups=[],
        takes=[],
        wards=[],
        trades=[],
        held=[],
        ultimates=[],
        inhibitors=[],
    )
    rows = event_rows([game], {"g"})  # ty: ignore[invalid-argument-type]
    assert [r["player"] for r in rows["player_checkpoints"]] == ["p1"]
    assert rows["team_checkpoints"][0]["cs"] == 0.0  # not None: the substitute is not summed in
