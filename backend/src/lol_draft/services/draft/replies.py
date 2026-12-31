from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.draft.drafter import After

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Sequence

    from lol_draft.dao.reads.drafts import Seen
    from lol_draft.services.draft.lists.counters import Counters

RULES = ("pick", "action")
ALL = "all"
PLAIN = ""
LIST = 17
SHOWN = 5
LEAGUE_MIN = 20

type Action = tuple[str, str, str | None]
type Key = tuple[str, str, str, str]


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


class _Book:
    def __init__(self, teams: Collection[str]) -> None:
        self.teams = teams
        self.held: dict[Key, list[Any]] = {}
        self.latest: dict[str, str] = {}

    def add(self, g: dict[str, Any], team: str, rule: str, by: dict[str, list[str]]) -> None:
        every = [c for cs in by.values() for c in cs]
        events = {ALL, g["event"]}
        for trig, champions in [*by.items(), (PLAIN, every)]:
            for event in events:
                self._count((event, "", rule, trig), champions)
                if team in self.teams and event != ALL:
                    self._count((event, team, rule, trig), champions)

    def _count(self, key: Key, champions: Iterable[str]) -> None:
        found = self.held.setdefault(key, [0, Counter()])
        found[0] += 1
        found[1].update(champions)

    def rows(self) -> list[dict[str, Any]]:
        mine = set(self.latest.values())
        rows = []
        for (event, team, rule, trig), (games, counts) in self.held.items():
            if (team and self.latest.get(team) != event) or (
                not team and event not in {ALL, *mine}
            ):
                continue
            names = counts.most_common() if team else sorted(counts.items(), key=_by_count)[:LIST]
            rows += [
                {"event": event, "team": team, "rule": rule, "trigger": trig, "champion": c}
                | {"k": k, "games": games}
                for c, k in names
            ]
        return rows


def reply_rows(t: Seen, teams: Collection[str]) -> list[dict[str, Any]]:
    drafts: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for a in t.draft:
        drafts[a["game"]].append(a)
    book = _Book(teams)
    for g in t.games:
        for team in (g["blue"], g["red"]):
            if team in teams:
                book.latest[team] = g["event"]
            for rule in RULES:
                if by := _picks_after(rule, drafts.get(g["game"], []), team):
                    book.add(g, team, rule, by)
    return book.rows()


def _by_count(item: tuple[str, int]) -> tuple[int, str]:
    return -item[1], item[0]


def _ranked(counts: Counter[str]) -> list[str]:
    return [c for c, _ in sorted(counts.items(), key=_by_count)[:LIST]]


def after_list(
    counts: Counters, team: str, rule: str, before: Sequence[Action], gone: frozenset[str]
) -> list[After]:
    trig = trigger(rule, before, team)
    event = counts.reply_event(team)
    if trig is None or event is None:
        return []

    def league(of: str) -> list[str]:
        found, league_games = counts.replies(event, "", rule, of)
        return _ranked(
            found if league_games >= LEAGUE_MIN else counts.replies(ALL, "", rule, of)[0]
        )

    mine, games = counts.replies(event, team, rule, trig)
    names = [*_ranked(mine), *league(trig), *_ranked(counts.replies(event, team, rule, PLAIN)[0])]
    names += league(PLAIN)
    shown = list(dict.fromkeys(c for c in names if c not in gone))[:SHOWN]
    return [After(champion=c, rate=Share(count=mine.get(c, 0), total=games)) for c in shown]
