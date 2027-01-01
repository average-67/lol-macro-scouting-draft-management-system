from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any, Protocol

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.draft.drafter import After

if TYPE_CHECKING:
    from collections.abc import Mapping, Sequence

    from lol_draft.dao.reads.drafts import Seen

RULES = ("pick", "action")
EVERY = ""
SHOWN = 5
PRIOR = 300

type Action = tuple[str, str, str | None]


class Replied(Protocol):
    def replies(self, rule: str, trig: str) -> tuple[Counter[str], int]: ...


def trigger(rule: str, before: Sequence[Action], team: str) -> str | None:
    if rule == "action":
        return before[-1][2] if before else None
    return next((c for k, t, c in reversed(before) if k == "pick" and t != team and c), None)


def _picks_after(rule: str, actions: list[dict[str, Any]], team: str) -> dict[str, list[str]]:
    order = [(a["kind"], a["team"], a["champion"]) for a in actions]
    out: dict[str, list[str]] = defaultdict(list)
    for i, a in enumerate(actions):
        trig = trigger(rule, order[:i], team) if a["kind"] == "pick" and a["team"] == team else None
        if trig is not None and a["champion"]:
            out[trig].append(a["champion"])
    return out


class Book:
    def __init__(self) -> None:
        self.held: dict[tuple[str, str], tuple[Counter[str], int]] = {}

    def play(self, draft: list[dict[str, Any]]) -> None:
        for team in {a["team"] for a in draft}:
            for rule in RULES:
                by = _picks_after(rule, draft, team)
                for trig, champions in by.items():
                    self._count(rule, trig, champions)
                self._count(rule, EVERY, [c for cs in by.values() for c in cs])

    def _count(self, rule: str, trig: str, champions: list[str]) -> None:
        counts, games = self.held.get((rule, trig), (Counter(), 0))
        counts.update(champions)
        self.held[rule, trig] = counts, games + 1

    def replies(self, rule: str, trig: str) -> tuple[Counter[str], int]:
        return self.held.get((rule, trig), (Counter(), 0))

    def rows(self) -> list[dict[str, Any]]:
        return [
            {"rule": rule, "trigger": trig, "champion": champion, "k": k, "games": games}
            for (rule, trig), (counts, games) in self.held.items()
            for champion, k in counts.items()
        ]


def reply_rows(t: Seen) -> list[dict[str, Any]]:
    drafts: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for a in t.draft:
        drafts[a["game"]].append(a)
    book = Book()
    for g in t.games:
        book.play(drafts.get(g["game"], []))
    return book.rows()


def after_list(
    counts: Replied, likely: Mapping[str, float], team: str, rule: str, before: Sequence[Action]
) -> list[After]:
    trig = trigger(rule, before, team)
    if trig is None:
        return []
    after, games = counts.replies(rule, trig)
    every, _ = counts.replies(rule, EVERY)
    told, whole = after.total(), every.total() or 1

    def chance(champion: str) -> float:
        usual = (every[champion] + 0.5) / whole
        return likely[champion] * (after[champion] + PRIOR * usual) / ((told + PRIOR) * usual)

    names = sorted(likely, key=lambda c: (-chance(c), c))[:SHOWN]
    return [After(champion=c, rate=Share(count=after[c], total=games)) for c in names]
