from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any

from lol_draft.core.windows import ALL
from lol_draft.dao.reads.drafts import draft_steps
from lol_draft.dao.reads.games import games, window_games
from lol_draft.dao.reads.seats import player_rows
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from datetime import datetime

    from lol_draft.dao.store import Store


type Row = dict[str, Any]
type Step = tuple[int, str, str, str | None, str | None]


def latest_home(rows: list[dict[str, Any]]) -> dict[str, Any]:
    home = [r for r in rows if "Cross-Conference" not in (r["league"] or "")]
    return (home or rows)[-1]


@dataclass(slots=True)
class TeamGame:
    game: int
    team: str
    opponent: str
    event: str
    season: int | None
    number: int
    red: bool
    won: bool
    first_pick: bool
    after_loss: bool
    after_win: bool
    locked: frozenset[str]
    series: int
    taken: dict[str, int] = field(default_factory=dict)
    own: dict[tuple[str, int], set[str]] = field(default_factory=dict)
    role_seq: dict[str, int] = field(default_factory=dict)
    picks: dict[str, str] = field(default_factory=dict)
    order: dict[str, list[str | None]] = field(default_factory=dict)
    player_of: dict[str, str] = field(default_factory=dict)
    steps: list[Step] = field(default_factory=list)
    day: str = ""
    at: datetime | None = None
    patch: str | None = None
    kept: dict[str, set[str]] = field(default_factory=dict, init=False, repr=False, compare=False)

    def named(self, kind: str) -> set[str]:
        if kind not in self.kept:
            self.kept[kind] = {c for (k, _), cs in self.own.items() if k == kind for c in cs}
        return self.kept[kind]

    def present(self, champion: str) -> bool:
        return any(champion in cs for cs in self.own.values())


def league_rows[T: (TeamGame, dict[str, Any])](rows: list[T], team: str) -> list[T]:
    def sides(r: T) -> tuple[str, str]:
        return (r.team, r.opponent) if isinstance(r, TeamGame) else (r["blue"], r["red"])

    return [r for r in rows if team not in sides(r)]


def _shown_draft(actions: list[Row]) -> tuple[list[Step], dict[str, int]]:
    taken: dict[str, int] = {}
    for a in actions:
        if a["champion"] is not None:
            taken.setdefault(a["champion"], a["seq"])
    return [(a["seq"], a["kind"], a["team"], a["champion"], a["role"]) for a in actions], taken


def _add_own_draft(tg: TeamGame, actions: list[Row]) -> None:
    for a in actions:
        champion = a["champion"]
        if a["team"] != tg.team:
            continue
        tg.order.setdefault(a["kind"], []).append(champion)
        if champion is None:
            continue
        tg.own.setdefault((a["kind"], a["phase"]), set()).add(champion)
        if a["kind"] == "pick" and a["role"]:
            tg.role_seq[a["role"]] = a["seq"]
            tg.picks[a["role"]] = champion


def _players_of(store: Store) -> dict[tuple[int, str], dict[str, str]]:
    names: dict[tuple[int, str], dict[str, str]] = defaultdict(dict)
    for r in player_rows(store, ALL):
        names[r["game"], r["team"]][r["champion"]] = r["name"]
    return names


@kept
def team_games(store: Store, window: str) -> list[TeamGame]:
    if window != ALL:
        wanted = window_games(store, window)
        return [tg for tg in team_games(store, ALL) if tg.game in wanted]
    games_ = [g for g in games(store) if g["first_pick_team"] is not None]
    winners = {(g["series"], g["game_number"]): g["winner"] for g in games_}
    by_game: dict[int, list[Row]] = defaultdict(list)
    for a in draft_steps(store):
        by_game[a["game"]].append(a)
    names = _players_of(store)
    picked: dict[int, set[str]] = defaultdict(set)
    out = []
    for g in games_:
        actions = by_game.pop(g["game"], [])
        steps, taken = _shown_draft(actions)
        before = winners.get((g["series"], g["game_number"] - 1))
        locked = frozenset(picked[g["series"]])
        for team, other in ((g["blue"], g["red"]), (g["red"], g["blue"])):
            tg = TeamGame(
                game=g["game"],
                team=team,
                opponent=other,
                event=g["event"],
                season=g["season"],
                number=g["game_number"],
                red=team == g["red"],
                won=team == g["winner"],
                first_pick=team == g["first_pick_team"],
                after_loss=before is not None and before != team,
                after_win=before == team,
                locked=locked,
                series=g["series"],
                taken=taken,
                steps=steps,
                player_of=names.get((g["game"], team), {}),
                day=g["started_at"].date().isoformat(),
                at=g["started_at"],
                patch=g["patch"],
            )
            _add_own_draft(tg, actions)
            out.append(tg)
        picked[g["series"]] |= {a["champion"] for a in actions if a["kind"] == "pick"}
    return out


@kept
def player_rows_by(store: Store, window: str, column: str) -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in player_rows(store, window):
        out[r[column]].append(r)
    return out


@kept
def careers(store: Store) -> dict[str, tuple[int, bool]]:
    rows = player_rows(store, ALL)
    opening: dict[str, str] = {}
    first: dict[str, dict[str, Any]] = {}
    played: Counter[str] = Counter()
    for r in rows:
        opening.setdefault(r["league"], r["event"])
        first.setdefault(r["player"], r)
        played[r["player"]] += 1
    return {p: (played[p], r["event"] != opening[r["league"]]) for p, r in first.items()}
