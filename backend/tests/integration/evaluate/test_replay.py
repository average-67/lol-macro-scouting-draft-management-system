from collections import Counter
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from lol_draft.core.draft import ORDER
from lol_draft.evaluate.draft_walk import evaluate
from lol_draft.schemas.enums import EvalKind, Scope
from support.grid import FakeGrid, FakeTeam, build_of, game

if TYPE_CHECKING:
    from pathlib import Path

    from lol_draft.schemas.evaluation import Evaluation

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)


# every day a different top laner for Alpha and a different support for Beta, so the lists change
def _grid(root: Path, days: int, teams: tuple[FakeTeam, FakeTeam]) -> FakeGrid:
    a, b = teams
    grid = FakeGrid(root)
    for i in range(days):
        grid.add(
            "LEC - Spring 2026",
            START + timedelta(days=i),
            game(a, b, [f"Top{i % 4}", *A5[1:]], [*B5[:4], f"Sup{i % 3}"]),
        )
    return grid


def _evaluated(root: Path, days: int, teams: tuple[FakeTeam, FakeTeam]) -> Evaluation:
    return evaluate(build_of(_grid(root, days, teams)), start=START + timedelta(days=2))


def test_the_replay_sums_equal_the_evaluation(tmp_path: Path) -> None:
    result = _evaluated(tmp_path, 9, (FakeTeam.of("Alpha"), FakeTeam.of("Beta")))

    steps: Counter[int] = Counter()
    hits: Counter[int] = Counter()
    for r in result.replay:
        steps[r.seq] += r.hit is not None
        hits[r.seq] += bool(r.hit)
    assert [(h.step, h.hit.count, h.hit.total) for h in result.by_step] == [
        (s, hits[s], steps[s]) for s in range(1, 21)
    ]
    by_kind = {
        kind: sum(r.hit.total for r in result.rows if r.kind == kind and r.lists == Scope.all)
        for kind in (EvalKind.ban_in_list, EvalKind.pick_in_list)
    }
    bans = sum(r.hit is not None for r in result.replay if r.kind == "ban")
    picks = sum(r.hit is not None for r in result.replay if r.kind == "pick")
    assert (bans, picks) == (by_kind[EvalKind.ban_in_list], by_kind[EvalKind.pick_in_list])
    assert len(result.replay) == 20 * 7  # 20 steps in each of 7 games


# no look-ahead: dropping the later games leaves every earlier step's list unchanged
def test_a_step_uses_only_the_games_before_it(tmp_path: Path) -> None:
    teams = (FakeTeam.of("Alpha"), FakeTeam.of("Beta"))
    full = _evaluated(tmp_path / "full", 9, teams)
    cut = _evaluated(tmp_path / "cut", 6, teams)

    def shape(result: Evaluation) -> list[tuple[int, int, str | None, list[str], bool | None]]:
        return [(r.number, r.seq, r.champion, r.shown, r.hit) for r in result.replay]

    assert len(cut.replay) == 20 * 4
    assert shape(full)[: len(cut.replay)] == shape(cut)
    assert {r.seq for r in full.replay} == set(range(1, len(ORDER) + 1))
