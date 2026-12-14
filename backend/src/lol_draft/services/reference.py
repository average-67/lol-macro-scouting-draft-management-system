from collections import defaultdict
from dataclasses import dataclass
from math import exp
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.rules import DRAFT_LISTS, SERVED, TEAM_LIST
from lol_draft.core.stats import lift
from lol_draft.dao.build_reads import picks, results
from lol_draft.schemas.enums import CheckKey, EvalKind, NoteCode, TestStatistic, Unit
from lol_draft.schemas.reference import (
    EvalRow,
    Evaluation,
    Note,
    ReferenceOut,
    TestNote,
)
from lol_draft.services.matchup import SeasonRecords

if TYPE_CHECKING:
    from sqlalchemy import Connection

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


# the tests behind the `test` fields that no evaluation row recomputes: the win gate is added from
# its rows, the draft-list tests from the evaluation
TESTS = (TestNote(key=CheckKey.draft_lists, evidence=Evidence.repeats),)


@dataclass
class _Called:
    season: int
    record: float  # blue season win share minus red's
    draft: float  # blue picks' shrunk win rates minus red's
    blue_won: bool


def draft_strength(champ: dict[str, list[int]], drafted: list[str]) -> float:
    return sum((champ[c][0] + K_CHAMPION / 2) / (champ[c][1] + K_CHAMPION) for c in drafted)


# features from earlier games only
def _games(conn: Connection) -> list[_Called]:
    drafts = picks(conn)
    records = SeasonRecords()
    champ: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    out = []
    for g in results(conn):
        season, blue, red, winner = g["season"], g["blue"], g["red"], g["winner"]
        rb, rr = records.rate(season, blue), records.rate(season, red)
        drafted = drafts.get(g["game"], {})
        if rb.n and rr.n and rb.x * rr.n != rr.x * rb.n:
            out.append(
                _Called(
                    season=season,
                    record=rb.x / rb.n - rr.x / rr.n,
                    draft=draft_strength(champ, drafted.get(blue, []))
                    - draft_strength(champ, drafted.get(red, [])),
                    blue_won=winner == blue,
                )
            )
        records.add(season, g["league"], blue, red, winner)
        for team in (blue, red):
            for c in drafted.get(team, []):
                champ[c][0] += team == winner
                champ[c][1] += 1
    return out


# logistic P(blue) = s(a·record + b·draft), no intercept: Newton on the 2x2 system
def fit(rows: list[_Called]) -> tuple[float, float]:
    a = b = 0.0
    for _ in range(NEWTON_STEPS):
        ga = gb = haa = hab = hbb = 0.0
        for r in rows:
            p = 1 / (1 + exp(-(a * r.record + b * r.draft)))
            e, w = r.blue_won - p, p * (1 - p)
            ga += e * r.record
            gb += e * r.draft
            haa += w * r.record**2
            hab += w * r.record * r.draft
            hbb += w * r.draft**2
        det = haa * hbb - hab**2
        if det <= 0:
            break
        a += (hbb * ga - hab * gb) / det
        b += (haa * gb - hab * ga) / det
    return a, b


def evidence_of(record_only: Rate, record_plus_draft: Rate | None) -> Evidence:
    if record_plus_draft is None:
        return Evidence.untested
    low, high = record_plus_draft.low, record_only.high
    return (
        Evidence.repeats
        if low is not None and high is not None and low > high
        else Evidence.history
    )


def win_gate(conn: Connection) -> list[EvalRow]:
    called = _games(conn)
    out = []
    for season in sorted({r.season for r in called}):
        rows = [r for r in called if r.season == season]
        record = Rate(
            x=sum((r.record > 0) == r.blue_won for r in rows), n=len(rows), unit=Unit.games
        )
        earlier = [r for r in called if r.season == season - 1]
        both = None
        if earlier:
            a, b = fit(earlier)
            both = Rate(
                x=sum((a * r.record + b * r.draft > 0) == r.blue_won for r in rows),
                n=len(rows),
                unit=Unit.games,
            )
        out.append(
            EvalRow(
                key=CheckKey.win_gate,
                kind=EvalKind.win_gate,
                season=season,
                phase=None,
                lists=None,
                shown=None,
                hit=both or Rate(x=0, n=0, unit=Unit.games),
                league=record,
                gain=lift(both, record) if both else None,
                gain_low=None,
                gain_high=None,
                evidence=evidence_of(record, both),
            )
        )
    return out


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


def build(conn: Connection, evaluation: Evaluation) -> ReferenceOut:
    for key in DRAFT_LISTS:
        served_lists(key, evaluation)
    gate = win_gate(conn)
    latest = gate[-1].evidence if gate else Evidence.untested
    return ReferenceOut(
        tests=[
            TestNote(key=CheckKey.win_gate, evidence=latest),
            *TESTS,
            team_test(evaluation),
            *(_pick_test(key, evaluation) for key in (CheckKey.next_game, CheckKey.instead)),
            *_served(evaluation),
        ],
        evaluation=[*gate, *evaluation.rows],
        by_step=evaluation.by_step,
        notes=list(NOTES),
    )
