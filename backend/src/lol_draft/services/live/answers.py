from dataclasses import dataclass
from typing import TYPE_CHECKING

from lol_draft.core.errors import NotFound
from lol_draft.core.numbers.part import WHOLE, Part
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.seats import team_rows
from lol_draft.schemas.enums import ErrorCode, MapKind, MapPhase
from lol_draft.services.champions import champions, draft_habits, items
from lol_draft.services.game import economy, maps, objectives
from lol_draft.services.matches import history, one_game
from lol_draft.services.matches.rows import team_games
from lol_draft.services.matchup import matchup
from lol_draft.services.players import players

if TYPE_CHECKING:
    from collections.abc import Callable, Collection

    from lol_draft.dao.store import Store
    from lol_draft.schemas.champions.champions import ChampionsOut
    from lol_draft.schemas.champions.draft_habits import HabitsOut
    from lol_draft.schemas.champions.items import ItemsOut
    from lol_draft.schemas.game.economy import EconomyOut
    from lol_draft.schemas.game.maps import MapOut
    from lol_draft.schemas.game.objectives import ObjectivesOut
    from lol_draft.schemas.matches.history import HistoryOut
    from lol_draft.schemas.matches.one_game import OneGameOut
    from lol_draft.schemas.matchup.matchup import MatchupOut
    from lol_draft.schemas.players import PlayersOut
    from lol_draft.schemas.window import Windowed
    from lol_draft.services.draft.lists.counters import Counters


@dataclass(frozen=True, slots=True)
class Question:
    team: str
    window: str
    opponent: str | None = None
    part: Part = WHOLE
    phase: MapPhase | None = None

    @property
    def cuts(self) -> dict[str, str | int]:
        named = {
            "side": self.part.side,
            "game_number": self.part.game_number,
            "phase": self.phase,
            "opponent": self.opponent,
        }
        return {name: value for name, value in named.items() if value}


@dataclass(frozen=True, slots=True)
class Topic[T: Windowed]:
    name: str
    build: Callable[[Answers, Question], T | None]
    needs_detail: bool = False


class Answers:
    def __init__(self, store: Store, counters: Counters, replayed: Collection[str] = ()) -> None:
        self.store, self.counters, self.replayed = store, counters, replayed

    def find[T: Windowed](self, topic: Topic[T], q: Question) -> T | None:
        return self.store.keep_recent((topic, q), lambda: topic.build(self, q))

    def read[T: Windowed](self, topic: Topic[T], q: Question) -> T:
        found = self.find(topic, q)
        if found is not None:
            return found
        named = {"team": q.team, "window": q.window}
        if topic.needs_detail and self.find(OBJECTIVES, Question(q.team, q.window)) is None:
            raise NotFound(ErrorCode.no_round_detail, **named, feature=topic.name, **q.cuts)
        raise NotFound(ErrorCode.no_games_in_window, **named, **q.cuts)

    def game(self, team: str, series: str, number: int) -> OneGameOut | None:
        key = ("one game", team, series, number)
        return self.store.keep_recent(key, lambda: one_game.build(self.store, team, series, number))

    def warm(self, team: str) -> None:
        for topic in TOPICS:
            topic.build(self, Question(team, ALL))


def _has_games(a: Answers, q: Question) -> bool:
    return q.part == WHOLE or any(
        r.team == q.team and q.part.keeps(r.number, red=r.red)
        for r in team_games(a.store, q.window)
    )


def _has_side(a: Answers, q: Question) -> bool:
    return q.part.side is None or any(
        r["team"] == q.team and r["side"] == q.part.side for r in team_rows(a.store, q.window)
    )


def _players(a: Answers, q: Question) -> PlayersOut | None:
    return players.build(a.store, q.team, q.window, q.part) if _has_games(a, q) else None


def _habits(a: Answers, q: Question) -> HabitsOut | None:
    return draft_habits.build(a.store, q.team, q.window, q.part) if _has_games(a, q) else None


def _objectives(a: Answers, q: Question) -> ObjectivesOut | None:
    return objectives.build(a.store, q.team, q.window, q.part) if _has_side(a, q) else None


def _economy(a: Answers, q: Question) -> EconomyOut | None:
    return economy.build(a.store, q.team, q.window, q.part) if _has_side(a, q) else None


def _champions(a: Answers, q: Question) -> ChampionsOut | None:
    return champions.build(a.store, q.team, q.window)


def _items(a: Answers, q: Question) -> ItemsOut | None:
    return items.build(a.store, q.team, q.window)


def _history(a: Answers, q: Question) -> HistoryOut | None:
    return history.build(a.store, q.team, q.window, a.replayed)


def _matchup(a: Answers, q: Question) -> MatchupOut | None:
    if q.opponent is None:
        return None
    known = a.counters.team_champions(q.opponent, "comfort")
    comfort = {p: known.get(p, []) for p in a.counters.lineup(q.opponent).values()}
    return matchup.build(a.store, q.window, q.team, q.opponent, comfort)


def _map(kind: MapKind) -> Topic[MapOut]:
    def build(a: Answers, q: Question) -> MapOut | None:
        phases = maps.build_phases(a.store, q.team, q.window, kind)
        return phases[q.phase] if phases else None

    return Topic(f"maps_{kind}", build, needs_detail=True)


PLAYERS = Topic("players", _players)
HABITS = Topic("habits", _habits)
CHAMPIONS = Topic("champions", _champions)
MATCHUP = Topic("matchup", _matchup)
HISTORY = Topic("history", _history)
OBJECTIVES = Topic("objectives", _objectives, needs_detail=True)
ECONOMY = Topic("economy", _economy, needs_detail=True)
ITEMS = Topic("items", _items, needs_detail=True)
MAPS = {kind: _map(kind) for kind in MapKind}
TOPICS = (PLAYERS, HABITS, CHAMPIONS, HISTORY, OBJECTIVES, ECONOMY, ITEMS, *MAPS.values())
