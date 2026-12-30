import math
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import DRAFT_LEAGUE_GAMES, ROLES, bucket_counts, comfort_pools
from lol_draft.core.evidence import Evidence
from lol_draft.core.rating import READY, rated, with_fives
from lol_draft.dao.build_reads.drafts import Seen, seen
from lol_draft.schemas.enums import CheckKey
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services.draft.counts import Counts
from lol_draft.services.draft.lanes import CHAMPION_K
from lol_draft.services.draft.replies import reply_rows
from lol_draft.services.rows import latest_home

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from sqlalchemy import Connection

    from lol_draft.core.tally import Tallies, Tally, TallyKey

type Rows = dict[str, list[dict[str, Any]]]

TEAM_DRAFT = ("team", "kind", "phase", "role", "champion", "k", "games")
TALLY = ("kind", "key", "slot", "champion", "slow", "shut", "fast", "fast_shut", "games")
OF_TEAMS = {"picks", "bans", "against", "side", "turn"}  # the tallies of one team
MIN_COUNT = 2  # statistical: a counter over one game is not a pattern


# Walk-forward: only games before `as_of` (all games when None).
def draft_rows(
    conn: Connection,
    slugs: dict[str, str],
    as_of: datetime | None = None,
    win_draft: TestNote | None = None,
) -> Rows:
    t = seen(conn, as_of)
    counts = Counts.of(t)
    out = counter_rows(counts, slugs, _names(t))
    out["draft_tally"] = tally_rows(counts.tallies(), slugs, _names(t))
    out["draft_meta"] += patch_rows(t, counts.games())
    out |= team_rows(t, slugs)
    out |= lane_rows(t)
    out["pick_reply"] = reply_rows(t, slugs)
    out |= rating_rows(t, slugs, win_draft)
    return out


# player ID -> his latest name
def _names(t: Seen) -> dict[str, str]:
    return {p["player"]: p["name"] for p in t.players}


# `season`: the season whose meetings of two teams are counted (default: the last game's)
def counter_rows(
    c: Counts, teams: dict[str, str], handles: dict[str, str], season: int | None = None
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
        against = c.against.get(team, ())
        shot = Counter((ph, ch) for g in against for ch, ph in g)
        out["team_draft"] += [
            dict(zip(TEAM_DRAFT, (key, "against", ph, None, ch, k, len(against)), strict=True))
            for (ph, ch), k in shot.items()
        ]
        slots = Counter((at, r) for g in c.role_slots.get(team, ()) for at, r in g)
        games_at = Counter()
        for (at, _), k in slots.items():
            games_at[at] += k
        out["role_slots"] += [
            {"team": key, "seq": at, "role": r, "k": k}
            for (at, r), k in slots.items()
            if games_at[at] >= MIN_COUNT
        ]
    for (team, opponent), games in c.versus.get(season, {}).items():
        if len(games) >= MIN_COUNT and team in teams and opponent in teams:
            held = Counter((ph, ch) for g in games for ch, ph in g)
            out["team_versus"] += [
                {
                    "team": teams[team],
                    "opponent": teams[opponent],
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


# of two players with one name, the one of more games is kept
def tally_rows(
    tallies: Tallies, teams: dict[str, str], names: dict[str, str]
) -> list[dict[str, Any]]:
    kept: dict[TallyKey, Tally] = {}
    for (kind, key, slot), tally in tallies.held.items():
        known = names if kind == "own" else teams if kind in OF_TEAMS else None
        name = key if known is None else known.get(key)
        if name is None:
            continue
        at = (kind, name, slot)
        if at not in kept or tally.at > kept[at].at:
            kept[at] = tally
    rows: list[tuple] = [
        ("home", teams[team], 0, league, 0.0, 0.0, 0.0, 0.0, 0)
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
        # shortcut: two players with one handle keep the longer history; rare, per-handle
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
            "comfort": _comfort(t, current),
        }
        out["team_champions"] += [
            {"team": key, "kind": kind, "player": p, "champion": ch}
            for kind, by in sets.items()
            for p, champion_names in by.items()
            for ch in champion_names
        ]
    out["champion_roles"] = [
        {"champion": ch, "usual": usual, "main": main}
        for ch, (usual, main) in _champion_roles(t).items()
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


def _comfort(t: Seen, names: set[str]) -> dict[str, list[str]]:
    pools = comfort_pools((p["name"], p["champion"]) for p in t.players if p["name"] in names)
    return {name: sorted(pool) for name, pool in pools.items()}


def _played(t: Seen, names: set[str]) -> set[str]:
    return {p["champion"] for p in t.players if p["name"] in names and p["champion"] is not None}


# each champion's most common role (first seen on ties) and most played role (ties by role name)
def _champion_roles(t: Seen) -> dict[str, tuple[str, str]]:
    counts: dict[str, Counter[str]] = {}
    for p in t.players:
        if p["champion"] is not None and p["role"] is not None:
            counts.setdefault(p["champion"], Counter())[p["role"]] += 1
    return {
        c: (n.most_common(1)[0][0], min(n, key=lambda r: (-n[r], r))) for c, n in counts.items()
    }


# each lane meeting from both sides; strength only from the published pairs (2+ meetings): over
# every pair it would give back the sum of the dropped one-meeting pairs
def lane_rows(t: Seen) -> Rows:
    book = LaneBook()
    book.add(t.players)
    return book.rows()


# the lane meetings of the games added so far: the walk-forward test adds each game as it is
# played instead of reading every earlier game again
class LaneBook:
    def __init__(self) -> None:
        self.met: dict[tuple[str, str, str], list[float]] = defaultdict(list)

    # the players of whole games
    def add(self, players: Iterable[dict[str, Any]]) -> None:
        lanes: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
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


# each team's rating after the latest game and the fitted scale and side, as the matchup and the
# board serve them; a team under READY games has none (a rating of a few games is not read)
# and the champions' wins and games, with the win_draft test's weight, games and gain
def rating_rows(t: Seen, slugs: dict[str, str], win_draft: TestNote | None = None) -> Rows:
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
            {"team": slugs[team], "rating": now.strength(team), "games": n, "wins": now.wins[team]}
            for team, n in sorted(now.games.items())
            if team in slugs and n >= READY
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
