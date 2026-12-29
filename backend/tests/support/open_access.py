# Fake Open Access states, written like the files `lol-draft open-access sync` keeps: a catalog
# and one series state per file, zstd-compressed.

import json
from compression import zstd
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ROLES
from support.grid import FakeGrid, FakeTeam
from support.grid import game as grid_game

if TYPE_CHECKING:
    from pathlib import Path

    from support.grid import FakeGame

type Json = dict[str, Any]

PICKS = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
OTHER = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
EVENT = "LEC - Spring 2026"
NEW = ["Ornn", "Xin Zhao", "Orianna", "Caitlyn", "Lulu"]
BANS = ["BanB0", "BanR0", "BanB1", "BanR1", "BanB2", "BanR2"]


# a team with ids derived from its name; `champions` in role order
def team(
    tid: str,
    name: str,
    champions: list[str],
    *,
    side: str,
    won: bool,
    players: list[str] | None = None,
) -> Json:
    names = players or [f"{name}{role}" for role in ROLES]
    return {
        "id": tid,
        "name": name,
        "side": side,
        "won": won,
        "players": [
            {
                "id": f"{tid}-{i}",
                "name": n,
                "participationStatus": "active",
                "character": {"name": c},
                "netWorth": 10000 + i,
            }
            for i, (n, c) in enumerate(zip(names, champions, strict=True))
        ],
    }


def game(
    gid: str, number: int, blue: Json, red: Json, *, seconds: int = 1800, patch: str = "16.1.3"
) -> Json:
    order = [blue, red, blue, red, blue, red]
    actions = [
        {
            "type": "ban",
            "sequenceNumber": str(i + 1),
            "drafter": {"id": t["id"]},
            "draftable": {"name": BANS[i]},
        }
        for i, t in enumerate(order)
    ]
    picks = [
        (t, p["character"]["name"])
        for t, ps in ((blue, blue["players"]), (red, red["players"]))
        for p in ps
    ]
    actions += [
        {
            "type": "pick",
            "sequenceNumber": str(7 + i),
            "drafter": {"id": t["id"]},
            "draftable": {"name": c},
        }
        for i, (t, c) in enumerate(picks)
    ]
    return {
        "id": gid,
        "sequenceNumber": number,
        "finished": True,
        "startedAt": "2026-03-01T10:00:00Z",
        "titleVersion": {"name": patch},
        "clock": {"currentSeconds": seconds},
        "teams": [blue, red],
        "draftActions": actions,
    }


def write(folder: Path, series: dict[str, tuple[str, list[Json]]]) -> None:
    (folder / "state").mkdir(parents=True)
    catalog = {sid: {"tournament": {"name": event}} for sid, (event, _) in series.items()}
    with zstd.open(folder / "catalog.json.zst", "wt") as f:
        json.dump({"series": catalog}, f)
    for sid, (_, games) in series.items():
        state = {
            "valid": True,
            "finished": True,
            "startedAt": "2026-03-01T09:00:00Z",
            "games": games,
        }
        with zstd.open(folder / "state" / f"{sid}.json.zst", "wt") as f:
            json.dump({"data": {"seriesState": state}}, f)


# the state of a game the fake GRID data holds too, as Open Access would give it
def of_fake(g: FakeGame, number: int) -> Json:
    def side(name: str) -> Json:
        t = g.team(name)
        return {
            "id": t.tid,
            "name": t.name,
            "side": name,
            "won": g.winner == name,
            "players": [
                {
                    "id": p.pid,
                    "name": p.name,
                    "participationStatus": "active",
                    "character": {"name": c},
                    "netWorth": 9000,
                }
                for p, c in zip(t.players, g.picks[name], strict=True)
            ],
        }

    actions = [
        {
            "type": kind,
            "sequenceNumber": str(i),
            "drafter": {"id": g.team(s).tid},
            "draftable": {"name": c},
        }
        for i, (kind, s, c) in enumerate(g.draft(), 1)
    ]
    return {
        "id": g.gid,
        "sequenceNumber": number,
        "finished": True,
        "startedAt": "2026-03-01T10:00:00Z",
        "titleVersion": {"name": f"{g.patch}.2"},
        "clock": {"currentSeconds": int(g.minutes * 60)},
        "teams": [side("blue"), side("red")],
        "draftActions": actions,
    }


# two starter games (series 1) and one Open Access game of Alpha in a second series
def world(tmp_path: Path) -> tuple[FakeGrid, Path]:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path / "grid")
    first = grid_game(a, b, PICKS, OTHER)
    second = grid_game(b, a, OTHER, PICKS, winner="red")
    grid.add(EVENT, datetime(2026, 3, 1, tzinfo=UTC), first, second)
    grid.write()
    ours = team(a.tid, a.name, NEW, side="blue", won=True)
    rival = team("9002", "Delta", OTHER, side="red", won=False)
    folder = tmp_path / "oa"
    write(
        folder,
        {
            grid.series[0].sid: (
                f"{EVENT} (Regular: Week 1)",
                [of_fake(first, 1), of_fake(second, 2)],
            ),
            "7001": (f"{EVENT} (Regular: Week 2)", [game("g-new", 1, ours, rival)]),
        },
    )
    return grid, folder
