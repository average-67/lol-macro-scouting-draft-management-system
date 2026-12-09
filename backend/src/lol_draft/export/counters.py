# Only aggregates may ship; groups under two games are dropped.

import math
import re
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any

from sqlalchemy import func, select

from lol_draft.core.draft import META_GAMES, ROLES, bucket_counts
from lol_draft.core.floor import MIN_GAMES
from lol_draft.core.windows import slug
from lol_draft.dao import build_schema as bs
from lol_draft.schemas.catalog import ChampionEntry, TeamEntry
from lol_draft.services.draft.counts import Counts
from lol_draft.services.draft.lanes import CHAMPION_K
from lol_draft.services.rows import Seen, latest_home, seen

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import Connection, Row

type Rows = dict[str, list[dict[str, Any]]]

COMFORT_GAMES = 3
TEAM_DRAFT = ("team", "kind", "phase", "role", "champion", "k", "games")


# Data Dragon keys that are not the name with spaces and punctuation removed
ICON_KEYS = {
    "Bel'Veth": "Belveth",
    "Cho'Gath": "Chogath",
    "Kai'Sa": "Kaisa",
    "Kha'Zix": "Khazix",
    "LeBlanc": "Leblanc",
    "Nunu & Willump": "Nunu",
    "Renata Glasc": "Renata",
    "Vel'Koz": "Velkoz",
    "Wukong": "MonkeyKing",
}


def icon_key(name: str) -> str:
    return ICON_KEYS.get(name, re.sub(r"[^A-Za-z0-9]", "", name))


# Slug collisions resolve to the most recently active team.
def team_ids(conn: Connection) -> dict[str, str]:
    active = select(bs.teams.c.team, func.max(bs.teams.c.started_at).label("last")).group_by(
        bs.teams.c.team
    )
    found = active.subquery()
    query = (
        select(bs.names.c.team, bs.names.c.name)
        .join_from(bs.names, found, bs.names.c.team == found.c.team)
        .order_by(found.c.last, bs.names.c.team)
    )
    return {slug(name): team for team, name in conn.execute(query)}


def team_entries(conn: Connection, ids: dict[str, str]) -> list[TeamEntry]:
    shown = dict(conn.execute(select(bs.names.c.team, bs.names.c.name)).all())
    query = (
        select(bs.teams.c.team, bs.games.c.season, bs.games.c.event)
        .join_from(bs.teams, bs.games, bs.teams.c.game == bs.games.c.game)
        .where(bs.teams.c.team.in_(list(ids.values())))
        .order_by(bs.teams.c.started_at, bs.teams.c.game)
    )
    played: dict[str, list[Row]] = defaultdict(list)
    for r in conn.execute(query):
        played[r.team].append(r)
    out = []
    for key, team in ids.items():
        season = played[team][-1].season
        now = [r.event for r in played[team] if r.season == season]
        out.append(
            TeamEntry(
                slug=key,
                name=shown[team],
                season=season,
                events=list(dict.fromkeys(now)),
                games=len(now),
            )
        )
    return sorted(out, key=lambda e: e.name.lower())


def champions(conn: Connection) -> list[ChampionEntry]:
    query = select(bs.draft.c.champion).distinct().where(bs.draft.c.champion.is_not(None))
    return [ChampionEntry(name=n, icon=icon_key(n)) for n in sorted(conn.execute(query).scalars())]


# Walk-forward: only games before `as_of` (all games when None).
def draft_rows(conn: Connection, slugs: dict[str, str], as_of: datetime | None = None) -> Rows:
    t = seen(conn, as_of)
    counts = Counts.of(t)
    out = counter_rows(counts, slugs, _names(t))
    out["draft_meta"] += patch_rows(t, counts.games())
    out |= team_rows(t, slugs)
    out |= lane_rows(t)
    return out


# player ID -> his latest name
def _names(t: Seen) -> dict[str, str]:
    return {p["player"]: p["name"] for p in t.players}


def counter_rows(c: Counts, teams: dict[str, str], handles: dict[str, str]) -> Rows:
    meta = [("pick", r, ch, k) for r, cs in c.role_meta().items() for ch, k in cs.items()]
    meta += [("banned", "", ch, k) for ch, k in c.banned().items()]
    meta += [("ban", str(ph), ch, k) for ph in (1, 2) for ch, k in c.league_bans(ph).items()]
    out: Rows = {
        "draft_meta": [
            {"kind": kind, "key": key, "champion": ch, "k": k, "games": c.games()}
            for kind, key, ch, k in meta
        ],
        "player_pool": _pool(c, handles),
        "team_draft": [],
        "role_slots": [],
    }
    for team, games in c.team_picks.items():
        if len(games) < MIN_GAMES or team not in teams:
            continue
        key = teams[team]
        picks = Counter((ph, ch, r) for g in games for ch, ph, r in g)
        out["team_draft"] += [
            dict(zip(TEAM_DRAFT, (key, "pick", ph, r, ch, k, len(games)), strict=True))
            for (ph, ch, r), k in picks.items()
        ]
        done = c.team_bans.get(team, ())
        bans = Counter((ph, ch) for g in done for ch, ph in g)
        out["team_draft"] += [
            dict(zip(TEAM_DRAFT, (key, "ban", ph, None, ch, k, len(done)), strict=True))
            for (ph, ch), k in bans.items()
        ]
        slots = Counter((at, r) for g in c.role_slots.get(team, ()) for at, r in g)
        games_at = Counter()
        for (at, _), k in slots.items():
            games_at[at] += k
        out["role_slots"] += [
            {"team": key, "seq": at, "role": r, "k": k}
            for (at, r), k in slots.items()
            if games_at[at] >= MIN_GAMES
        ]
    out["role_answers"] = [
        {"role": r, "enemy": e, "champion": ch, "k": k}
        for (r, e), cs in c.answered.items()
        if cs.total() >= MIN_GAMES
        for ch, k in cs.items()
    ]
    out["pairs"] = []
    for mate, cs in c.paired.items():
        by_role = Counter(r for (_, r) in cs.elements())
        out["pairs"] += [
            {"mate": mate, "role": r, "champion": ch, "k": k}
            for (ch, r), k in cs.items()
            if by_role[r] >= MIN_GAMES
        ]
    return out


def _pool(c: Counts, handles: dict[str, str]) -> list[dict[str, Any]]:
    pool: dict[str, tuple[int, dict[str, list[int]]]] = {}
    for player, history in c.player.items():
        handle = handles.get(player)
        # shortcut: two players with one handle keep the longer history; rare, per-handle
        if handle is None or len(history) < MIN_GAMES or len(history) <= pool.get(handle, (0,))[0]:
            continue
        counts = {}
        for champion, ks in bucket_counts(history).items():
            single = [i for i, k in enumerate(ks) if k == 1]
            if not single:
                counts[champion] = ks
                continue
            safe = [i for i, k in enumerate(ks) if k >= MIN_GAMES]
            if not safe and len(single) == 1:
                continue
            target = min(safe or single, key=lambda i: (min(abs(i - j) for j in single), i))
            merged = ks.copy()
            for i in single:
                merged[i] = 0
            merged[target] += len(single)
            counts[champion] = merged
        pool[handle] = (len(history), counts)
    return [
        {"handle": h, "champion": ch, **{f"b{i}": k for i, k in enumerate(ks)}, "games": n}
        for h, (n, cs) in pool.items()
        for ch, ks in cs.items()
    ]


def patch_rows(t: Seen, games: int) -> list[dict[str, Any]]:
    drafted = {a["game"] for a in t.draft}
    rows = [g for g in t.games if g["game"] in drafted][-META_GAMES:]
    patches = Counter(str(g["patch"]) for g in rows if g["patch"] is not None)
    return [
        {"kind": "patch", "key": p, "champion": "", "k": k, "games": games}
        for p, k in patches.most_common()
    ]


def team_rows(t: Seen, slugs: dict[str, str]) -> Rows:
    out: Rows = {"lineups": [], "team_champions": []}
    names = _names(t)
    for team, key in slugs.items():
        lineup = _lineup(t, team, names)
        if not lineup:
            continue
        out["lineups"] += [{"team": key, "role": r, "player": p} for r, p in lineup.items()]
        current = set(lineup.values())
        sets = {
            "seen_split": {"": sorted(_seen_split(t, team))},
            "played": {"": sorted(_played(t, current))},
            "comfort": _comfort(t, team, current),
        }
        out["team_champions"] += [
            {"team": key, "kind": kind, "player": p, "champion": ch}
            for kind, by in sets.items()
            for p, champions in by.items()
            for ch in champions
        ]
    out["champion_roles"] = [
        {"champion": ch, "usual": usual, "main": main, "games": games}
        for ch, (usual, main, games) in _champion_roles(t).items()
    ]
    return out


# 11 R1: a player latest in two roles keeps the role of their latest game; exclude placeholders.
def _lineup(t: Seen, team: str, names: dict[str, str]) -> dict[str, str]:
    latest: dict[str, str] = {}  # role -> player, the latest game last
    for p in t.players:
        if p["team"] == team and not p["placeholder"] and p["role"] is not None:
            latest.pop(p["role"], None)
            latest[p["role"]] = p["player"]
    roles = {player: role for role, player in latest.items()}
    players = {role: player for player, role in roles.items()}
    return {r: names[players[r]] for r in ROLES if r in players}


def _plays(g: dict[str, Any], team: str) -> bool:
    return team in {g["blue"], g["red"]}


# 18-A A5: picks unseen in either team's latest league split are "new this split".
def _seen_split(t: Seen, team: str) -> set[str]:
    mine = [g for g in t.games if _plays(g, team)]
    if not mine:
        return set()
    last = latest_home(mine)
    games = {
        g["game"] for g in t.games if (g["league"], g["split"]) == (last["league"], last["split"])
    }
    return {a["champion"] for a in t.draft if a["game"] in games and a["champion"] is not None}


def _comfort(t: Seen, team: str, names: set[str]) -> dict[str, list[str]]:
    game = {g["game"]: g for g in t.games}
    mine = [game[p["game"]] for p in t.players if p["team"] == team]
    if not mine:
        return {}
    last = latest_home(mine)
    counts = Counter(
        (p["name"], p["champion"])
        for p in t.players
        if p["name"] in names
        and p["champion"] is not None
        and (game[p["game"]]["league"], game[p["game"]]["season"])
        == (last["league"], last["season"])
    )
    out: dict[str, list[str]] = defaultdict(list)
    for (name, champion), n in sorted(counts.items()):
        if n >= COMFORT_GAMES:
            out[name].append(champion)
    return out


def _played(t: Seen, names: set[str]) -> set[str]:
    return {p["champion"] for p in t.players if p["name"] in names and p["champion"] is not None}


# each champion's most common role (first seen on ties) and most played role (ties by role name)
def _champion_roles(t: Seen) -> dict[str, tuple[str, str, int]]:
    counts: dict[str, Counter[str]] = {}
    games: dict[str, set[str]] = defaultdict(set)
    for p in t.players:
        if p["champion"] is not None and p["role"] is not None:
            counts.setdefault(p["champion"], Counter())[p["role"]] += 1
            games[p["champion"]].add(p["game"])
    return {
        c: (n.most_common(1)[0][0], min(n, key=lambda r: (-n[r], r)), len(games[c]))
        for c, n in counts.items()
        if len(games[c]) >= MIN_GAMES
    }


# each lane meeting from both sides; strength only from the published pairs (2+ meetings): over
# every pair it would give back the sum of the dropped one-meeting pairs
def lane_rows(t: Seen) -> Rows:
    lanes: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    for p in t.players:
        if p["role"] is not None and p["gold_15"] is not None and p["champion"] is not None:
            lanes[p["game"], p["role"]].append(p)
    met: dict[tuple[str, str, str], list[float]] = defaultdict(list)
    for (_, role), rows in lanes.items():
        for a in rows:
            for b in rows:
                if a["team"] != b["team"]:
                    met[role, a["champion"], b["champion"]].append(b["gold_15"] - a["gold_15"])
    kept = {k: edges for k, edges in sorted(met.items()) if len(edges) >= MIN_GAMES}
    pairs = [
        {
            "role": role,
            "champion": champion,
            "opponent": opponent,
            "n": len(edges),
            "behind": sum(e > 0 for e in edges),
            "total": math.fsum(edges),
        }
        for (role, champion, opponent), edges in kept.items()
    ]
    games: Counter[tuple[str, str]] = Counter()
    totals: dict[tuple[str, str], list[float]] = defaultdict(list)
    for (role, champion, _), edges in kept.items():
        games[role, champion] += len(edges)
        totals[role, champion].append(math.fsum(edges))
    strength = [
        {
            "role": role,
            "champion": champion,
            "games": n,
            "strength": -math.fsum(totals[role, champion]) / (n + CHAMPION_K),
        }
        for (role, champion), n in games.items()
        if n >= MIN_GAMES
    ]
    return {"lane_pairs": pairs, "lane_strength": strength}
