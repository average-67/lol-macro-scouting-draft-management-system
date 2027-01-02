from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.maps import EDGE, SHOWN_GRID
from lol_draft.core.numbers.evidence import Share
from lol_draft.dao.reads import one_game as reads
from lol_draft.dao.reads.games import games
from lol_draft.schemas.enums import MinorKind, Side, StepWho, TakeKind
from lol_draft.schemas.matches.one_game import (
    Bought,
    Kill,
    LeadPoint,
    Level,
    Minor,
    Moment,
    OneGameOut,
    Path,
    Seat,
    Spot,
    Step,
    Take,
    Ward,
)
from lol_draft.services.matches.history import series_keys

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Row = dict[str, Any]


def _spot(r: Row, x: str = "x", y: str = "y") -> dict[str, float]:
    def middle(at: float) -> float:
        return round((int(min(max(at, 0.0), EDGE) * SHOWN_GRID) + 0.5) / SHOWN_GRID, 3)

    return {"u": middle(r[x]), "v": middle(r[y])}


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


def _done(r: Row, seats: dict[str, Row], team: str) -> dict[str, Any]:
    seat = seats[r["player"]]
    return {"t": r["t"], "who": _who(seat, team), "name": seat["name"]}


def _minor(r: Row, team: str, names: dict[str, str]) -> Minor:
    plate = r["kind"] == MinorKind.plate
    return Minor(
        t=r["t"],
        who=_who(r, team),
        kind=MinorKind(r["kind"]),
        name=names.get(r["player"]),
        lane=r["lane"][:-1] if plate else None,
        tier=int(r["lane"][-1]) if plate else None,
    )


def build(store: Store, team: str, key: str, number: int) -> OneGameOut | None:
    found = _find(store, team, key, number)
    if found is None:
        return None
    game = found["game"]
    rows = reads.seats_of(store, game)
    names = {r["player"]: r["name"] for r in rows}
    seats = _seats(rows, team)
    red = team == found["red"]
    shown, small = set(TakeKind), set(MinorKind)
    takes = reads.takes_of(store, game)
    players = {r["player"]: r for r in rows}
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
                name=names.get(r["player"]),
                lane=r["lane"],
                dragon=r["dragon"],
            )
            for r in takes
            if r["kind"] in shown
        ],
        fights=[
            Kill(
                t=r["t"],
                who=_who(r, team),
                killer=names.get(r["killer"]),
                victim=names[r["victim"]],
                assists=[names[a] for a in r["assisters"] or [] if a in names],
                origin=None
                if r["killer_x"] is None or r["killer_y"] is None
                else Spot(**_spot(r, "killer_x", "killer_y")),
                back_s=r["back_s"],
                **_spot(r),
            )
            for r in reads.kills_of(store, game)
        ],
        paths=_paths(store, game, team, names),
        grid=SHOWN_GRID,
        minor=[_minor(r, team, names) for r in takes if r["kind"] in small],
        wards=[
            Ward(t=r["t"], who=_who(r, team), **_spot(r, "map_x", "map_y"))
            for r in reads.wards_of(store, game)
        ],
        ultimates=[Moment(**_done(r, players, team)) for r in reads.ultimates_of(store, game)],
        levels=[
            Level(level=r["level"], **_done(r, players, team)) for r in reads.levels_of(store, game)
        ],
        items=[
            Bought(item=r["item"], icon=int(r["item_id"]), **_done(r, players, team))
            for r in reads.items_of(store, game)
        ],
    )
