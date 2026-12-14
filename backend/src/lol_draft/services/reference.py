from lol_draft.core.evidence import Evidence
from lol_draft.core.rules import DRAFT_LISTS, SERVED, TEAM_LIST
from lol_draft.schemas.enums import CheckKey, NoteCode, TestStatistic
from lol_draft.schemas.reference import (
    Evaluation,
    Note,
    ReferenceOut,
    TestNote,
)

K_CHAMPION = 67  # pseudo-games at 50% on a champion's win rate
NEWTON_STEPS = 25


NOTES = (
    Note(code=NoteCode.context, values={"first_season": 2025, "last_season": 2026}),
    Note(code=NoteCode.vision),
    Note(code=NoteCode.strength, values={"r_below": 0.1}),  # docs/decisions.md section 5
    Note(code=NoteCode.wards_cleared),
    # the draft-list settings were chosen on these games; later games are the honest test
    Note(code=NoteCode.lists_chosen, values={"season": 2025, "from_month": 7, "to_month": 12}),
)


# the tests behind the `test` fields that no evaluation row recomputes
TESTS = (TestNote(key=CheckKey.draft_lists, evidence=Evidence.repeats),)


def draft_strength(champ: dict[str, list[int]], drafted: list[str]) -> float:
    return sum((champ[c][0] + K_CHAMPION / 2) / (champ[c][1] + K_CHAMPION) for c in drafted)


# the held-out test of a served pick list: the latest season's row of the evaluation
def _pick_test(key: CheckKey, evaluation: Evaluation) -> TestNote:
    rows = [r for r in evaluation.rows if r.key == key]
    served_lists(key, evaluation)
    if not rows:
        return TestNote(key=key, evidence=Evidence.untested)
    last = rows[-1]
    return TestNote(
        key=key,
        evidence=last.evidence,
        statistic=TestStatistic.share_gain,
        value=last.gain,
        low=last.gain_low,
        high=last.gain_high,
        hit=last.hit,
        league=last.league,
        season=last.season,
    )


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
def team_test(evaluation: Evaluation) -> TestNote:
    rows = [r for r in evaluation.rows if r.team_gain is not None]
    if not rows:
        return TestNote(key=CheckKey.draft_team_list, evidence=Evidence.untested)
    latest = [r for r in rows if r.season == rows[-1].season]
    held = all(r.team_gain_low is not None and r.team_gain_low > 0 for r in latest)
    evidence = Evidence.repeats if held else Evidence.history
    if evidence != TEAM_LIST:
        msg = f"{CheckKey.draft_team_list} is {evidence} in the evaluation, {TEAM_LIST} served"
        raise ValueError(msg)
    return TestNote(key=CheckKey.draft_team_list, evidence=evidence, season=latest[0].season)


def build(evaluation: Evaluation) -> ReferenceOut:
    for key in DRAFT_LISTS:
        served_lists(key, evaluation)
    return ReferenceOut(
        tests=[
            *TESTS,
            team_test(evaluation),
            *(_pick_test(key, evaluation) for key in (CheckKey.next_game, CheckKey.instead)),
            *_served(evaluation),
        ],
        evaluation=evaluation.rows,
        by_step=evaluation.by_step,
        notes=list(NOTES),
    )
