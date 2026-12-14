from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Rate
from lol_draft.schemas.enums import CheckKey, EvalKind, FactCode, NoteCode, Unit
from lol_draft.schemas.reference import Evaluation
from lol_draft.services import reference
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from support.build_db import Connect

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _games(x: int, n: int) -> Rate:
    return Rate(x=x, n=n, unit=Unit.games)


# repeats iff the Wilson low of record plus draft is above the Wilson high of the record alone
def test_reference_gate_evidence_rule() -> None:
    record, clear, overlapping = _games(50, 100), _games(80, 100), _games(58, 100)
    assert (record.high, clear.low, overlapping.low) == (0.596, 0.711, 0.482)
    assert reference.evidence_of(record, clear) == Evidence.repeats
    assert reference.evidence_of(record, overlapping) == Evidence.history
    assert reference.evidence_of(record, None) == Evidence.untested
    assert reference.evidence_of(_games(0, 0), clear) == Evidence.history


def test_gate_rows_by_season(connect: Connect) -> None:
    db = BuildDb()
    for season in (2025, 2026):
        for i in range(12):
            db.game(Side("a", A5), Side("b", B5), winner="blue" if i % 3 else "red", season=season)
            db.game(Side("c", B5), Side("b", A5), season=season)
    rows = {r.season: r for r in reference.win_gate(connect(db))}
    assert (rows[2025].evidence, rows[2025].key, rows[2025].kind) == (
        Evidence.untested,
        CheckKey.win_gate,
        EvalKind.win_gate,
    )  # no earlier season to fit on
    assert rows[2025].hit.n == 0
    assert rows[2025].gain is None
    assert rows[2025].league
    assert rows[2025].league.n > 0
    assert rows[2026].evidence != Evidence.untested
    assert rows[2026].league
    assert rows[2026].hit.n == rows[2026].league.n


def test_reference_holds_every_fact_and_note(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", A5), Side("b", B5))
    out = reference.build(connect(db), Evaluation(rows=[], by_step=[]))
    assert [f.code for f in out.league_facts] == list(FactCode)
    assert [n.code for n in out.notes] == list(NoteCode)
    assert [t.key for t in out.tests] == [CheckKey.win_gate, *list(CheckKey)[1:]]
    assert {f.evidence for f in out.league_facts} == {Evidence.history}
    assert out.evaluation == []
    assert out.by_step == []
