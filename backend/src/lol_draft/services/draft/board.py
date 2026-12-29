from typing import TYPE_CHECKING

from lol_draft.core.draft import ORDER, PLAYER_GAMES, ROLES, TEAM_GAMES
from lol_draft.core.draft_strength import draft_strength
from lol_draft.core.evidence import Share
from lol_draft.core.windows import patch_key, patch_version
from lol_draft.schemas.board import Board, CountsWindow, Forecast, LaneMatch
from lol_draft.schemas.drafter import Option, StepOptions
from lol_draft.schemas.enums import Role, WindowKind
from lol_draft.schemas.rating import BoardWin, DraftChange, WinEstimate, WinStep
from lol_draft.schemas.window import Window
from lol_draft.services.draft.lanes import lane_edges
from lol_draft.services.draft.pool_mark import pool_owner
from lol_draft.services.draft.replies import after_list
from lol_draft.services.draft.scoring import Drafter
from lol_draft.services.draft.situation import Seat, Situation, took_at
from lol_draft.services.rating import estimate
from lol_draft.services.rules import series_state

if TYPE_CHECKING:
    from lol_draft.core.draft import Kind
    from lol_draft.dao.counters import CounterDao
    from lol_draft.schemas.rules import SeriesIn, SeriesState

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
                rank=0,
                met=Share(count=edge.behind if edge else 0, total=edge.met if edge else 0),
            )
        )
    order = sorted(range(len(out)), key=lambda i: -out[i].edge_gold)
    return [m.model_copy(update={"rank": order.index(i) + 1}) for i, m in enumerate(out)]


def window(counts: CounterDao) -> CountsWindow:
    patches = dict(sorted(counts.patches().items(), key=lambda x: (-x[1], x[0])))
    span = sorted(patches, key=patch_version)
    ends = [span[0], span[-1]] if span else []
    return CountsWindow(
        window=Window(
            key=patch_key(*ends) if ends else "",
            kind=WindowKind.meta,
            patches=ends,
        ),
        league_games=counts.games(),
        patches=patches,
        player_games=PLAYER_GAMES,
        team_games=TEAM_GAMES,
    )


# rating and side, moved by the picks made up to each step (the win_draft test's rule)
def board_win(counts: CounterDao, s: SeriesIn, state: SeriesState) -> BoardWin | None:
    ratings, names = counts.team_ratings(), {t: t for t in s.teams}
    weight, games, gain = counts.draft_term()
    actions = s.games[-1].actions if s.games else []
    records = counts.champion_records()

    def at(taken: int) -> WinEstimate | None:
        mine, theirs = (
            [a.champion for a in actions[:taken] if a.kind == "pick" and a.team == t and a.champion]
            for t in s.teams
        )
        gap = draft_strength(records, mine) - draft_strength(records, theirs)
        return estimate(ratings, *s.teams, names, (weight, gap))

    now = at(len(actions))
    if now is None:
        return None
    last = state.next.step if state.next else len(actions)
    steps = [step for i in range(1, last + 1) if (step := at(i)) is not None]
    return BoardWin(
        **now.model_dump(),
        steps=[WinStep(step=i, blue=x.blue, red=x.red) for i, x in enumerate(steps, 1)],
        draft_change=DraftChange(games=games, used=weight != 0, gain=gain),
    )


# a pick looks in its own role's player only; a ban in the enemy lineup, the option's role first
def with_pool_marks(counts: CounterDao, s: Situation, options: list[Option]) -> list[Option]:
    team = s.team if s.kind == "pick" else s.opponent
    marked = []
    for o in options:
        roles = [o.role] if s.kind == "pick" else [o.role, *ROLES]
        owner = pool_owner(counts, team, o.champion, roles)
        marked.append(o.model_copy(update={"in_pool_of": owner[1] if owner else None}))
    return marked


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
        "win": board_win(counts, s, state),
    }
    step, team = state.next, state.next_team
    if step is None or team is None:
        return Board.model_validate(board)
    opponent = next(x for x in s.teams if x != team)
    gone = set(state.locked) | set(state.banned_now)
    gone |= {c for cs in state.picked_now.values() for c in cs}
    previous = [(a.team, a.champion) for a in s.games[-2].actions] if len(s.games) > 1 else []
    situation = Situation(
        team=team,
        opponent=opponent,
        kind=ORDER[step.step - 1].kind,
        phase=step.phase,
        seq=step.step,
        gone=frozenset(gone),
        picked=picked,
        lineups={x: seats(counts, x) for x in s.teams},
        series_bans=_series_bans(s),
        same_turn=took_at(previous, s.games[-1].first_pick, step.step),
    )
    drafter = Drafter(counts)
    options = with_pool_marks(counts, situation, drafter.options(situation))
    before = [(a.kind, a.team, a.champion) for a in s.games[-1].actions]
    replies = (
        {
            f"after_{rule}": after_list(counts, team, rule, before, situation.gone)
            for rule in ("pick", "action")
        }
        if step.kind == "pick"
        else {}
    )
    roles = drafter.role_order(situation, drafter.open_roles(situation, team))
    board["options"] = StepOptions(
        team=team,
        kind=step.kind,
        phase=step.phase,
        step=step.step,
        options=options,
        role_order=[Role(r) for r in roles] if step.kind == "pick" else [],
        **replies,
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
    bans, picks = at("ban", 1, 1), at("pick", 1, 7)
    return Forecast(
        bans=with_pool_marks(counts, bans, drafter.bans(bans)),
        first_picks=with_pool_marks(counts, picks, drafter.first_picks(picks)),
    )
