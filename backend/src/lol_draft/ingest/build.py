import hashlib
import logging
import math
import pickle
import re
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict
from pathlib import Path
from typing import TYPE_CHECKING, Any, NamedTuple

from lol_draft.core.draft import ORDER
from lol_draft.dao import build_store
from lol_draft.dao.build_schema import metadata
from lol_draft.ingest.event_rows import event_rows
from lol_draft.ingest.game import parse_feed
from lol_draft.ingest.meta import Meta
from lol_draft.ingest.open_access import OpenAccess
from lol_draft.ingest.players import join_players
from lol_draft.ingest.report import IngestReport
from lol_draft.ingest.roles import game_roles, vote
from lol_draft.ingest.teams import liquipedia_names, rename

if TYPE_CHECKING:
    from datetime import datetime

    from lol_draft.ingest.rows import GameRows

type Row = dict[str, Any]

SPOT_COLUMNS = ("ward_spots", "kill_spots", "death_spots")
STATS = (
    "game_role",
    "net_worth",
    "gold_15",
    "gold_10",
    "vision_score",
    "wards_cleared",
    "cs_15",
    "jungle_top",
    "gold_20",
    "damage_share",
    *(f"{n}_at_{m}" for n in ("cs", "xp") for m in (10, 15, 20)),
)

log = logging.getLogger(__name__)

PLACEHOLDER = re.compile("test", re.IGNORECASE)


# the modules that turn one feed into rows: a change to any of them reads every feed again
READERS = (
    "ingest/game.py",
    "ingest/game_rows.py",
    "ingest/stream.py",
    "ingest/metrics.py",
    "ingest/align.py",
    "ingest/rows.py",
    "ingest/timeline.py",
    "core/draft.py",
    "core/ultimates.py",
)


def reader_digest() -> str:
    package = Path(__file__).parents[1]
    return hashlib.sha256(b"".join((package / name).read_bytes() for name in READERS)).hexdigest()


class FeedJob(NamedTuple):
    feed: Path
    cache: Path  # where its games are kept between runs
    code: str  # `reader_digest()`

    # what the games depend on: the reading code and the feed as last written (two feeds of one
    # name in different folders would share a cache file, never its games)
    def key(self) -> tuple:
        found = self.feed.stat()
        return self.code, str(self.feed), found.st_size, found.st_mtime_ns


# A feed's games depend only on its job's key, so a rerun reads them back from the cache; the
# cache is ours, written beside the build database in `.cache/`.
def feed_games(job: FeedJob) -> list[GameRows]:
    path, key = job.cache / f"{job.feed.name}.pickle", job.key()
    if path.exists():
        with path.open("rb") as f:
            kept_key, found = pickle.load(f)  # noqa: S301 (our own cache file, never downloaded)
        if kept_key == key:
            return found
    found = parse_feed(job.feed)
    tmp = path.with_suffix(".tmp")
    with tmp.open("wb") as f:
        pickle.dump((key, found), f, protocol=pickle.HIGHEST_PROTOCOL)
    tmp.replace(path)
    return found


def read_feeds(meta: Meta, data_dir: Path, cache: Path, workers: int) -> list[GameRows]:
    played = {g["series"] for g in meta.games}
    files = [s["file"] for s in meta.series if s["series"] in played]
    cache.mkdir(parents=True, exist_ok=True)
    code = reader_digest()
    jobs = [FeedJob(data_dir / f, cache, code) for f in files if (data_dir / f).exists()]
    valid = {g["game"] for g in meta.games}
    out: list[GameRows] = []
    if workers == 1:
        for games in map(feed_games, jobs):
            out += [g for g in games if g.game in valid]
        return out
    # the largest feeds first, one at a time, so no worker is left with a big one at the end
    order = sorted(range(len(jobs)), key=lambda i: -jobs[i].feed.stat().st_size)
    with ProcessPoolExecutor(max_workers=workers) as pool:
        done = pool.map(feed_games, [jobs[i] for i in order])
        found = dict(zip(order, done, strict=True))
    for i in range(len(jobs)):
        out += [g for g in found[i] if g.game in valid]
    return out


def _feed_rows(feeds: list[GameRows]) -> dict[str, list[Row]]:
    draft, players, teams = [], [], []
    for g in feeds:
        draft += [
            {"game": g.game, "seq": s.seq, "kind": s.kind, "team": s.team, "champion": s.champion}
            for s in g.draft
        ]
        by_team = defaultdict(list)
        for p in g.players:
            by_team[p.team].append(p)
        for team in by_team.values():
            roles = game_roles(team, g.positions)
            players += [
                {
                    "game": g.game,
                    "player": p.player,
                    "game_role": roles.get(p.player),
                    "net_worth": p.net_worth,
                    "gold_15": p.gold_15,
                    "gold_10": p.gold_10,
                    "vision_score": p.vision_score,
                    "wards_cleared": p.wards_cleared,
                    "cs_15": p.cs_15,
                    "jungle_top": p.jungle_top,
                    "gold_20": p.gold_20,
                    "damage_share": p.damage_share,
                    **{
                        f"{n}_at_{m}": getattr(p, f"{n}_at_{m}")
                        for n in ("cs", "xp")
                        for m in (10, 15, 20)
                    },
                }
                for p in team
            ]
        teams += [
            {
                "game": g.game,
                "team": t.team,
                "side": t.side,
                "dragons": t.dragons,
                "first_tower": t.first_tower,
                "first_herald": t.first_herald,
                "first_dragon": t.first_dragon,
                "first_blood": t.first_blood,
                "first_grubs": t.first_grubs,
                "control_wards": t.control_wards,
                "control_wards_enemy": t.control_wards_enemy,
                "wards_bought": t.wards_bought,
                "late_grouped": t.late_grouped,
                "late_snapshots": t.late_snapshots,
                "first_blood_s": t.first_blood_s,
                "kills_10": t.kills_10,
                "first_scuttle": t.first_scuttle,
                "scuttle_side": t.scuttle_side,
                "first_epic": t.first_epic,
                "took_first_epic": t.took_first_epic,
                "barons": t.barons,
                "invade": t.invade,
                "gold_lead": t.gold_lead,
                "ward_grid": t.ward_grid,
                "early_grid": t.early_grid,
                "setup": t.setup,
                "objectives": t.objectives,
                "towers": t.towers,
                "plates": t.plates,
                **{k: [asdict(x) for x in getattr(t, k)] for k in SPOT_COLUMNS},
                "minutes": None if g.duration_s is None else g.duration_s / 60,
            }
            for t in g.teams
        ]
    return {"draft": draft, "players": players, "teams": teams}


def _equal(a: str | None, b: str | None) -> bool | None:
    return None if a is None or b is None else a == b


def assemble(meta: Meta, feeds: list[GameRows]) -> dict[str, list[Row]]:
    feed = _feed_rows(feeds)
    when = {g["game"]: g for g in meta.games}
    stats = {(p["game"], p["player"]): p for p in feed["players"]}
    players: list[Row] = []
    for position, r in enumerate(meta.rosters):
        if r["champion"] is None:  # listed, but another player played
            continue
        g = when[r["game"]]
        p = stats.get((r["game"], r["player"]), {})
        players.append(
            {
                **r,
                "position": position,
                **{k: p.get(k) for k in STATS},
                "started_at": g["started_at"],
                "event": g["event"],
                "win": _equal(r["team"], g["winner"]),
                "placeholder": None if r["name"] is None else bool(PLACEHOLDER.search(r["name"])),
            }
        )
    roles = vote(players)
    for p in players:
        p["role"] = roles.get((p["player"], p["event"], p["game"]))
        p.pop("event")
    phase = {s.seq: s.phase for s in ORDER}
    picker = {(p["game"], p["team"], p["champion"]): p["role"] for p in players}
    draft: list[Row] = [
        {
            **a,
            "phase": phase.get(a["seq"]),
            "role": picker.get((a["game"], a["team"], a["champion"]))
            if a["kind"] == "pick" and a["champion"] is not None
            else None,
            "started_at": when[a["game"]]["started_at"],
        }
        for a in feed["draft"]
        if a["game"] in when
    ]
    first_pick: dict[str, str] = {}
    for a in sorted((a for a in draft if a["kind"] == "pick"), key=lambda a: a["seq"]):
        first_pick.setdefault(a["game"], a["team"])
    minutes: dict[str, list[float | None]] = defaultdict(list)
    dragons: dict[str, list[int | None]] = defaultdict(list)
    for t in feed["teams"]:
        minutes[t["game"]].append(t["minutes"])
        dragons[t["game"]].append(t["dragons"])
    games = [
        {
            **g,
            "first_pick_team": first_pick.get(g["game"]),
            "minutes": max((m for m in minutes[g["game"]] if m is not None), default=None),
        }
        for g in meta.games
    ]
    by_team: dict[tuple[str, str], list[Row]] = defaultdict(list)
    for p in players:
        by_team[p["game"], p["team"]].append(p)
    teams = []
    for t in feed["teams"]:
        if t["game"] not in when:
            continue
        mine = by_team.get((t["game"], t["team"]), [])
        gold = [p["gold_15"] for p in mine]
        jungle = [p["jungle_top"] for p in mine if p["game_role"] == "jungle"]
        teams.append(
            {
                **t,
                "dragons_total": sum(d or 0 for d in dragons[t["game"]]),
                "gold_15": math.fsum(gold) if mine and None not in gold else None,
                "wards_cleared": sum(p["wards_cleared"] or 0 for p in mine) if mine else None,
                "vision_score": math.fsum(p["vision_score"] or 0.0 for p in mine) if mine else None,
                "jungle_top_start": jungle[0] if jungle else None,
                "started_at": when[t["game"]]["started_at"],
                "win": _equal(t["team"], when[t["game"]]["winner"]),
            }
        )
    for p in players:
        del p["jungle_top"]
    return {
        "games": games,
        "draft": draft,
        "players": players,
        "teams": teams,
        "names": meta.teams,
    }


# every column of every table in each row, so rows of two sources insert together
def _complete(rows: dict[str, list[Row]]) -> dict[str, list[Row]]:
    return {
        name: [{**dict.fromkeys(metadata.tables[name].c.keys()), **r} for r in found]
        for name, found in rows.items()
    }


def ingest(
    data_dir: Path,
    out: Path,
    workers: int = 1,
    open_access: Path | None = None,
    opponents_since: datetime | None = None,
) -> IngestReport:
    meta = Meta.load(data_dir)
    feeds = read_feeds(meta, data_dir, out.with_name("series"), workers)
    log.info("parsed %d games from feeds", len(feeds))
    tables = assemble(meta, feeds)
    rename(tables, liquipedia_names())
    events = event_rows(feeds, {g["game"] for g in meta.games})
    report = IngestReport()
    report.add_catalog(len(meta.series), meta.games, len(feeds))
    report.add_tables(tables)
    report.add_checks([g.draft_check for g in feeds], tables)
    report.add_tables(events)
    rows = {
        name: [{**r, "source": "grid"} for r in found]
        for name, found in {**tables, **events}.items()
    }
    if open_access is not None:
        _add_open_access(OpenAccess(open_access, opponents_since), tables, meta, rows, report)
    join_players(rows, rows["names"])
    rows["ingest_report"] = [{**r, "source": "grid"} for r in report.rows()]
    rows = _complete(rows)
    build_store.write(rows, out)
    report.write(out.with_name("ingest_report.json"))
    return report


def _add_open_access(
    source: OpenAccess,
    tables: dict[str, list[Row]],
    meta: Meta,
    rows: dict[str, list[Row]],
    report: IngestReport,
) -> None:
    if not source.available():
        log.info("open access folder not found (%s): second source skipped", source.folder)
        return
    found = source.rows(tables, {s["series"] for s in meta.series})
    for name, extra in found.tables.items():
        rows[name] += extra
    report.counts.update(found.counts)
    log.info(
        "open access: %d series already in grid skipped",
        found.counts["open_access:series_in_starter_data"],
    )
    log.info("open access: %d games added", len(found.tables["games"]))
