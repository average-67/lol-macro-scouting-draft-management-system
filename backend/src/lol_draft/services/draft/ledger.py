from typing import TYPE_CHECKING

from lol_draft.core.draft import ORDER
from lol_draft.core.evidence import Share
from lol_draft.schemas.enums import Role
from lol_draft.schemas.ledger import (
    AnswersLeft,
    ComfortLeft,
    Coverage,
    GameStart,
    Ledger,
    NextGame,
    PlanCard,
    PoolGame,
    SeriesStatus,
    StageSummary,
)
from lol_draft.services.draft.lanes import lane_answers
from lol_draft.services.draft.next_game import INSTEAD, next_game, open_picks
from lol_draft.services.draft.plan import build_plan
from lol_draft.services.rules import series_state

if TYPE_CHECKING:
    from collections.abc import Callable

    from lol_draft.dao.counters import CounterDao
    from lol_draft.schemas.rules import GameIn, SeriesIn, SeriesState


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
    return Coverage(filled=filled, total=len(slots))


def _complete(g: GameIn) -> bool:
    return len(g.actions) == len(ORDER) and g.winner is not None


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
                denied=denied,
                instead=instead(player) if instead and denied else [],
            )
        )
    return out


# the open picks of a seat's player, by the rule `lol-draft evaluate` scores as `instead`
def _instead(counts: CounterDao, team: str, gone: set[str]) -> Callable[[str], list[str]]:
    roles = {player: role for role, player in counts.lineup(team).items()}
    return lambda player: open_picks(counts, player, roles[player], gone, INSTEAD)


def _new_on_stage(counts: CounterDao, s: SeriesIn, done: list[GameIn]) -> list[StageSummary]:
    played = {team: set(counts.team_champions(team, "played").get("", [])) for team in s.teams}
    out = []
    for number, g in enumerate(done, start=1):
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
        return NextGame(teams={})
    taken = {*state.locked, *(c for picks in state.picked_now.values() for c in picks)}
    return NextGame(
        teams={team: next_game(counts, counts.lineup(team), taken) for team in s.teams},
    )


def _plan(
    counts: CounterDao,
    s: SeriesIn,
    state: SeriesState,
    comfort: dict[str, dict[str, list[str]]],
) -> dict[str, list[PlanCard]]:
    if not s.games or state.over:
        return {}
    taken = {*state.locked, *(c for picks in state.picked_now.values() for c in picks)}
    open_ = {
        team: {p: (len([c for c in cs if c not in state.locked]), len(cs)) for p, cs in c.items()}
        for team, c in comfort.items()
    }
    return build_plan(counts, list(s.teams), range(len(s.games) + 1, s.best_of + 1), taken, open_)


# comfort champions still open at the start of each game played or in progress
def _pool_by_game(s: SeriesIn, comfort: dict[str, dict[str, list[str]]]) -> list[PoolGame]:
    out = []
    locked: set[str] = set()
    for number, g in enumerate(s.games, start=1):
        for team in s.teams:
            for player, champions in comfort[team].items():
                left = len([c for c in champions if c not in locked])
                out.append(
                    PoolGame(
                        game_number=number,
                        team=team,
                        player=player,
                        open=Share(count=left, total=len(champions)),
                    )
                )
        locked |= {a.champion for a in g.actions if a.kind == "pick" and a.champion}
    return out


def _side_by_game(s: SeriesIn) -> list[GameStart]:
    out = []
    holder = s.game1_holder
    for number, g in enumerate(s.games, start=1):
        out.append(
            GameStart(
                game_number=number,
                blue=g.blue,
                first_pick=g.first_pick,
                first_selection_holder=holder,
            )
        )
        if g.winner is not None:
            holder = next(t for t in s.teams if t != g.winner)
    return out


def build_ledger(counts: CounterDao, s: SeriesIn) -> Ledger:
    state = series_state(s)
    done = [g for g in s.games if _complete(g)]
    current = s.games[-1] if s.games and not _complete(s.games[-1]) else None
    locked = set(state.locked)
    gone = {*locked, *state.banned_now, *(c for picks in state.picked_now.values() for c in picks)}
    comfort = {team: _comfort(counts, team) for team in s.teams}
    games_left = 0 if state.over else s.best_of - len(done)
    return Ledger(
        state=SeriesStatus(
            best_of=s.best_of, game_number=state.game_number, wins=state.wins, over=state.over
        ),
        pool_by_game=_pool_by_game(s, comfort),
        side_by_game=_side_by_game(s),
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
        new_on_stage=_new_on_stage(counts, s, done),
        answers_left=[] if current is None else _answers(counts, current, state),
        plan=_plan(counts, s, state, comfort),
    )
