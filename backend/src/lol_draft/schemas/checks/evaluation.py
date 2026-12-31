from pydantic import Field

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import (
    CheckKey,
    EvalKind,
    MissReason,
    Scope,
    StepKind,
    TestStatistic,
)


class EvalBase(Out):
    """The fields every held-out test row has, the same names in both apps."""

    kind: EvalKind = Field(
        description="ban_in_list: the real ban was in the lists shown; ban_names_gone: names "
        "shown were gone by the end of the draft; pick_in_list: the real pick was in the list "
        "for its role; pick_first: it was the first shown; role_first: the role picked was the "
        "one shown first; next_game_in_list: the real pick was among the 10 shown for its role "
        "by the ledger's next-game shortlist; instead_in_list: the real pick of a player with "
        "a pool champion gone was among the 3 shown instead."
    )
    hit: Share = Field(
        description="count = steps (or names) right; total = steps (or names) scored."
    )
    league: Share | None = Field(
        description="The same for the league's plain list of the same length (most picked or "
        "banned in the last 60 games); next_game_in_list: the player's 10 most-played champions "
        "still open; instead_in_list: the league's 3 most picked open champions in the role; "
        "null where there is no plain comparison."
    )
    gain: float | None = Field(
        description="hit count/total minus league count/total; null: nothing to test."
    )
    gain_low: float | None = Field(
        description="95% interval of the gain, low end (resampling whole series); null: none."
    )
    gain_high: float | None = Field(description="95% interval of the gain, high end.")
    evidence: Evidence = Field(
        description="repeats when the gain's 95% interval is above 0; history when it is not; "
        "untested: there is nothing to test."
    )


class EvalRow(EvalBase):
    """One held-out test with counts: how often an earlier rule named what came next."""

    key: CheckKey = Field(
        description="The test key: draft_lists for the draft lists, "
        "draft_team_list for the same against the team's last 15 games, next_game for the "
        "ledger's next-game shortlist, instead for its `instead` picks."
    )
    season: int = Field(description="Season (year) of the scored games.")
    phase: int | None = Field(description="Draft phase, 1 or 2; null when not by phase.")
    lists: Scope | None = Field(
        description="Every list, or only the sure or the open ones; null when not by list."
    )
    shown: int | None = Field(
        description="Names shown per list in this test (5, or 1 for the first)."
    )
    team: Share | None = Field(
        default=None,
        description="The same for the list of the team's own last 15 games (test draft_team_list; "
        "picks in the role or bans in the phase, ties by the league list);",
    )
    team_gain: float | None = Field(
        default=None, description="hit count/total minus team count/total; null where team is null."
    )
    team_gain_low: float | None = Field(
        default=None, description="95% interval of team_gain, low end (resampling whole series)."
    )
    team_gain_high: float | None = Field(
        default=None, description="95% interval of team_gain, high end."
    )


class StepHit(Out):
    """How often the list shown at one step of the 20-step draft held the real action."""

    step: int = Field(
        description="Step of the draft order, 1-20 (6 bans, 6 picks, 4 bans, 4 picks)."
    )
    hit: Share = Field(
        description="count = drafts where the real ban (or the real pick, in its role's list) was "
        "in "
        "the five shown; total = drafts scored at this step, in the latest season only."
    )


class TestBand(Out):
    """One calibration band of a win-chance test: how often the named team won at that chance."""

    band: str = Field(description="The chance band, e.g. 50_60.")
    rate: Share = Field(
        description="count = wins by the team named at this chance; total = team-games."
    )


class TestNote(Out):
    """A test by key, with the numbers it measured."""

    key: CheckKey = Field(description="The test.")
    evidence: Evidence = Field(
        description="repeats: it passed (in the latest season); history: it did not; "
        "untested: it could not run."
    )
    statistic: TestStatistic | None = Field(
        default=None, description="What `value` is; null for a test that is only counts."
    )
    value: float | None = Field(
        default=None, description="The statistic; null when it was not measured."
    )
    low: float | None = Field(default=None, description="95% interval of the value, low end.")
    high: float | None = Field(default=None, description="95% interval of the value, high end.")
    baseline: float | None = Field(
        default=None,
        description="The baseline's score: Brier score without the rule (brier_gain), the coin's "
        "share (share).",
    )
    score: float | None = Field(
        default=None, description="brier_gain only: the Brier score of the rule."
    )
    hit: Share | None = Field(
        default=None, description="The count the rule scored: its hits count/total, or its arm."
    )
    league: Share | None = Field(
        default=None,
        description="The plain comparison on the same units (the league's list, the expected "
        "count, or the other arm); null where there is none.",
    )
    teams: int | None = Field(default=None, description="Teams in the test.")
    pairs: int | None = Field(default=None, description="Pairs of values in the correlation.")
    players: int | None = Field(default=None, description="Players in the test.")
    games: int | None = Field(
        default=None, description="Games, player-games or forecasts the test counts."
    )
    clusters: int | None = Field(
        default=None, description="Series the interval resamples (`series` is a scan key)."
    )
    season: int | None = Field(default=None, description="The season scored, when one.")
    strong_teams: bool = Field(
        default=False,
        description="Passes against what all teams do, not against teams with the same record.",
    )
    weight: float | None = Field(
        default=None,
        description="win_draft: the fitted weight of the drafts' strength gap in the win chance's "
        "logit, fitted on the seasons before `season`.",
    )
    bands: list[TestBand] = Field(
        default=[], description="win_estimate: the calibration bands, by chance band."
    )


class ReplayRecord(Out):
    """One step of a scored draft: the list the board showed and what the team did."""

    series: int = Field(description="The series the game belongs to, by the database's own id.")
    number: int = Field(description="Place of the game in its series, 1-5.")
    team: str = Field(description="The team that acted at this step, by its slug.")
    season: int = Field(description="Season (year) of the game.")
    seq: int = Field(description="Step of the draft order, 1-20.")
    kind: StepKind = Field(description="ban or pick.")
    phase: int = Field(description="Draft phase, 1 or 2.")
    champion: str | None = Field(description="What the team took; null for a ban left empty.")
    shown: list[str] = Field(
        description="The list the board showed for this step (the role's list for a pick): the "
        "same list the step was scored against; empty when the step was not scored."
    )
    hit: bool | None = Field(
        description="True when `champion` was in `shown`; null when the step was not scored. The "
        "scored steps are the ones `by_step` counts."
    )
    place: int | None = Field(
        default=None,
        description="Place of `champion` on our whole list, 1 the likeliest; null when the step "
        "was not scored or the champion was not on it.",
    )
    miss: MissReason | None = Field(
        default=None,
        description="Why it was not in the five; null when it was, or the step was not "
        "scored. close: 6th to 10th on our list; new_to_player: the player had not picked it "
        "before; rare_ban: not banned in the phase in the last 60 games; unseen: never picked "
        "or banned before; other: further down our list.",
    )


class Evaluation(Out):
    """The draft-list test as it is saved: rows by season and test, hits by step."""

    rows: list[EvalRow] = Field(description="One row per season and test.")
    by_step: list[StepHit] = Field(description="One per draft step, 1-20; empty without a test.")
    tests: list[TestNote] = Field(
        default=[],
        description="The repeat and calibration tests of the served macro and win-estimate "
        "fields, recomputed by `lol-draft evaluate`.",
    )
    replay: list[ReplayRecord] = Field(
        default=[],
        description="Every step of every scored draft in game order, kept for the series replay; "
        "never part of /accuracy.",
    )
