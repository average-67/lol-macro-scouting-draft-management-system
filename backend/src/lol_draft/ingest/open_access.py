# GRID Open Access series states as a second source of the build database. A state holds the final
# game only (draft, sides, result, patch, length, final net worth): no timeline, so the minute
# stats, objectives, wards and positions stay empty for these rows. Only games of a starter data
# team are added, and on request the other games of the teams they met. Series the starter data
# already holds are compared with it instead.

import itertools
import json
import logging
import math
import re
from bisect import bisect_right
from collections import Counter, defaultdict
from compression import zstd
from dataclasses import dataclass
from datetime import datetime
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ROLES
from lol_draft.ingest.meta import league_of, season_of

if TYPE_CHECKING:
    from pathlib import Path

type Row = dict[str, Any]
type Json = dict[str, Any]

SOURCE = "open_access"
PLACEHOLDER = re.compile(r"^(player|unknown|tbd)\b|test", re.IGNORECASE)
TEAM_SIZE = 5
HISTORY_WEIGHT = 2  # a player's own role history counts twice a champion's
# draft phase as the build database numbers it: seats 1-12 phase 1, seats 13-20 phase 2
PHASE = {**dict.fromkeys(range(1, 13), 1), **dict.fromkeys(range(13, 21), 2)}
LENGTH_TOLERANCE_MIN = 1 / 60

log = logging.getLogger(__name__)


def _when(text: str | None) -> datetime | None:
    return datetime.fromisoformat(text) if text else None


def event_parts(name: str) -> tuple[str, str | None]:
    found = re.match(r"^(.*?)\s*\((.*)\)\s*$", name)
    if not found:
        return name.strip(), None
    return found.group(1).strip(), found.group(2).split(":")[0].strip()


@dataclass(frozen=True, slots=True)
class OpenGame:
    series: Json
    sid: str
    game: Json
    event: str
    stage: str | None
    sides: dict[str, str]  # side -> team
    winner: str

    @property
    def start(self) -> datetime | None:
        return _when(self.game.get("startedAt")) or _when(self.series.get("startedAt"))

    def since(self, day: datetime) -> bool:
        return self.start is not None and self.start >= day


class OpenStates:
    def __init__(self, folder: Path) -> None:
        self.folder = folder

    def games(self) -> list[OpenGame]:
        with zstd.open(self.folder / "catalog.json.zst", "rt", encoding="utf-8") as f:
            catalog = json.load(f)["series"]
        found = []
        for path in sorted((self.folder / "state").glob("*.json.zst")):
            with zstd.open(path, "rt", encoding="utf-8") as f:
                state = (json.load(f).get("data") or {}).get("seriesState")
            if not state or not state.get("valid") or not state.get("finished"):
                continue
            sid = path.name.split(".")[0]
            tournament = (catalog.get(sid) or {}).get("tournament") or {}
            event, stage = event_parts(tournament.get("name") or "")
            found += filter(
                None, (self._game(state, sid, g, event, stage) for g in state["games"] or [])
            )
        return found

    @staticmethod
    def _game(state: Json, sid: str, game: Json, event: str, stage: str | None) -> OpenGame | None:
        teams = game.get("teams") or []
        winners = [t["id"] for t in teams if t.get("won")]
        sides = {t.get("side"): t["id"] for t in teams}
        if not game.get("finished") or len(teams) != 2 or len(winners) != 1:  # noqa: PLR2004
            return None
        if set(sides) != {"blue", "red"}:
            return None
        return OpenGame(state, sid, game, event, stage, sides, winners[0])


# Role per player from champion and player role history; the best of the 120 seatings per team.
class RolePrior:
    def __init__(self) -> None:
        self.champion: dict[str, Counter[str]] = defaultdict(Counter)
        self.player: dict[str, Counter[str]] = defaultdict(Counter)

    def add(self, player: str, champion: str, role: str) -> None:
        self.champion[champion][role] += 1
        self.player[player][role] += 1

    @staticmethod
    def _log(counts: Counter[str], role: str) -> float:
        return math.log((counts[role] + 0.5) / (sum(counts.values()) + 0.5 * len(ROLES)))

    def seat(self, team: list[tuple[str, str]]) -> list[str]:
        def score(seating: tuple[str, ...]) -> float:
            return sum(
                self._log(self.champion[champion], role)
                + HISTORY_WEIGHT * self._log(self.player[player], role)
                for (player, champion), role in zip(team, seating, strict=True)
            )

        return list(max(itertools.permutations(ROLES), key=score))


class OpenRows:
    def __init__(self, prior: RolePrior) -> None:
        self.prior = prior

    def build(self, found: list[OpenGame]) -> dict[str, list[Row]]:
        out: dict[str, list[Row]] = defaultdict(list)
        for item in found:
            self._game(item, out)
        return out

    def _game(self, item: OpenGame, out: dict[str, list[Row]]) -> None:
        g = item.game
        start = item.start
        version = (g.get("titleVersion") or {}).get("name")
        minutes = ((g.get("clock") or {}).get("currentSeconds") or 0) / 60 or None
        actions = sorted(
            g.get("draftActions") or [], key=lambda action: int(action["sequenceNumber"])
        )
        picker: dict[tuple[str, str | None], str | None] = {}
        for t in g["teams"]:
            self._players(item, t, start, picker, out)
            out["teams"].append(
                {
                    "game": g["id"],
                    "team": t["id"],
                    "side": t.get("side"),
                    "minutes": minutes,
                    "started_at": start,
                    "win": t["id"] == item.winner,
                    "source": SOURCE,
                }
            )
            out["names"].append(
                {"team": t["id"], "name": (t.get("name") or "").strip() or None, "source": SOURCE}
            )
        for a in actions:
            seq, team = int(a["sequenceNumber"]), a["drafter"]["id"]
            champion = a["draftable"].get("name")
            out["draft"].append(
                {
                    "game": g["id"],
                    "seq": seq,
                    "kind": a["type"],
                    "team": team,
                    "champion": champion,
                    "phase": PHASE.get(seq),
                    "role": picker.get((team, champion)) if a["type"] == "pick" else None,
                    "started_at": start,
                    "source": SOURCE,
                }
            )
        out["games"].append(
            {
                "game": g["id"],
                "series": item.sid,
                "game_number": g.get("sequenceNumber"),
                "event": item.event,
                "league": league_of(item.event),
                "split": item.event,
                # an event name without a year ("CBLOL - COPA CBLOL") takes the year it was played
                "season": season_of(item.event) or (start.year if start else None),
                "stage": item.stage,
                "patch": ".".join(version.split(".")[:2]) if version else None,
                "started_at": start,
                "blue": item.sides["blue"],
                "red": item.sides["red"],
                "winner": item.winner,
                "first_pick_team": next(
                    (a["drafter"]["id"] for a in actions if a["type"] == "pick"), None
                ),
                "minutes": minutes,
                "source": SOURCE,
            }
        )

    def _players(
        self,
        item: OpenGame,
        team: Json,
        start: datetime | None,
        picker: dict[tuple[str, str | None], str | None],
        out: dict[str, list[Row]],
    ) -> None:
        active = [
            p
            for p in team.get("players") or []
            if p.get("participationStatus", "active") == "active" and p.get("character")
        ]
        pairs = [(p["id"], (p.get("character") or {}).get("name")) for p in active]
        whole = [(player, champion) for player, champion in pairs if champion]
        roles = (
            self.prior.seat(whole) if len(whole) == len(pairs) == TEAM_SIZE else [None] * len(pairs)
        )
        for position, (p, role) in enumerate(zip(active, roles, strict=True)):
            champion = (p.get("character") or {}).get("name")
            picker[team["id"], champion] = role
            out["players"].append(
                {
                    "game": item.game["id"],
                    "team": team["id"],
                    "player": p["id"],
                    "name": (p.get("name") or "").strip() or None,
                    "champion": champion,
                    "net_worth": p.get("netWorth"),
                    "started_at": start,
                    "win": team["id"] == item.winner,
                    "role": role,
                    "position": position,
                    "placeholder": bool(PLACEHOLDER.search(p.get("name") or "")),
                    "source": SOURCE,
                }
            )


# Older states carry no patch: a game takes the patch of the nearest earlier game that has one.
def _fill_patches(added: list[Row], held: list[Row]) -> None:
    known = sorted(
        (g["started_at"], g["patch"]) for g in (*held, *added) if g["started_at"] and g["patch"]
    )
    starts = [at for at, _ in known]
    for g in added:
        if g["patch"] is None and g["started_at"] is not None:
            before = bisect_right(starts, g["started_at"])
            g["patch"] = known[before - 1][1] if before else None


# The games both sources hold, compared field by field: how many of the starter data's games the
# state gives the same value for.
class Overlap:
    def __init__(self, grid: dict[str, list[Row]]) -> None:
        self.games = {g["game"]: g for g in grid["games"]}
        self.draft = {(a["game"], a["seq"]): a for a in grid["draft"]}
        self.players = {(p["game"], p["player"]): p for p in grid["players"]}

    def check(self, state: dict[str, list[Row]]) -> Counter[str]:
        found: Counter[str] = Counter()
        both = {g["game"] for g in state["games"]} & self.games.keys()
        for g in (g for g in state["games"] if g["game"] in both):
            mine = self.games[g["game"]]
            found["games"] += 1
            for field in ("blue", "red", "winner", "first_pick_team", "event", "stage", "patch"):
                found[field] += g[field] == mine[field]
            found["sides"] += (g["blue"], g["red"]) == (mine["blue"], mine["red"])
            found["length"] += self._same_length(g["minutes"], mine["minutes"])
        for a in (a for a in state["draft"] if a["game"] in both):
            found["draft_steps"] += 1
            mine = self.draft.get((a["game"], a["seq"]))
            found["draft_steps_same"] += bool(mine) and all(
                a[k] == mine[k] for k in ("kind", "team", "champion")
            )
        for p in (p for p in state["players"] if p["game"] in both):
            found["champions"] += 1
            mine = self.players.get((p["game"], p["player"]))
            found["champions_same"] += bool(mine) and p["champion"] == mine["champion"]
        return found

    @staticmethod
    def _same_length(a: float | None, b: float | None) -> bool:
        if a is None or b is None:
            return a == b
        return math.isclose(a, b, abs_tol=LENGTH_TOLERANCE_MIN)


@dataclass(frozen=True, slots=True)
class OpenResult:
    tables: dict[str, list[Row]]
    counts: Counter[str]


# the rows to add to the starter data's `grid` tables and the counts for the ingest report
class OpenAccess:
    def __init__(self, folder: Path, opponents_since: datetime | None = None) -> None:
        self.folder = folder
        self.opponents_since = opponents_since  # also add the games of opponents from this day on

    def available(self) -> bool:
        return (self.folder / "catalog.json.zst").is_file() and (self.folder / "state").is_dir()

    def _wanted(self, found: list[OpenGame], ours: set[str]) -> list[OpenGame]:
        met = [g for g in found if ours & set(g.sides.values())]
        if (day := self.opponents_since) is None:
            return met
        near = ours | {team for g in met if g.since(day) for team in g.sides.values()}
        return [
            g
            for g in found
            if ours & set(g.sides.values()) or (g.since(day) and near & set(g.sides.values()))
        ]

    def rows(self, grid: dict[str, list[Row]], grid_series: set[str]) -> OpenResult:
        found = OpenStates(self.folder).games()
        known = grid_series | {g["series"] for g in grid["games"]}
        ours = {g[side] for g in grid["games"] for side in ("blue", "red")}
        fresh = self._wanted([g for g in found if g.sid not in known], ours)
        both = [g for g in found if g.sid in known]
        prior = RolePrior()
        for p in grid["players"]:
            if p["role"] is not None and p["champion"] is not None:
                prior.add(p["player"], p["champion"], p["role"])
        # a second pass: champions and players seen only in the states learn from the first
        for p in OpenRows(prior).build(fresh)["players"]:
            if p["role"] is not None:
                prior.add(p["player"], p["champion"], p["role"])
        tables = OpenRows(prior).build(fresh)
        seen = {n["team"] for n in grid["names"]}
        _fill_patches(tables["games"], grid["games"])
        added = []
        for n in tables["names"]:
            if n["team"] not in seen:
                seen.add(n["team"])
                added.append(n)
        tables["names"] = added
        counts: Counter[str] = Counter()
        counts["open_access:states_games"] = len(found)
        counts["open_access:series_added"] = len({g.sid for g in fresh})
        counts["open_access:series_in_starter_data"] = len({g.sid for g in both})
        for name, rows in tables.items():
            counts[f"open_access:rows_{name}"] = len(rows)
        for name, n in Overlap(grid).check(OpenRows(prior).build(both)).items():
            counts[f"open_access:overlap_{name}"] = n
        return OpenResult(tables, counts)
