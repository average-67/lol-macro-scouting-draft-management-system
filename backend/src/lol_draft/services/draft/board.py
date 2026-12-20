from typing import TYPE_CHECKING

from lol_draft.core.draft import PLAYER_GAMES, ROLES, TEAM_GAMES
from lol_draft.core.evidence import Share
from lol_draft.schemas.board import Board, CountsWindow, Forecast, LaneMatch
from lol_draft.schemas.drafter import After, Option, StepOptions, Why
from lol_draft.schemas.enums import Role, WhyCode
from lol_draft.services.draft.lanes import lane_edges
from lol_draft.services.draft.scoring import Drafter
from lol_draft.services.draft.situation import Seat, Situation
from lol_draft.services.rating import estimate
from lol_draft.services.rules import series_state

if TYPE_CHECKING:
    from lol_draft.core.draft import Kind
    from lol_draft.dao.counters import CounterDao
    from lol_draft.schemas.rules import ActionIn, SeriesIn

type Picked = dict[str, list[tuple[str, str | None]]]


# Flex picks follow this team's players before falling back to the league's usual role.
def fill_roles(
    picked: list[str], counts: CounterDao, lineup: dict[str, str]
) -> list[tuple[str, str | None]]:
    usual = counts.usual_roles()
    taken: set[str] = set()
    out: list[tuple[str, str | None]] = []
    for c in picked:
        plays = sorted(
            (
                (rate.count / rate.total, role)
                for role, player in lineup.items()
                if (rate := counts.shown_games(player, c)).count
            ),
            reverse=True,
        )
        roles = [r for _, r in plays] + [usual.get(c)]
        role = next((r for r in roles if r and r not in taken), None)
        if role:
            taken.add(role)
        out.append((c, role))
    return out


def seats(counts: CounterDao, team: str) -> dict[str, Seat]:
    return {role: Seat(p, p) for role, p in counts.lineup(team).items()}


def _series_bans(s: SeriesIn) -> dict[str, frozenset[str]]:
    bans: dict[str, set[str]] = {team: set() for team in s.teams}
    for g in s.games:
        if g.winner is None:
            continue
        for a in g.actions:
            if a.kind == "ban" and a.champion and a.team in bans:
                bans[a.team].add(a.champion)
    return {team: frozenset(v) for team, v in bans.items()}


# 17-D1 context only; it does not change the order
def _with_lane_edge(
    counts: CounterDao, options: list[Option], enemy: dict[str, str]
) -> list[Option]:
    out = []
    for o in options:
        role = o.role
        edge = lane_edges(counts, role, enemy[role]).get(o.champion) if role in enemy else None
        if role is None or edge is None:
            out.append(o)
            continue
        why = Why(
            code=WhyCode.lane_edge, subject=enemy[role], edge_gold=round(edge.edge), n=edge.met
        )
        out.append(o.model_copy(update={"why": [*o.why, why]}))
    return out


# the team's own history after the trigger known now: the enemy pick just made, the enemy bans
def _with_after(
    counts: CounterDao, options: list[Option], team: str, actions: list[ActionIn]
) -> list[Option]:
    triggers = [("ban", a.champion) for a in actions if a.kind == "ban" and a.team != team]
    if actions and actions[-1].kind == "pick" and actions[-1].team != team:
        triggers.append(("pick", actions[-1].champion))
    found = [
        (k, n, trigger, o.champion)
        for kind, trigger in triggers
        if trigger
        for replies, n in [counts.replies(team, kind, trigger)]
        for o in options
        if (k := replies.get(o.champion))
    ]
    best = {}
    for k, n, trigger, champion in sorted(found, key=lambda f: f[0]):
        best[champion] = After(trigger=trigger, count=k, total=n)
    return [o.model_copy(update={"after": best.get(o.champion)}) for o in options]


def lane_matches(counts: CounterDao, teams: tuple[str, str], picked: Picked) -> list[LaneMatch]:
    first, second = teams
    mine = {r: c for c, r in picked.get(first, []) if r}
    theirs = {r: c for c, r in picked.get(second, []) if r}
    out = []
    for role in [r for r in ROLES if r in mine and r in theirs]:
        edge = lane_edges(counts, role, theirs[role]).get(mine[role])
        out.append(
            LaneMatch(
                role=Role(role),
                champions={first: mine[role], second: theirs[role]},
                edge_gold=round(edge.edge) if edge else 0,
                met=Share(count=edge.behind if edge else 0, total=edge.met if edge else 0),
            )
        )
    return out


def window(counts: CounterDao) -> CountsWindow:
    return CountsWindow(
        league_games=counts.games(),
        patches=dict(sorted(counts.patches().items(), key=lambda x: (-x[1], x[0]))),
        player_games=PLAYER_GAMES,
        team_games=TEAM_GAMES,
    )


def build_board(counts: CounterDao, s: SeriesIn) -> Board:
    state = series_state(s)
    lineups = {team: counts.lineup(team) for team in s.teams}
    seen = sorted(
        set().union(*(counts.team_champions(t, "seen_split").get("", []) for t in s.teams))
    )
    picked = {x: fill_roles(state.picked_now.get(x, []), counts, lineups[x]) for x in s.teams}
    board = {
        "state": state,
        "lineups": {t: {Role(r): p for r, p in lineup.items()} for t, lineup in lineups.items()},
        "seen_this_split": seen,
        "lanes": lane_matches(counts, s.teams, picked),
        "win": estimate(counts.team_ratings(), *s.teams, {t: t for t in s.teams}),
    }
    step, team = state.next, state.next_team
    if step is None or team is None:
        return Board.model_validate(board)
    opponent = next(x for x in s.teams if x != team)
    gone = set(state.locked) | set(state.banned_now)
    gone |= {c for cs in state.picked_now.values() for c in cs}
    situation = Situation(
        team=team,
        opponent=opponent,
        kind=step.kind,
        phase=step.phase,
        seq=step.seq,
        gone=frozenset(gone),
        picked=picked,
        lineups={x: seats(counts, x) for x in s.teams},
        series_bans=_series_bans(s),
    )
    drafter = Drafter(counts)
    options = drafter.options(situation)
    if team == s.teams[0] and step.kind == "pick":
        options = _with_lane_edge(counts, options, {r: c for c, r in picked[opponent] if r})
    if step.kind == "pick":
        options = _with_after(counts, options, team, s.games[-1].actions)
    roles = drafter.role_order(situation, drafter.open_roles(situation, team))
    board["options"] = StepOptions(
        team=team,
        kind=step.kind,
        phase=step.phase,
        seq=step.seq,
        options=options,
        role_order=[Role(r) for r in roles] if step.kind == "pick" else [],
    )
    board["window"] = window(counts)
    return Board.model_validate(board)


# `gone`: champions locked by earlier games of the series (Fearless)
def forecast(
    counts: CounterDao, team: str, opponent: str, *, gone: frozenset[str] = frozenset()
) -> Forecast:
    lineups = {x: seats(counts, x) for x in (team, opponent)}

    def at(kind: Kind, phase: int, seq: int) -> Situation:
        picked: Picked = {team: [], opponent: []}
        return Situation(team, opponent, kind, phase, seq, gone, picked, lineups)

    drafter = Drafter(counts)
    return Forecast(
        bans=drafter.bans(at("ban", 1, 1)), first_picks=drafter.first_picks(at("pick", 1, 7))
    )
