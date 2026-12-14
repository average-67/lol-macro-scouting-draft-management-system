from collections import Counter
from typing import TYPE_CHECKING

from lol_draft.core.draft import ORDER
from lol_draft.core.evidence import Rate
from lol_draft.schemas.enums import CheckKey, Role, Unit
from lol_draft.schemas.ledger import (
    AnswersLeft,
    ComfortLeft,
    Coverage,
    Ledger,
    NextGame,
    StageSummary,
    StreakEnded,
)
from lol_draft.services.draft.lanes import lane_answers
from lol_draft.services.draft.next_game import INSTEAD, next_game, open_picks
from lol_draft.services.rules import series_state

if TYPE_CHECKING:
    from collections.abc import Callable

    from lol_draft.dao.counters import CounterDao
    from lol_draft.schemas.rules import GameIn, SeriesIn, SeriesState

STREAK_GAMES = 2
# 11 F2: dropped two-game ban streaks (games 3+, 2025-26) were picked or banned in that game in
# 584/728, against 67.3% (490/728) expected from those champions' meta presence
STREAK_BASELINE = (
    Rate(x=584, n=728, unit=Unit.drops),
    Rate(x=490, n=728, unit=Unit.drops),
)
# picks new to the player by decayed-pool champions still open (2025-26 player-games, rookies out)
COMFORT_BANDS = {
    0: (601, 962),
    1: (423, 990),
    2: (465, 1542),
    3: (440, 2017),
    4: (372, 2411),
    5: (590, 6795),
}
# 11-fearless §1: picks new to the player by game number (2025-26, players 10+ games)
STAGE_RATES = {1: (736, 5638), 2: (723, 4793), 3: (526, 2683), 4: (175, 731), 5: (90, 291)}
NEW_UNIT = Unit.picks


# Kuhn matching of player x remaining-game slots to open comfort champions, each once
def cover(pools: dict[str, set[str]], games_left: int) -> Coverage:
    players = sorted(pools)
    slots = [p for _ in range(games_left) for p in players]
    owner: dict[str, int] = {}

    def place(slot: int, seen: set[str]) -> bool:
        for champion in sorted(pools[slots[slot]]):
            if champion in seen:
                continue
            seen.add(champion)
            if champion not in owner or place(owner[champion], seen):
                owner[champion] = slot
                return True
        return False

    filled = sum(place(i, set()) for i in range(len(slots)))
    used = Counter(slots[i] for i in owner.values())
    short = [p for p in players if used[p] < games_left]
    return Coverage(filled=filled, total=len(slots), short=short)


def _complete(g: GameIn) -> bool:
    return len(g.actions) == len(ORDER) and g.winner is not None


def _band(left: int) -> Rate | None:
    key = min(left, max(COMFORT_BANDS))
    if key not in COMFORT_BANDS:
        return None
    x, n = COMFORT_BANDS[key]
    return Rate(x=x, n=n, unit=NEW_UNIT)


def _comfort(counts: CounterDao, team: str) -> dict[str, list[str]]:
    found = counts.team_champions(team, "comfort")
    return {p: found.get(p, []) for p in counts.lineup(team).values()}


def comfort_left(
    comfort: dict[str, list[str]],
    locked: set[str],
    gone: set[str] | None = None,
    instead: Callable[[str], list[str]] | None = None,
) -> list[ComfortLeft]:
    out = []
    for player, champions in comfort.items():
        open_ = [c for c in champions if c not in locked]
        denied = [c for c in champions if c in (locked if gone is None else gone)]
        out.append(
            ComfortLeft(
                player=player,
                champions=open_,
                left=len(open_),
                band=_band(len(open_)),
                denied=denied,
                instead=instead(player) if instead and denied else [],
            )
        )
    return out


# the open picks of a seat's player, by the rule `lol-draft evaluate` scores as `instead`
def _instead(counts: CounterDao, team: str, gone: set[str]) -> Callable[[str], list[str]]:
    roles = {player: role for role, player in counts.lineup(team).items()}
    return lambda player: open_picks(counts, player, roles[player], gone, INSTEAD)


def _streaks(s: SeriesIn, done: list[GameIn], state: SeriesState) -> list[StreakEnded]:
    if len(done) < STREAK_GAMES or state.over:
        return []
    out = []
    for team in s.teams:
        bans = [
            {a.champion for a in g.actions if a.kind == "ban" and a.team == team and a.champion}
            for g in done[-STREAK_GAMES:]
        ]
        kept = set.intersection(*bans) - set(state.locked) - set(state.banned_now)
        out += [StreakEnded(team=team, champion=c, baseline=STREAK_BASELINE) for c in sorted(kept)]
    return out


def _new_on_stage(counts: CounterDao, s: SeriesIn, done: list[GameIn]) -> list[StageSummary]:
    played = {team: set(counts.team_champions(team, "played").get("", [])) for team in s.teams}
    out = []
    for number, g in enumerate(done, start=1):
        x, n = STAGE_RATES[min(number, max(STAGE_RATES))]
        league = Rate(x=x, n=n, unit=NEW_UNIT)
        for team in s.teams:
            picks = [a.champion for a in g.actions if a.kind == "pick" and a.team == team]
            new = [c for c in picks if c and c not in played[team]]
            out.append(
                StageSummary(
                    team=team,
                    game_number=number,
                    expected=len(picks) - len(new),
                    picks=len(picks),
                    new=new,
                    league=league,
                )
            )
    return out


def _answers(counts: CounterDao, current: GameIn, state: SeriesState) -> list[AnswersLeft]:
    unavailable = {*state.locked, *state.banned_now}
    unavailable |= {c for picks in state.picked_now.values() for c in picks}
    out = []
    for action in current.actions:
        if action.kind != "pick" or action.champion is None:
            continue
        champion = action.champion
        role = counts.main_role(champion)
        answers = [] if role is None else lane_answers(counts, role, champion)
        out.append(
            AnswersLeft(
                team=action.team,
                champion=champion,
                role=Role(role) if role else None,
                gone=[a.champion for a in answers if a.champion in unavailable],
                open=[a for a in answers if a.champion not in unavailable],
            )
        )
    return out


def _next_game(counts: CounterDao, s: SeriesIn, state: SeriesState) -> NextGame:
    if not s.games or state.over:
        return NextGame(test=CheckKey.next_game, teams={})
    taken = {*state.locked, *(c for picks in state.picked_now.values() for c in picks)}
    return NextGame(
        test=CheckKey.next_game,
        teams={team: next_game(counts, counts.lineup(team), taken) for team in s.teams},
    )


def build_ledger(counts: CounterDao, s: SeriesIn) -> Ledger:
    state = series_state(s)
    done = [g for g in s.games if _complete(g)]
    current = s.games[-1] if s.games and not _complete(s.games[-1]) else None
    locked = set(state.locked)
    gone = {*locked, *state.banned_now, *(c for picks in state.picked_now.values() for c in picks)}
    comfort = {team: _comfort(counts, team) for team in s.teams}
    games_left = 0 if state.over else s.best_of - len(done)
    return Ledger(
        locked=state.locked,
        banned=state.banned_now,
        next_game=_next_game(counts, s, state),
        comfort_left={
            team: comfort_left(c, locked, gone, _instead(counts, team, gone))
            for team, c in comfort.items()
        },
        coverage={
            team: cover({p: set(cs) - locked for p, cs in c.items()}, games_left)
            for team, c in comfort.items()
        },
        streak_ended=_streaks(s, done, state),
        new_on_stage=_new_on_stage(counts, s, done),
        answers_left=[] if current is None else _answers(counts, current, state),
    )
