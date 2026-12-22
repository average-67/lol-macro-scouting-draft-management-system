from typing import TYPE_CHECKING

from lol_draft.core.draft import ORDER
from lol_draft.evaluate.draft_score import Lists, Score
from lol_draft.evaluate.instead import score_instead
from lol_draft.evaluate.lane_flag import score_lanes
from lol_draft.evaluate.next_game import score_next_game
from lol_draft.evaluate.plain_lists import league_list, team_list
from lol_draft.schemas.enums import EvalKind, Scope
from lol_draft.services.draft.scoring import SHOWN, Drafter, sureness
from lol_draft.services.draft.situation import Seat, Situation

if TYPE_CHECKING:
    from lol_draft.evaluate.played import Played


# lineup is (team, champion) -> player; the drafter wants team -> role -> player
def _seats(
    draft: list[dict], lineup: dict[tuple[str, str], str], teams: list[str]
) -> dict[str, dict[str, Seat]]:
    seats: dict[str, dict[str, Seat]] = {team: {} for team in teams}
    for a in draft:
        p = lineup.get((a["team"], a["champion"]))
        if a["kind"] == "pick" and a["role"] and p:
            seats[a["team"]][a["role"]] = Seat(p, p)
    return seats


def score_game(drafter: Drafter, played: Played, score: Score) -> None:
    draft = played.draft
    teams = list(dict.fromkeys(a["team"] for a in draft))
    seats = _seats(draft, played.lineup, teams)
    score_next_game(drafter, played, score)
    score_lanes(played, teams, score.lanes)
    score_instead(drafter, played, seats, score)
    gone = set(played.locked)
    picked: dict[str, list[tuple[str, str | None]]] = {team: [] for team in teams}
    for i, (a, step) in enumerate(zip(draft, ORDER, strict=True)):
        team = a["team"]
        s = Situation(
            team=team,
            opponent=next(x for x in teams if x != team),
            kind=step.kind,
            phase=step.phase,
            seq=step.seq,
            gone=frozenset(gone),
            picked={k: list(v) for k, v in picked.items()},
            lineups=seats,
            series_bans={k: frozenset(played.bans[(played.series, k)]) for k in teams},
        )
        if step.kind == "ban":
            _score_ban(drafter, played, i, s, score)
        else:
            _score_pick(drafter, played, i, s, score)
            picked[team].append((a["champion"], a["role"]))
        if a["champion"]:
            gone.add(a["champion"])


def _score_ban(drafter: Drafter, played: Played, i: int, s: Situation, score: Score) -> None:
    step, season, gone = ORDER[i], played.season, set(s.gone)
    game, actual = played.draft[i]["game"], played.draft[i]["champion"]
    names = Lists(
        [o.champion for o in drafter.bans(s)],
        league_list(drafter.c, "ban", step.phase, None, gone),
        team_list(drafter.c, s.team, step.phase, None, gone),
    )
    if actual:
        score.add(
            (season, EvalKind.ban_in_list, step.phase, Scope.all, SHOWN),
            hit=actual in names.ours,
            game=game,
            base=actual in names.league,
            team=actual in names.team,
        )
        score.step(season, step.seq, hit=actual in names.ours)
    score.record(played, step, s.team, actual, names.ours if actual else None)
    later = {x["champion"] for x in played.draft[i:] if x["champion"]}
    score.add_ban_names(
        (season, EvalKind.ban_names_gone, step.phase, Scope.all, SHOWN), names, later, game
    )


def _score_pick(drafter: Drafter, played: Played, i: int, s: Situation, score: Score) -> None:
    step, season, gone = ORDER[i], played.season, set(s.gone)
    a = played.draft[i]
    game, actual, role = a["game"], a["champion"], a["role"]
    lists, shares = drafter.pick_lists(s)
    mine = [o.champion for o in lists[role]] if role in lists else None
    score.record(played, step, s.team, actual, mine)
    if mine is not None:
        base = league_list(drafter.c, "pick", step.phase, role, gone)
        own = team_list(drafter.c, s.team, step.phase, role, gone)
        score.add(
            (season, EvalKind.pick_in_list, step.phase, Scope.all, SHOWN),
            hit=actual in mine,
            game=game,
            base=actual in base,
            team=actual in own,
        )
        score.step(season, step.seq, hit=actual in mine)
        if band := sureness(shares[role]):
            score.add(
                (season, EvalKind.pick_in_list, step.phase, Scope(band), SHOWN),
                hit=actual in mine,
                game=game,
            )
        score.add(
            (season, EvalKind.pick_first, step.phase, Scope.all, 1),
            hit=actual in mine[:1],
            game=game,
            base=actual in base[:1],
            team=actual in own[:1],
        )
    order = drafter.role_order(s, list(lists))
    if order and role:
        score.add(
            (season, EvalKind.role_first, step.phase, Scope.all, 1),
            hit=order[0] in _roles_at(played.draft, i),
            game=game,
        )


# the role of a pick; in a same-team double pick the order is arbitrary, so both roles of the pair
def _roles_at(draft: list[dict], i: int) -> set[str | None]:
    after = i + 1
    double = (
        draft[i - 1]["team"] != draft[i]["team"]
        and after < len(draft)
        and ORDER[after].kind == "pick"
        and ORDER[after].slot == ORDER[i].slot
    )
    return {draft[k]["role"] for k in ((i, after) if double else (i,))}
