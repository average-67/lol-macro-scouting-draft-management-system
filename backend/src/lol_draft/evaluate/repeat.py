# The repeat tests behind the macro claims (docs/evaluation.md; method in docs/backend-guide.md).

from bisect import bisect
from collections import defaultdict
from collections.abc import Callable, Hashable, Mapping
from dataclasses import dataclass
from math import isnan
from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.stats import cluster_bootstrap
from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads import detail_player_rows, team_rows
from lol_draft.schemas.enums import CheckKey, TestStatistic, Trend, Unit
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services import economy
from lol_draft.services.objectives import K, line, measured, with_opponent
from lol_draft.services.pools import proven_bans

if TYPE_CHECKING:
    from sqlalchemy import Engine

type Row = dict[str, Any]
type Entity = tuple[str | int, ...]
type Peer = tuple[str | int, ...]
type Flag = Callable[[Mapping[Entity, list[Row]]], dict[Entity, int]]

MIN_EARLIER = economy.GD15_WORD_GAMES  # earlier games an entity needs before a claim is read
WIN_BANDS = (0.3, 0.45, 0.55, 0.7)  # earlier win share cuts for the win-share-adjusted baseline
MIN_SHOWN = 100  # later games of the flagged: fewer cannot show a repeat or its absence


def number(row: Row, column: str) -> float | None:
    value = row.get(column)
    return None if value is None or isnan(value) else float(value)


# the claim is the sign of the shrunk value against its peers, past a gate, as the lines show it
def lines(column: str, k: float, gate: float = 0.0) -> Flag:
    def flag(earlier: Mapping[Entity, list[Row]]) -> dict[Entity, int]:
        peers = _peers(earlier)
        out = {}
        for entity, rows in earlier.items():
            made = line(rows, peers[_peer_key(rows)], column, k, total=len(rows))
            diff = made.shrunk - made.league
            out[entity] = int(diff > 0) - int(diff < 0) if len(rows) >= MIN_EARLIER else 0
            if abs(diff) < gate:
                out[entity] = 0
        return out

    return flag


def gd15_trend(earlier: Mapping[Entity, list[Row]]) -> dict[Entity, int]:
    word = {Trend.ahead: 1, Trend.behind: -1, Trend.even: 0}
    return {e: word.get(economy.gd15_trend(rows, []), 0) for e, rows in earlier.items()}


def _peer_key(rows: list[Row]) -> Peer:
    return rows[-1]["peer"]


def _peers(earlier: Mapping[Entity, list[Row]]) -> dict[Peer, list[Row]]:
    out: dict[Peer, list[Row]] = defaultdict(list)
    for rows in earlier.values():
        out[_peer_key(rows)].extend(rows)
    return out


@dataclass(frozen=True)
class Claim:
    name: str
    says: str  # what the API states, as the field and its codes
    unit: str
    value: Callable[[Row], float | None]
    flag: Flag
    entity: Callable[[Row], Entity] = lambda r: (r["team"],)
    peer: Callable[[Row], Peer] = lambda r: (r["league"],)  # the league the claim is read against
    scale: float = 1.0  # 100: a share, shown in points
    players: bool = False  # read over playergames, else teamgames
    who: str = "teams"
    record: bool = False  # read over every game, not only the games with in-game detail


def _column(column: str) -> Callable[[Row], float | None]:
    return lambda r: number(r, column)


def _share(name: str, says: str, column: str, k: float) -> Claim:
    return Claim(name, says, "points of share", _column(column), lines(column, k), scale=100)


CLAIMS = (
    Claim(
        "jungle_start_share",
        "jungle.team share, no verdict",
        "points of share",
        _column("top_start"),
        lines("top_start", 0),
        entity=lambda r: (r["team"], r["league"], r["season"]),
        peer=lambda r: (r["league"], r["season"]),
        scale=100,
        who="team-seasons",
    ),
    Claim("gd15", "economy.gd15 trend ahead, behind", "gold at 15:00", _column("gd15"), gd15_trend),
    _share(
        "dragon_share", "objectives.dragon_share, team against league", "dragon_share", K["dragon"]
    ),
    Claim(
        "control_wards",
        "objectives.control_wards, purchases per minute, team against league",
        "wards per minute",
        _column("bought_pm"),
        lines("bought_pm", K["bought"]),
    ),
    Claim(
        "vision",
        "objectives.vision, team against league",
        "score per minute",
        _column("vision_pm"),
        lines("vision_pm", K["vision"]),
    ),
    Claim(
        "wards_cleared",
        "objectives.wards_cleared, team against league",
        "wards per minute",
        _column("wards_pm"),
        lines("wards_pm", K["wards"]),
    ),
    _share("first_turret", "objectives.first_turret took", "first_tower", 0),
    _share("first_herald", "objectives.first_takes herald", "first_herald", 0),
    _share("first_dragon", "objectives.first_takes dragon", "first_dragon", 0),
    _share("first_grubs", "objectives.first_takes grubs", "first_grubs", 0),
    Claim(
        "outer_plates",
        "economy.outer_plates, team against league",
        "plates per game",
        _column("outer_plates"),
        lines("outer_plates", K["plates"]),
    ),
    Claim(
        "proven_bans",
        "fearless.proven_bans, team against league",
        "points of share",
        _column("proven_bans"),
        lines("proven_bans", 0),
        scale=100,
        record=True,
    ),
    Claim(
        "cs_15",
        "economy.players off (CS at 15:00, 0.5 or more off the role)",
        "CS at 15:00",
        _column("cs_15"),
        lines("cs_15", economy.K_CS, economy.CS_OFF),
        entity=lambda r: (r["team"], r["player"], r["role"]),
        peer=lambda r: (r["league"], r["role"]),
        players=True,
        who="players",
    ),
    Claim(
        "cs_15_line",
        "economy.players line, no gate",
        "CS at 15:00",
        _column("cs_15"),
        lines("cs_15", economy.K_CS),
        entity=lambda r: (r["team"], r["player"], r["role"]),
        peer=lambda r: (r["league"], r["role"]),
        players=True,
        who="players",
    ),
)


@dataclass(frozen=True)
class RepeatRow:
    name: str
    says: str
    unit: str
    teams: tuple[int, int]  # flagged, tested
    who: str
    games: int  # later games of the flagged
    series: int
    effect: float | None
    span: tuple[float, float] | None
    adjusted: float | None
    adjusted_span: tuple[float, float] | None
    scale: float
    game_unit: Unit


class _Means:
    def __init__(self) -> None:
        self.total: dict[Hashable, list[float]] = defaultdict(lambda: [0.0, 0])
        self.own: dict[tuple[Hashable, str | int], list[float]] = defaultdict(lambda: [0.0, 0])

    def add(self, key: Hashable, team: str | int, value: float) -> None:
        for cell in (self.total[key], self.own[key, team]):
            cell[0] += value
            cell[1] += 1

    def others(self, key: Hashable, team: str | int) -> float | None:
        total, own = self.total[key], self.own[key, team]
        return (total[0] - own[0]) / (total[1] - own[1]) if total[1] > own[1] else None


def _band(rows: list[Row]) -> int:
    share = sum(bool(r["win"]) for r in rows) / len(rows)
    return bisect(WIN_BANDS, share)


def _cell(row: Row) -> Hashable:
    return row["league"], row["split"], row.get("side") or row.get("role")


def _order(row: Row) -> tuple[Any, str]:
    return row["started_at"], row["game"]


def repeat_rows(rows: list[Row], claim: Claim, game_unit: Unit = Unit.teamgames) -> RepeatRow:
    by_entity: dict[Entity, list[Row]] = defaultdict(list)
    for r in sorted(rows, key=_order):  # from_build sorts once: sorting sorted rows is linear
        if (value := claim.value(r)) is not None:
            by_entity[claim.entity(r)].append(r | {"peer": claim.peer(r), "_value": value})
    halves = {e: (rs[: len(rs) // 2], rs[len(rs) // 2 :]) for e, rs in by_entity.items() if rs[1:]}
    earlier = {e: a for e, (a, _) in halves.items() if a}
    flags = claim.flag(earlier)
    plain, adjusted = _Means(), _Means()
    for e, (before, after) in halves.items():
        for r in after:
            plain.add(_cell(r), e[0], r["_value"] or 0.0)
            if before:
                adjusted.add((_cell(r), _band(before)), e[0], r["_value"] or 0.0)
    tests: dict[str, dict[str, list[float]]] = {
        "plain": defaultdict(lambda: [0.0, 0]),
        "adj": defaultdict(lambda: [0.0, 0]),
    }
    flagged = {e for e, d in flags.items() if d}
    games = 0
    for e in sorted(flagged):  # the draws must not follow the set's hash order
        before, after = halves[e]
        for r in after:
            value = r["_value"] or 0.0
            base = plain.others(_cell(r), e[0])
            adj = adjusted.others((_cell(r), _band(before)), e[0])
            games += base is not None
            for name, mean in (("plain", base), ("adj", adj)):
                if mean is not None:  # a thin cell of the adjusted baseline leaves the game out
                    cluster = tests[name][r["series"]]
                    cluster[0] += flags[e] * (value - mean)
                    cluster[1] += 1
    return RepeatRow(
        name=claim.name,
        says=claim.says,
        unit=claim.unit,
        teams=(len(flagged), len(halves)),
        who=claim.who,
        games=games,
        series=len(tests["plain"]),
        effect=_pooled(tests["plain"]),
        span=cluster_bootstrap([(x, int(n)) for x, n in tests["plain"].values()]),
        adjusted=_pooled(tests["adj"]),
        adjusted_span=cluster_bootstrap([(x, int(n)) for x, n in tests["adj"].values()]),
        scale=claim.scale,
        game_unit=game_unit,
    )


def _pooled(clusters: Mapping[str, list[float]]) -> float | None:
    n = sum(c[1] for c in clusters.values())
    return sum(c[0] for c in clusters.values()) / n if n else None


def _share_of_bans(proven: dict[tuple[str, str], tuple[int, int]], r: Row) -> float | None:
    x, n = proven.get((r["game"], r["team"]), (0, 0))
    return x / n if n else None


def team_claim_rows(
    rows: list[Row], proven: dict[tuple[str, str], tuple[int, int]] | None = None
) -> list[Row]:
    return [
        r
        | {
            "top_start": None if r["jungle_top_start"] is None else float(r["jungle_top_start"]),
            "proven_bans": _share_of_bans(proven or {}, r),
        }
        for r in with_opponent(measured(rows), measured(rows))
    ]


def player_claim_rows(rows: list[Row]) -> list[Row]:
    return [r for r in rows if r["role"]]


def from_build(build: Engine) -> list[RepeatRow]:
    with build.connect() as conn:
        teams = sorted(team_claim_rows(team_rows(conn, ALL), proven_bans(conn)), key=_order)
        players = sorted(player_claim_rows(detail_player_rows(conn, ALL)), key=_order)
    # a claim read from in-game detail scores the games with detail only; a record claim, all
    seen = [r for r in teams if r["detail"]]
    return [
        repeat_rows(players, c, Unit.playergames)
        if c.players
        else repeat_rows(teams if c.record else seen, c, Unit.teamgames)
        for c in CLAIMS
    ]


# the claims served with a test key of their own: held out when the adjusted interval is above 0
TESTED = {
    "cs_15_line": CheckKey.macro_cs15,  # the gated cs_15 flag is untestable (1/328 players)
    "gd15": CheckKey.macro_gd15,
    "vision": CheckKey.macro_vision,
    "wards_cleared": CheckKey.macro_wards_cleared,
    "control_wards": CheckKey.macro_control_wards,
    "outer_plates": CheckKey.macro_outer_plates,
    "proven_bans": CheckKey.proven_bans,
}


def served_tests(rows: list[RepeatRow]) -> list[TestNote]:
    out = []
    for r in rows:
        if r.name not in TESTED:
            continue
        evidence = Evidence.untested
        shown = r.adjusted is not None and r.adjusted_span is not None and r.games >= MIN_SHOWN
        if shown:
            evidence = Evidence.repeats if r.adjusted_span[0] > 0 else Evidence.history
        out.append(
            TestNote(
                key=TESTED[r.name],
                evidence=evidence,
                statistic=TestStatistic.gain if shown else None,
                value=round(r.adjusted, 4) if shown else None,
                low=round(r.adjusted_span[0], 4) if shown else None,
                high=round(r.adjusted_span[1], 4) if shown else None,
                hit=Share(count=r.teams[0], total=r.teams[1]),
                games=r.games,
                clusters=r.series,
            )
        )
    return out


def _points(value: float | None, scale: float) -> str:
    return "-" if value is None else f"{value * scale + 0.0:+.2f}"  # + 0.0: no "-0.00"


def _verdict(r: RepeatRow) -> str:
    if r.span is None or r.games < MIN_SHOWN:
        return "too few games to say"
    if r.span[0] <= 0:
        return "no repeat shown"
    if r.adjusted_span is None:
        return "repeats, win share not tested"
    if r.adjusted_span[0] > 0:
        return "repeats beyond win share"
    return "repeats, follows win share"


def _interval(span: tuple[float, float] | None, scale: float) -> str:
    return "-" if span is None else f"{_points(span[0], scale)} to {_points(span[1], scale)}"


INTRO = " ".join(
    [
        "Each team's games (a player's, for CS) are put in time order: the first half is earlier,",
        "the rest later. The claim is read on the earlier half with the rule the app uses (the",
        "same service code: shrunk value against the league, the 500 gold and 0.5 CS gates),",
        "then checked on the later half. The effect is the",
        "mean of later value minus the league's later mean (same league, split and side, or role;",
        "the team's own games left out), signed by the claim's direction, so above 0 means the",
        "claim held. The adjusted column uses a league baseline from teams with the same earlier",
        "win share (five bands: under 30%, to 45%, to 55%, to 70%, over 70%), which holds out team",
        "strength only coarsely, because win share is itself a noisy measure of it: a claim that",
        "survives the adjustment may still carry some strength (a game in a band cell with no",
        "other team is left out of the adjusted column). The interval is 95%, from 2000",
        "draws that resample whole series (seed 0). A claim repeats when its interval is above 0;",
        f"under {MIN_SHOWN} later games of the flagged the table does not judge. Share rows are in",
        "points of share; the jungle share is read per team and season. Rows without a gate in",
        "their name flag every team that is above or below its league, so they test the number",
        "itself; the gated rows test the verdict the app words.",
    ]
)


def to_markdown(rows: list[RepeatRow]) -> str:
    head = [
        "## What repeats: the macro claims",
        "",
        INTRO,
        "",
        (
            "| Claim | The API states | Flagged | Later games | Series | Effect | 95% interval "
            "| Adjusted | 95% interval | Result |"
        ),
        "| -- | -- | -- | -- | -: | -: | -- | -: | -- | -- |",
    ]
    body = [
        f"| {r.name} | {r.says} | {r.teams[0]}/{r.teams[1]} {r.who} | {r.games} {r.game_unit} "
        f"| {r.series} | {_points(r.effect, r.scale)} {r.unit} "
        f"| {_interval(r.span, r.scale)} | {_points(r.adjusted, r.scale)} "
        f"| {_interval(r.adjusted_span, r.scale)} | {_verdict(r)} |"
        for r in rows
    ]
    return "\n".join([*head, *body]) + "\n"
