from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.rules import (
    ACCURACY_OF,
    CHECKS,
    DRAFT_LISTS,
    RECORDS,
    SERVED,
    TEAM_LIST,
)
from lol_draft.schemas.checks.accuracy import AccuracyOut, AccuracyRow, StepOutcome
from lol_draft.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    AccuracyUse,
    CheckKey,
    EvalKind,
    MissReason,
    SampleUnit,
    Scope,
    StepKind,
)

if TYPE_CHECKING:
    from lol_draft.schemas.checks.evaluation import Evaluation, TestNote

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
    Evidence.estimated: AccuracyResult.holds_up,
    Evidence.untested: AccuracyResult.too_few_games,
}


def served_lists(key: CheckKey, evaluation: Evaluation) -> None:
    rows = [r for r in evaluation.rows if r.key == key]
    latest = [r for r in rows if r.season == rows[-1].season and r.gain is not None] if rows else []
    if wrong := [r for r in latest if r.evidence != DRAFT_LISTS[key]]:
        msg = f"{key} is {wrong[0].evidence} for {wrong[0].kind}, {DRAFT_LISTS[key]} served"
        raise ValueError(msg)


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


def _share(rate: Share) -> Share:
    return Share(count=rate.count, total=rate.total)


def _sample(note: TestNote) -> tuple[int, SampleUnit] | None:
    if note.games:
        return note.games, SampleUnit.games
    if note.hit and note.hit.total:
        return note.hit.total, SampleUnit.tries
    return None


def _use(key: CheckKey) -> AccuracyUse:
    if key in CHECKS:
        return AccuracyUse.check
    return AccuracyUse.history if key in RECORDS else AccuracyUse.call


def _row(
    kind: AccuracyKind,
    evidence: Evidence,
    *,
    ours: Share | None,
    guess: Share | None,
    note: TestNote | None = None,
) -> AccuracyRow:
    use = AccuracyUse.call if note is None else _use(note.key)
    counted = ours is not None and (guess is not None or use == AccuracyUse.check)
    result = RESULT[evidence]
    sample = None if counted or note is None else _sample(note)
    return AccuracyRow(
        kind=kind,
        ours=_share(ours) if counted and ours else None,
        guess=_share(guess) if counted and guess else None,
        sample=sample[0] if sample else None,
        sample_unit=sample[1] if sample else None,
        better=use == AccuracyUse.call and result == AccuracyResult.holds_up,
        result=result,
        use=use,
        strong_teams=note is not None and note.strong_teams,
    )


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
        ours = Share(count=sum(r.hit.count for r in rows), total=sum(r.hit.total for r in rows))
        guess = Share(
            count=sum(r.league.count for r in rows if r.league),
            total=sum(r.league.total for r in rows if r.league),
        )
        out.append(_row(AccuracyKind(kind.value), evidence, ours=ours, guess=guess))
    return out


def step_outcomes(evaluation: Evaluation) -> list[StepOutcome]:
    scored = [r for r in evaluation.replay if r.hit is not None]
    latest = max((r.season for r in scored), default=0)
    found: dict[tuple[StepKind, int], Counter[MissReason | None]] = defaultdict(Counter)
    for r in scored:
        if r.season == latest:
            found[r.kind, r.phase][r.miss] += 1
    return [
        StepOutcome(kind=kind, phase=phase, miss=miss, steps=Share(count=n[miss], total=n.total()))
        for (kind, phase), n in sorted(found.items())
        for miss in (None, *MissReason)
        if n[miss]
    ]


def _note_row(note: TestNote) -> AccuracyRow:
    return _row(ACCURACY_OF[note.key], note.evidence, ours=note.hit, guess=note.league, note=note)


def build(evaluation: Evaluation) -> AccuracyOut:
    for key in DRAFT_LISTS:
        served_lists(key, evaluation)
    check_team_list(evaluation)
    rows = [
        *_list_rows(evaluation),
        *sorted(
            (_note_row(n) for n in _served(evaluation) if n.key in ACCURACY_OF),
            key=lambda r: list(AccuracyUse).index(r.use),
        ),
    ]
    return AccuracyOut(rows=rows, steps=step_outcomes(evaluation))
