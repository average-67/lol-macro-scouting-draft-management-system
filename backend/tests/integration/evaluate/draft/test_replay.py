from collections import Counter
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import ORDER
from lol_draft.evaluate.draft.steps import evaluate
from lol_draft.schemas.enums import EvalKind, Scope
from support.lec import play
from support.world import Side, World

if TYPE_CHECKING:
    from lol_draft.schemas.checks.evaluation import Evaluation
    from support.world import Open

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)


def _evaluated(store: Open, days: int) -> Evaluation:
    world = World()
    for i in range(days):
        blue = Side("alpha", [f"Top{i % 4}", *A5[1:]])
        red = Side("beta", [*B5[:4], f"Sup{i % 3}"])
        play(world, blue, red, START + timedelta(days=i))
    return evaluate(store(world), start=START + timedelta(days=2))


def test_the_replay_sums_equal_the_evaluation(store: Open) -> None:
    result = _evaluated(store, 9)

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
    assert len(result.replay) == 20 * 7


def test_a_step_uses_only_the_games_before_it(store: Open) -> None:
    full = _evaluated(store, 9)
    cut = _evaluated(store, 6)

    def shape(result: Evaluation) -> list[tuple[int, int, str | None, list[str], bool | None]]:
        return [(r.number, r.seq, r.champion, r.shown, r.hit) for r in result.replay]

    assert len(cut.replay) == 20 * 4
    assert shape(full)[: len(cut.replay)] == shape(cut)
    assert {r.seq for r in full.replay} == set(range(1, len(ORDER) + 1))
