"""Reads the whole feed of every starter match: where each player was, who helped with each kill, Baron buffs.

    python feed.py

Only new or changed files are read. Result: work/feed.duckdb, only on this computer.
Open Access has no feed, so its games have none of this.
"""

import json, subprocess
from bisect import bisect_right
from collections import defaultdict

from finals import read_files

VERSION = 4  # raise after a change below: every file is read again
STEP = 5  # seconds between two places of a player
GAP = 10  # seconds: without a reading for longer, the place is not known
TABLES = {
    # part = the minute; xs and ys hold one place every STEP seconds, empty when dead or not known
    "movement": "sid varchar, game varchar, part smallint, player varchar, team varchar, xs varchar, ys varchar",
    "kills": "sid varchar, game varchar, round smallint, t double, victim varchar, helpers varchar, respawn smallint",
    "buffs": "sid varchar, game varchar, player varchar, name varchar, t double, until double",
    # deaths that are not a kill by an enemy, and coming back in the same round; `by` = who did it, when it was another player
    "life": "sid varchar, game varchar, round smallint, t double, player varchar, by_player varchar, kind varchar",
    "nexus": "sid varchar, game varchar, t double, side varchar, player varchar, turret varchar",  # the two towers at the nexus; side = who lost it
}
LIFE = {
    "player-selfkilled-player": "own death",
    "player-teamkilled-player": "team kill",
    "player-revived-player": "revived",
    "player-selfrevived-player": "self revived",
    "team-killed-player": "executed",
}
# the players start at their fountain; a feed that begins later gets the usual fountains
FOUNTAINS = {"blue": (499.0, 386.0), "red": (14445.0, 14316.0)}


class Track:
    """The readings of one player: places, and when the player died or came back."""

    def __init__(self) -> None:
        self.t, self.at, self.life = [], [], [(-1e9, True)]

    def place(self, t: float, x: float, y: float) -> None:
        if self.t and t <= self.t[-1]:
            if t == self.t[-1]:
                self.at[-1] = (x, y)
            return
        self.t.append(t)
        self.at.append((x, y))

    def alive(self, t: float, yes: bool) -> None:
        if self.life[-1][1] != yes:
            self.life.append((t, yes))

    def when(self, t: float, fast: float) -> tuple[float, float] | None:
        """The place at one moment, on the line between the readings around it. A jump (recall, teleport) is not a line."""
        if not self.life[bisect_right(self.life, (t, True)) - 1][1]:
            return None
        i = bisect_right(self.t, t)
        before, after = i - 1 if i else None, i if i < len(self.t) else None
        if before is not None and after is not None:
            t0, t1, (x0, y0), (x1, y1) = (
                self.t[before],
                self.t[after],
                self.at[before],
                self.at[after],
            )
            if t1 - t0 <= GAP:
                if ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5 > fast * (t1 - t0) + fast / 2:
                    return (x0, y0) if t - t0 <= t1 - t else (x1, y1)
                w = (t - t0) / (t1 - t0)
                return x0 + (x1 - x0) * w, y0 + (y1 - y0) * w
        if before is not None and t - self.t[before] <= GAP / 2:
            return self.at[before]
        if after is not None and self.t[after] - t <= GAP / 2:
            return self.at[after]
        return None


def lists(places: list, move=lambda x, y: (round(x), round(y))) -> tuple[str, str] | None:
    while places and places[-1] is None:
        places.pop()
    if not places:
        return None
    got = [p and move(*p) for p in places]
    return tuple(
        "[" + ",".join("NULL" if p is None else str(p[i]) for p in got) + "]" for i in (0, 1)
    )


def lines(path: str):
    p = subprocess.Popen(["zstd", "-dcq", path], stdout=subprocess.PIPE, text=True)
    yield from p.stdout
    if p.wait() != 0:
        raise RuntimeError(f"cannot read {path}")


def helpers(e: dict) -> str:
    got = (e["actor"].get("stateDelta") or {}).get("game") or {}
    return ",".join(h["playerId"] for h in got.get("killAssistsReceivedFromPlayer") or [])


def read_state(game: dict, tracks: dict, team_of: dict, t: float) -> None:
    for team in game.get("teams") or []:
        for p in team.get("players") or []:
            pid = p["id"]
            team_of[pid] = team["id"]
            if "alive" in p:
                tracks[pid].alive(t, bool(p["alive"]))
            if q := p.get("position"):
                tracks[pid].place(t, q["x"], q["y"])


def rows(job: tuple[str, str]) -> tuple:
    sid, path = job
    tracks, team_of, side, clock, kills, buffs, life, nexus, gone = (
        defaultdict(lambda: defaultdict(Track)),
        defaultdict(dict),
        {},
        {},
        [],
        [],
        [],
        [],
        set(),
    )
    game, start = None, defaultdict(dict)
    for line in lines(path):
        for e in json.loads(line)["events"]:
            kind = e["type"]
            if kind == "series-!started-game":
                gone.add(e["target"]["id"])
            for g in (e.get("seriesState") or {}).get("games") or []:
                game = g["id"]
                now = (g.get("clock") or {}).get("currentSeconds")
                if now is not None:
                    clock[game] = now
                t = clock.get(game, 0)
                for team in g.get("teams") or []:
                    if team.get("side") in FOUNTAINS:
                        side[game, team["id"]] = team["side"]
                    if t <= 20:
                        for p in team.get("players") or []:
                            if q := p.get("position"):
                                start[game, team["id"]].setdefault(p["id"], (q["x"], q["y"]))
                read_state(g, tracks[game], team_of[game], t)
            if game is None:
                continue
            t, who = clock.get(game, 0), e["actor"].get("id")
            if kind == "player-killed-player":
                back = ((e["target"].get("state") or {}).get("game") or {}).get(
                    "respawnClock"
                ) or {}
                kills.append(
                    (sid, game, 0, t, e["target"]["id"], helpers(e), back.get("currentSeconds"))
                )
            elif kind in LIFE:
                life.append(
                    (
                        sid,
                        game,
                        0,
                        t,
                        e["target"]["id"],
                        who if kind.startswith("player") and who != e["target"]["id"] else None,
                        LIFE[kind],
                    )
                )
            elif kind.endswith("destroyed-tower") and "-turret-base-" in e["target"]["id"]:
                turret = e["target"]["id"]
                # they come back after some minutes, so the same one can fall twice
                if "-!" in kind:
                    nexus.remove(
                        next(x for x in reversed(nexus) if x[1] == game and x[5] == turret)
                    )
                else:
                    nexus.append(
                        (
                            sid,
                            game,
                            t,
                            turret.split("-")[0],
                            who if e["actor"].get("type") == "player" else None,
                            turret,
                        )
                    )
            elif kind == "player-acquired-statusEffect":
                buffs.append(
                    [
                        sid,
                        game,
                        who,
                        (e["target"].get("state") or {}).get("name"),
                        t,
                        None,
                        e["target"]["id"],
                    ]
                )
            elif kind == "player-lost-statusEffect":
                for b in reversed(buffs):
                    if b[1] == game and b[2] == who and b[6] == e["target"]["id"] and b[5] is None:
                        b[5] = t
                        break
    moves = []
    for g, found in tracks.items():
        if g in gone:
            continue
        teams = {t: s for (x, t), s in side.items() if x == g}
        base = {}
        for t, s in teams.items():
            at = list(start[g, t].values())
            at = (
                (sum(p[0] for p in at) / len(at), sum(p[1] for p in at) / len(at))
                if at
                else FOUNTAINS[s]
            )
            base[s] = (
                at
                if abs(at[0] - FOUNTAINS[s][0]) + abs(at[1] - FOUNTAINS[s][1]) < 1000
                else FOUNTAINS[s]
            )
        if len(base) != 2:
            continue
        for pid, track in found.items():
            s = teams.get(team_of[g][pid])
            if s is None or len(track.t) < 2:
                continue
            # as the app's own map: 0, 0 is the own fountain, 1, 1 the enemy's, the top lane up the left
            (ox, oy), (ex, ey) = base[s], base["red" if s == "blue" else "blue"]
            dx, dy = ex - ox, ey - oy
            n = dx * dx + dy * dy
            bx, by = (-dy, dx) if dx + dy >= 0 else (dy, -dx)

            def move(x: float, y: float) -> tuple[float, float]:
                far, off = ((x - ox) * dx + (y - oy) * dy) / n, ((x - ox) * bx + (y - oy) * by) / n
                return round(far - off, 5), round(far + off, 5)

            step = STEP
            for minute in range(int(clock[g] // 60) + 1):
                got = lists(
                    [
                        track.when(minute * 60 + i * step, 700)
                        if minute * 60 + i * step <= clock[g]
                        else None
                        for i in range(60 // step)
                    ],
                    move,
                )
                if got:
                    moves.append((sid, g, minute, pid, team_of[g][pid], *got))
    return (
        sid,
        None,
        moves,
        [k for k in kills if k[1] not in gone],
        [b[:6] for b in buffs if b[1] not in gone],
        [x for x in life if x[1] not in gone],
        [x for x in nexus if x[1] not in gone],
    )


if __name__ == "__main__":
    read_files("feed", VERSION, TABLES, rows, starter_only=True, workers=5)
