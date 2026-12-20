import json
from pathlib import Path
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Rate, Share
from lol_draft.core.rules import ACCURACY_OF, DRAFT_LISTS, HISTORY_ONLY, SERVED, TEAM_LIST
from lol_draft.dao.profiles import DATA
from lol_draft.schemas.accuracy import AccuracyOut, AccuracyRow
from lol_draft.schemas.enums import AccuracyKind, AccuracyResult, CheckKey, EvalKind, Scope

if TYPE_CHECKING:
    from lol_draft.schemas.evaluation import Evaluation, TestNote

SNAPSHOT = DATA / "accuracy.json"
# the list tests with a plain list to beat; role_first has none
LIST_KINDS = (
    EvalKind.ban_in_list,
    EvalKind.ban_names_gone,
    EvalKind.pick_in_list,
    EvalKind.pick_first,
    EvalKind.next_game_in_list,
    EvalKind.instead_in_list,
)
RESULT = {
    Evidence.repeats: AccuracyResult.holds_up,
    Evidence.history: AccuracyResult.record_only,
    Evidence.estimated: AccuracyResult.record_only,
    Evidence.untested: AccuracyResult.too_few_games,
}


# the lists served say `DRAFT_LISTS` evidence: every latest-season row with a plain list to beat
# must agree, else the evaluation is stale
def served_lists(key: CheckKey, evaluation: Evaluation) -> None:
    rows = [r for r in evaluation.rows if r.key == key]
    latest = [r for r in rows if r.season == rows[-1].season and r.gain is not None] if rows else []
    if wrong := [r for r in latest if r.evidence != DRAFT_LISTS[key]]:
        msg = f"{key} is {wrong[0].evidence} for {wrong[0].kind}, {DRAFT_LISTS[key]} served"
        raise ValueError(msg)


# an answer states the evidence of its test: a database whose evaluation says otherwise is stale
def _served(evaluation: Evaluation) -> list[TestNote]:
    found = {t.key: t for t in evaluation.tests}
    if missing := [key for key in SERVED if key not in found]:
        msg = f"the evaluation has no test {', '.join(missing)}: run `lol-draft evaluate`"
        raise ValueError(msg)
    for key, evidence in SERVED.items():
        if found[key].evidence != evidence:
            msg = f"{key} is {found[key].evidence} in the evaluation, {evidence} served"
            raise ValueError(msg)
    return [found[key] for key in SERVED]


# the team-list test: the latest season's rows that have a team list, each with its interval above 0
def check_team_list(evaluation: Evaluation) -> None:
    rows = [r for r in evaluation.rows if r.team_gain is not None]
    if not rows:
        return
    latest = [r for r in rows if r.season == rows[-1].season]
    held = all(r.team_gain_low is not None and r.team_gain_low > 0 for r in latest)
    evidence = Evidence.repeats if held else Evidence.history
    if evidence != TEAM_LIST:
        msg = f"{CheckKey.draft_team_list} is {evidence} in the evaluation, {TEAM_LIST} served"
        raise ValueError(msg)


def _share(rate: Rate) -> Share:
    return Share(count=rate.x, total=rate.n)


def _row(
    kind: AccuracyKind, evidence: Evidence, ours: Rate | None, guess: Rate | None
) -> AccuracyRow:
    same = ours is not None and guess is not None and ours.n == guess.n
    result = RESULT[evidence]
    return AccuracyRow(
        kind=kind,
        ours=_share(ours) if same and ours else None,
        guess=_share(guess) if same and guess else None,
        better=result == AccuracyResult.holds_up,
        result=result,
    )


# one row per list test: the latest season's plain-list rows of every phase added up
def _list_rows(evaluation: Evaluation) -> list[AccuracyRow]:
    out = []
    for kind in LIST_KINDS:
        rows = [r for r in evaluation.rows if r.kind == kind and r.lists in (Scope.all, None)]
        rows = [r for r in rows if r.season == max((q.season for q in rows), default=0)]
        rows = [r for r in rows if r.league is not None]
        if not rows:
            continue
        evidence = (
            Evidence.repeats
            if all(r.evidence == Evidence.repeats for r in rows)
            else Evidence.history
        )
        ours = Rate(
            x=sum(r.hit.x for r in rows), n=sum(r.hit.n for r in rows), unit=rows[0].hit.unit
        )
        guess = Rate(
            x=sum(r.league.x for r in rows if r.league),
            n=sum(r.league.n for r in rows if r.league),
            unit=ours.unit,
        )
        out.append(_row(AccuracyKind(kind.value), evidence, ours, guess))
    return out


def _note_row(note: TestNote) -> AccuracyRow:
    return _row(ACCURACY_OF[note.key], note.evidence, note.hit, note.league)


def snapshot() -> list[AccuracyRow]:
    return [
        AccuracyRow(
            kind=r["kind"],
            ours=r["ours"],
            guess=r["guess"],
            better=r["result"] == AccuracyResult.holds_up,
            result=r["result"],
        )
        for r in json.loads(Path(SNAPSHOT).read_text())
    ]


# what `lol-draft evaluate` computes stays computed; the snapshot adds the rows only research made
def build(evaluation: Evaluation) -> AccuracyOut:
    for key in DRAFT_LISTS:
        served_lists(key, evaluation)
    check_team_list(evaluation)
    rows = [
        *_list_rows(evaluation),
        *(_note_row(n) for n in _served(evaluation) if n.key in ACCURACY_OF),
    ]
    found = {r.kind for r in rows}
    return AccuracyOut(
        rows=[*rows, *(r for r in snapshot() if r.kind not in found)],
        history_only=list(HISTORY_ONLY),
    )
