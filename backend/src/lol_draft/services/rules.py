from lol_draft.core.draft import ORDER, Step
from lol_draft.core.errors import InvalidInput
from lol_draft.schemas.enums import ErrorCode, StepKind
from lol_draft.schemas.rules import GameIn, SeriesIn, SeriesState, StepOut


def _check_game(game: GameIn, teams: set[str], locked: set[str]) -> None:
    if {game.blue, game.red} != teams or game.first_pick not in teams:
        raise InvalidInput(ErrorCode.wrong_teams)
    if len(game.actions) > len(ORDER):
        raise InvalidInput(ErrorCode.too_many_actions, max=len(ORDER))
    second = game.red if game.first_pick == game.blue else game.blue
    seen: set[str] = set()
    for action, step in zip(game.actions, ORDER, strict=False):
        team = game.first_pick if step.slot == "A" else second
        if action.kind != step.kind or action.team != team:
            raise InvalidInput(ErrorCode.wrong_turn, step=step.seq, kind=step.kind, team=team)
        champion = action.champion
        if champion is None:
            if action.kind == "pick":
                raise InvalidInput(ErrorCode.invalid_draft_action, step=step.seq)
            continue
        if champion in locked:
            raise InvalidInput(ErrorCode.picked_earlier, champion=champion, step=step.seq)
        if champion in seen:
            raise InvalidInput(ErrorCode.banned_this_game, champion=champion, step=step.seq)
        seen.add(champion)
    if game.winner is not None and game.winner not in teams:
        raise InvalidInput(ErrorCode.invalid_winner)


def _step(step: Step) -> StepOut:
    return StepOut(step=step.seq, kind=StepKind(step.kind), phase=step.phase)


def is_complete(game: GameIn) -> bool:
    return len(game.actions) == len(ORDER) and game.winner is not None


def series_state(s: SeriesIn) -> SeriesState:
    teams = set(s.teams)
    if len(teams) != len(s.teams):
        raise InvalidInput(ErrorCode.same_team)
    needed = s.best_of // 2 + 1
    wins = dict.fromkeys(s.teams, 0)
    locked: set[str] = set()
    holder = s.game1_holder
    for index, game in enumerate(s.games):
        if max(wins.values()) >= needed:
            raise InvalidInput(ErrorCode.series_over, game=index)
        _check_game(game, teams, locked)
        last = index == len(s.games) - 1
        complete = is_complete(game)
        if not complete and not last:
            raise InvalidInput(ErrorCode.game_incomplete, game=index + 1)
        if complete:
            locked |= {a.champion for a in game.actions if a.kind == "pick" and a.champion}
            wins[game.winner or ""] += 1
            loser = next(t for t in s.teams if t != game.winner)
            holder = loser  # games 2+: the previous game's loser holds First Selection
    current = s.games[-1] if s.games else None
    in_progress = current is not None and not is_complete(current)
    over = max(wins.values()) >= needed
    if current is None or not in_progress:
        return SeriesState(
            locked=sorted(locked),
            banned_now=[],
            picked_now={t: [] for t in s.teams},
            next=None,
            next_team=None,
            holder=None if over else holder,
            game_number=len(s.games) + (0 if over else 1),
            wins=wins,
            over=over,
        )
    actions = current.actions
    second = current.red if current.first_pick == current.blue else current.blue
    upcoming = ORDER[len(actions)] if len(actions) < len(ORDER) else None
    if len(s.games) > 1:
        previous = s.games[-2]
        holder = next(t for t in s.teams if t != previous.winner)
    else:
        holder = s.game1_holder
    return SeriesState(
        locked=sorted(locked),
        banned_now=[a.champion for a in actions if a.kind == "ban" and a.champion],
        picked_now={
            t: [a.champion for a in actions if a.kind == "pick" and a.team == t and a.champion]
            for t in s.teams
        },
        next=_step(upcoming) if upcoming else None,
        next_team=None
        if upcoming is None
        else current.first_pick
        if upcoming.slot == "A"
        else second,
        holder=holder,
        game_number=len(s.games),
        wins=wins,
        over=False,
    )
