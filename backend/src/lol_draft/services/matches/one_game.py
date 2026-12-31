from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.maps import EDGE, GAME_GRID
from lol_draft.core.numbers.evidence import Share
from lol_draft.dao.reads import one_game as reads
from lol_draft.dao.reads.games import games
from lol_draft.schemas.enums import Side, StepWho, TakeKind
from lol_draft.schemas.matches.one_game import Kill, LeadPoint, OneGameOut, Path, Seat, Step, Take
from lol_draft.services.matches.history import series_keys

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Row = dict[str, Any]


def _spot(r: Row) -> dict[str, float]:
    def middle(at: float) -> float:
        return round((int(min(max(at, 0.0), EDGE) * GAME_GRID) + 0.5) / GAME_GRID, 3)

    return {"u": middle(r["x"]), "v": middle(r["y"])}


def _find(store: Store, team: str, key: str, number: int) -> Row | None:
    keys = series_keys(store)
    return next(
        (
            g
            for g in games(store)
            if g["game_number"] == number
            and team in (g["blue"], g["red"])
            and keys.get(g["series"]) == key
        ),
        None,
    )


def _seats(rows: list[Row], team: str) -> list[Seat]:
    order = {role: i for i, role in enumerate(ROLES)}
    rows = sorted(rows, key=lambda r: (r["team"] != team, order.get(r["role"], len(ROLES))))
    return [
        Seat(
            who=_who(r, team),
            role=r["role"],
            name=r["name"],
            champion=r["champion"],
            kills=r["kills"],
            deaths=r["deaths"],
            assists=r["assists"],
            cs=r["cs"],
            gold=r["gold"],
            damage=r["damage"],
            vision=None if r["vision_score"] is None else round(r["vision_score"]),
        )
        for r in rows
    ]


def _who(r: Row, team: str) -> StepWho:
    return StepWho.team if r["team"] == team else StepWho.opponent


def _paths(store: Store, game: int, team: str, names: dict[str, str]) -> list[Path]:
    walked: dict[tuple[StepWho, str], list[Step]] = {}
    for r in reads.movement_of(store, game):
        steps = walked.setdefault((_who(r, team), names[r["player"]]), [])
        steps.append(Step(t=r["t"], **_spot(r)))
    return [Path(who=who, name=name, steps=steps) for (who, name), steps in walked.items()]


def build(store: Store, team: str, key: str, number: int) -> OneGameOut | None:
    found = _find(store, team, key, number)
    if found is None:
        return None
    game = found["game"]
    rows = reads.seats_of(store, game)
    names = {r["player"]: r["name"] for r in rows}
    seats = _seats(rows, team)
    red = team == found["red"]
    shown = set(TakeKind)
    return OneGameOut(
        key=key,
        game_number=number,
        opponent=found["blue"] if red else found["red"],
        side=Side.red if red else Side.blue,
        won=team == found["winner"],
        length_s=round((found["minutes"] or 0) * 60),
        detail=found["detail"],
        kills=Share(
            count=sum(s.kills for s in seats if s.who == StepWho.team),
            total=sum(s.kills for s in seats),
        ),
        seats=seats,
        gold=[
            LeadPoint(minute=r["minute"], gold_lead=r["gold_lead"])
            for r in reads.gold_of(store, game, team)
        ],
        takes=[
            Take(
                t=r["t"],
                who=_who(r, team),
                kind=TakeKind(r["kind"]),
                lane=r["lane"],
                dragon=r["dragon"],
            )
            for r in reads.takes_of(store, game)
            if r["kind"] in shown
        ],
        fights=[
            Kill(
                t=r["t"],
                who=_who(r, team),
                killer=names.get(r["killer"]),
                victim=names[r["victim"]],
                **_spot(r),
            )
            for r in reads.kills_of(store, game)
        ],
        paths=_paths(store, game, team, names),
        grid=GAME_GRID,
    )
