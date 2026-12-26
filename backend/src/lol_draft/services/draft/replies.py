from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Share
from lol_draft.schemas.drafter import After

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence

    from lol_draft.dao.build_reads.drafts import Seen
    from lol_draft.dao.counters import CounterDao

# the two tested pick lists: `pick` = the champion of the enemy's last pick, `action` = the champion
# of the previous draft action, whatever its kind or team
RULES = ("pick", "action")
ALL = "all"  # the league over every event, the fallback of a short event
PLAIN = ""  # the trigger of the unconditioned list
LIST = 17  # names ranked per list before they are merged
SHOWN = 5
LEAGUE_MIN = 20  # team-games a league list needs in the event before it is read

type Action = tuple[str, str, str | None]  # kind, team, champion
type Key = tuple[str, str, str, str]  # event, team ("" the league), rule, trigger


# the champion the step answers; none when there is none (the step is not counted)
def trigger(rule: str, before: Sequence[Action], team: str) -> str | None:
    if rule == "action":
        return before[-1][2] if before else None
    return next((c for k, t, c in reversed(before) if k == "pick" and t != team and c), None)


# the picks of one team-game after each trigger: trigger -> champions
def _picks_after(rule: str, actions: list[dict[str, Any]], team: str) -> dict[str, list[str]]:
    order = [(a["kind"], a["team"], a["champion"]) for a in actions]
    out: dict[str, list[str]] = defaultdict(list)
    for i, a in enumerate(actions):
        trig = trigger(rule, order[:i], team) if a["kind"] == "pick" and a["team"] == team else None
        if trig is not None and a["champion"]:
            out[trig].append(a["champion"])
    return out


class _Book:
    def __init__(self, slugs: dict[str, str]) -> None:
        self.slugs = slugs
        self.held: dict[Key, list[Any]] = {}
        self.latest: dict[str, str] = {}  # team slug -> event of its latest game

    def add(self, g: dict[str, Any], team: str, rule: str, by: dict[str, list[str]]) -> None:
        every = [c for cs in by.values() for c in cs]
        events = {ALL, g["event"]} - {None}
        for trig, champions in [*by.items(), (PLAIN, every)]:
            for event in events:
                self._count((event, "", rule, trig), champions)
                if team in self.slugs and event != ALL:
                    self._count((event, self.slugs[team], rule, trig), champions)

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


# the team's pick lists in its latest event after each trigger, the unconditioned list, and the
# league's lists of that event (top LIST only) and of all events
def reply_rows(t: Seen, slugs: dict[str, str]) -> list[dict[str, Any]]:
    drafts: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for a in t.draft:
        drafts[a["game"]].append(a)
    book = _Book(slugs)
    for g in t.games:
        for team in (g["blue"], g["red"]):
            if team in slugs and g["event"] is not None:
                book.latest[slugs[team]] = g["event"]
            for rule in RULES:
                if by := _picks_after(rule, drafts.get(g["game"], []), team):
                    book.add(g, team, rule, by)
    return book.rows()


def _by_count(item: tuple[str, int]) -> tuple[int, str]:
    return -item[1], item[0]


def _ranked(counts: Counter[str]) -> list[str]:
    return [c for c, _ in sorted(counts.items(), key=_by_count)[:LIST]]


# up to SHOWN champions: the team's picks after the trigger, then the league's, then the team's
# unconditioned list, then the league's, without the champions gone; `count` of `total` team games
def after_list(
    counts: CounterDao, team: str, rule: str, before: Sequence[Action], gone: frozenset[str]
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
