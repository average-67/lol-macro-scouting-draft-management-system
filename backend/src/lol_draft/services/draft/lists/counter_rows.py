import math
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.pools import DRAFT_LEAGUE_GAMES, ROLES, bucket_counts, comfort_pools
from lol_draft.core.numbers.evidence import Evidence
from lol_draft.core.numbers.rating import READY, rated, with_fives
from lol_draft.dao.reads.drafts import Seen, seen
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.draft.lists.counts import Counts
from lol_draft.services.draft.lists.lanes import CHAMPION_K
from lol_draft.services.draft.replies import reply_rows

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable
    from datetime import datetime

    from lol_draft.core.numbers.tally import Tallies, Tally, TallyKey
    from lol_draft.dao.store import Store

type Rows = dict[str, list[dict[str, Any]]]

TEAM_DRAFT = ("team", "kind", "phase", "role", "champion", "k", "games")
TALLY = ("kind", "key", "slot", "champion", "slow", "shut", "fast", "fast_shut", "games")
OF_TEAMS = {"picks", "bans", "against", "side", "turn"}
MIN_COUNT = 2


def draft_rows(
    store: Store,
    teams: Collection[str],
    as_of: datetime | None = None,
    win_draft: TestNote | None = None,
) -> Rows:
    t = seen(store, as_of)
    counts = Counts.of(t)
    out = counter_rows(counts, teams, _names(t))
    out["draft_tally"] = tally_rows(counts.tallies(), teams, _names(t))
    out["draft_meta"] += patch_rows(t, counts.games())
    out |= team_rows(t, teams)
    out |= lane_rows(t)
    out["pick_reply"] = reply_rows(t, teams)
    out |= rating_rows(t, teams, win_draft)
    return out


def _names(t: Seen) -> dict[str, str]:
    return {p["player"]: p["name"] for p in t.players}


def counter_rows(
    c: Counts, teams: Collection[str], handles: dict[str, str], season: int | None = None
) -> Rows:
    season = c.season if season is None else season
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
        "team_versus": [],
        "role_slots": [],
    }
    for team, games in c.team_picks.items():
        if len(games) < MIN_COUNT or team not in teams:
            continue
        picks = Counter((ph, ch, r) for g in games for ch, ph, r in g)
        out["team_draft"] += [
            dict(zip(TEAM_DRAFT, (team, "pick", ph, r, ch, k, len(games)), strict=True))
            for (ph, ch, r), k in picks.items()
        ]
        done = c.team_bans.get(team, ())
        bans = Counter((ph, ch) for g in done for ch, ph in g)
        out["team_draft"] += [
            dict(zip(TEAM_DRAFT, (team, "ban", ph, None, ch, k, len(done)), strict=True))
            for (ph, ch), k in bans.items()
        ]
        against = c.against.get(team, ())
        shot = Counter((ph, ch) for g in against for ch, ph in g)
        out["team_draft"] += [
            dict(zip(TEAM_DRAFT, (team, "against", ph, None, ch, k, len(against)), strict=True))
            for (ph, ch), k in shot.items()
        ]
        slots = Counter((at, r) for g in c.role_slots.get(team, ()) for at, r in g)
        games_at = Counter()
        for (at, _), k in slots.items():
            games_at[at] += k
        out["role_slots"] += [
            {"team": team, "seq": at, "role": r, "k": k}
            for (at, r), k in slots.items()
            if games_at[at] >= MIN_COUNT
        ]
    for (team, opponent), games in c.versus.get(season, {}).items():
        if len(games) >= MIN_COUNT and team in teams and opponent in teams:
            held = Counter((ph, ch) for g in games for ch, ph in g)
            out["team_versus"] += [
                {
                    "team": team,
                    "opponent": opponent,
                    "phase": ph,
                    "champion": ch,
                    "k": k,
                    "games": len(games),
                }
                for (ph, ch), k in held.items()
            ]
    out["role_answers"] = [
        {"role": r, "enemy": e, "champion": ch, "k": k}
        for (r, e), cs in c.answered.items()
        if cs.total() >= MIN_COUNT
        for ch, k in cs.items()
    ]
    out["pairs"] = []
    for mate, cs in c.paired.items():
        by_role = Counter(r for (_, r) in cs.elements())
        out["pairs"] += [
            {"mate": mate, "role": r, "champion": ch, "k": k}
            for (ch, r), k in cs.items()
            if by_role[r] >= MIN_COUNT
        ]
    return out


def tally_rows(
    tallies: Tallies, teams: Collection[str], names: dict[str, str]
) -> list[dict[str, Any]]:
    kept: dict[TallyKey, Tally] = {}
    for (kind, key, slot), tally in tallies.held.items():
        if kind in OF_TEAMS and key not in teams:
            continue
        name = names.get(key) if kind == "own" else key
        if name is None:
            continue
        at = (kind, name, slot)
        if at not in kept or tally.at > kept[at].at:
            kept[at] = tally
    rows: list[tuple] = [
        ("home", team, 0, league, 0.0, 0.0, 0.0, 0.0, 0)
        for team, league in tallies.home.items()
        if team in teams
    ]
    for at, tally in kept.items():
        rows.append((*at, "", round(tally.n, 3), 0.0, round(tally.fast_n, 3), 0.0, tally.total))
        rows += [
            (*at, c, *(round(x, 3) for x in (y.slow, y.shut, y.fast, y.fast_shut)), y.games)
            for c, y in tally.read().items()
        ]
    return [dict(zip(TALLY, row, strict=True)) for row in rows]


def _pool(c: Counts, handles: dict[str, str]) -> list[dict[str, Any]]:
    pool: dict[str, tuple[int, dict[str, list[int]]]] = {}
    for player, history in c.player.items():
        handle = handles.get(player)
        if handle is None or len(history) < MIN_COUNT or len(history) <= pool.get(handle, (0,))[0]:
            continue
        counts = {}
        for champion, ks in bucket_counts(history).items():
            single = [i for i, k in enumerate(ks) if k == 1]
            if not single:
                counts[champion] = ks
                continue
            safe = [i for i, k in enumerate(ks) if k >= MIN_COUNT]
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
    rows = [g for g in t.games if g["game"] in drafted][-DRAFT_LEAGUE_GAMES:]
    patches = Counter(str(g["patch"]) for g in rows if g["patch"] is not None)
    return [
        {"kind": "patch", "key": p, "champion": "", "k": k, "games": games}
        for p, k in patches.most_common()
    ]


def team_rows(t: Seen, teams: Collection[str]) -> Rows:
    out: Rows = {"lineups": [], "team_champions": []}
    names = _names(t)
    players: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for p in t.players:
        players[p["team"]].append(p)
    for team in teams:
        lineup = _lineup(players[team], names)
        if not lineup:
            continue
        out["lineups"] += [{"team": team, "role": r, "player": p} for r, p in lineup.items()]
        current = set(lineup.values())
        sets = {
            "played": {"": sorted(_played(t, current))},
            "comfort": _comfort(t, current),
        }
        out["team_champions"] += [
            {"team": team, "kind": kind, "player": p, "champion": ch}
            for kind, by in sets.items()
            for p, champion_names in by.items()
            for ch in champion_names
        ]
    out["champion_roles"] = [
        {"champion": ch, "usual": usual, "main": main}
        for ch, (usual, main) in _champion_roles(t).items()
    ]
    return out


def _lineup(players: list[dict[str, Any]], names: dict[str, str]) -> dict[str, str]:
    latest: dict[str, str] = {}
    for p in players:
        if p["role"] is not None:
            latest.pop(p["role"], None)
            latest[p["role"]] = p["player"]
    roles = {player: role for role, player in latest.items()}
    seats = {role: player for player, role in roles.items()}
    return {r: names[seats[r]] for r in ROLES if r in seats}


def _comfort(t: Seen, names: set[str]) -> dict[str, list[str]]:
    pools = comfort_pools((p["name"], p["champion"]) for p in t.players if p["name"] in names)
    return {name: sorted(pool) for name, pool in pools.items()}


def _played(t: Seen, names: set[str]) -> set[str]:
    return {p["champion"] for p in t.players if p["name"] in names and p["champion"] is not None}


def _champion_roles(t: Seen) -> dict[str, tuple[str, str]]:
    counts: dict[str, Counter[str]] = {}
    for p in t.players:
        if p["champion"] is not None and p["role"] is not None:
            counts.setdefault(p["champion"], Counter())[p["role"]] += 1
    return {
        c: (n.most_common(1)[0][0], min(n, key=lambda r: (-n[r], r))) for c, n in counts.items()
    }


def lane_rows(t: Seen) -> Rows:
    book = LaneBook()
    book.add(t.players)
    return book.rows()


class LaneBook:
    def __init__(self) -> None:
        self.met: dict[tuple[str, str, str], list[float]] = defaultdict(list)

    def add(self, players: Iterable[dict[str, Any]]) -> None:
        lanes: dict[tuple[int, str], list[dict[str, Any]]] = defaultdict(list)
        for p in players:
            if p["role"] is not None and p["gold_15"] is not None and p["champion"] is not None:
                lanes[p["game"], p["role"]].append(p)
        for (_, role), rows in lanes.items():
            for a in rows:
                for b in rows:
                    if a["team"] != b["team"]:
                        self.met[role, a["champion"], b["champion"]].append(
                            b["gold_15"] - a["gold_15"]
                        )

    def rows(self) -> Rows:
        kept = {k: edges for k, edges in sorted(self.met.items()) if len(edges) >= MIN_COUNT}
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
            if n >= MIN_COUNT
        ]
        return {"lane_pairs": pairs, "lane_strength": strength}


def rating_rows(t: Seen, teams: Collection[str], win_draft: TestNote | None = None) -> Rows:
    played = [
        g
        for g in t.games
        if g["winner"] is not None and g["league"] is not None and g["season"] is not None
    ]
    if not played:
        return {"team_rating": [], "rating_fit": [], "champion_record": []}
    now = rated(with_fives(played, t.players), max(g["season"] for g in played))
    won = {g["game"]: g["winner"] for g in played}
    record: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for a in t.draft:
        if a["kind"] == "pick" and a["champion"] and a["game"] in won:
            record[a["champion"]][0] += a["team"] == won[a["game"]]
            record[a["champion"]][1] += 1
    note = win_draft or TestNote(key=CheckKey.win_draft, evidence=Evidence.untested)
    return {
        "champion_record": [
            {"champion": c, "games": n, "wins": w} for c, (w, n) in sorted(record.items())
        ],
        "team_rating": [
            {"team": team, "rating": now.strength(team), "games": n, "wins": now.wins[team]}
            for team, n in sorted(now.games.items())
            if team in teams and n >= READY
        ],
        "rating_fit": [
            {
                "scale": now.fit.scale,
                "side": now.fit.side,
                "weight": note.weight or 0.0,
                "games": note.games or 0,
                "gain": note.value or 0.0,
            }
        ],
    }
