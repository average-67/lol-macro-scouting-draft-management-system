import logging
from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.rules import (
    ACCURACY_OF,
    CHECKS,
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
    MissReason,
    SampleUnit,
    StepKind,
)

if TYPE_CHECKING:
    from lol_draft.schemas.checks.evaluation import Evaluation, TestNote

log = logging.getLogger("lol_draft")

RESULT = {
    Evidence.repeats: AccuracyResult.holds_up,
    Evidence.history: AccuracyResult.record_only,
    Evidence.estimated: AccuracyResult.holds_up,
    Evidence.untested: AccuracyResult.too_few_games,
}


def _team_list(evaluation: Evaluation) -> Evidence | None:
    rows = [r for r in evaluation.rows if r.team_gain is not None]
    if not rows:
        return None
    latest = [r for r in rows if r.season == rows[-1].season]
    held = all(r.team_gain_low is not None and r.team_gain_low > 0 for r in latest)
    return Evidence.repeats if held else Evidence.history


def differences(evaluation: Evaluation) -> list[str]:
    found = {t.key: t.evidence for t in evaluation.tests}
    served = [*SERVED.items()]
    if team := _team_list(evaluation):
        found[CheckKey.draft_team_list] = team
        served.append((CheckKey.draft_team_list, TEAM_LIST))
    return [
        f"{key} is {found.get(key, 'not tested')} in the evaluation, {evidence} served"
        for key, evidence in served
        if found.get(key) != evidence
    ]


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


def build(evaluation: Evaluation | None) -> AccuracyOut:
    found = {t.key: t for t in evaluation.tests} if evaluation else {}
    missing = [key for key in SERVED if key not in found]
    if evaluation is None or missing:
        why = "no evaluation" if evaluation is None else f"no test {', '.join(missing)}"
        log.warning("accuracy is empty, %s is stored: run `lol-draft evaluate`", why)
        return AccuracyOut(rows=[], steps=[])
    rows = sorted(
        (_note_row(found[key]) for key in SERVED if key in ACCURACY_OF),
        key=lambda r: list(AccuracyUse).index(r.use),
    )
    return AccuracyOut(rows=rows, steps=step_outcomes(evaluation))
