# The rows of the per-minute and per-event build tables, from the parsed games of a run.

import math
from collections import defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.ingest import items

if TYPE_CHECKING:
    from lol_draft.ingest.rows import GameRows, PlayerFeed, TeamFeed

type Row = dict[str, Any]

TABLES = (
    "player_checkpoints",
    "team_checkpoints",
    "kills",
    "level_ups",
    "objective_takes",
    "control_wards",
    "item_trades",
    "items_held",
    "ultimates",
    "inhibitors",
)


def _total(values: list[float | None]) -> float | None:
    return None if not values or None in values else math.fsum(v for v in values if v is not None)


def _team_checkpoints(g: GameRows, team: TeamFeed, mine: list[PlayerFeed]) -> list[Row]:
    out = []
    for minute in sorted({c.minute for p in mine for c in p.checkpoints}):
        at = [c for p in mine for c in p.checkpoints if c.minute == minute]
        out.append(
            {
                "game": g.game,
                "team": team.team,
                "minute": minute,
                "net_worth": _total([c.net_worth for c in at]),
                "xp": _total([c.xp for c in at]),
                "cs": _total([c.cs for c in at]),
                "gold_lead": team.gold_lead[minute - 1] if len(team.gold_lead) >= minute else None,
            }
        )
    return out


def _at(spot: tuple[float, float] | None, name: str) -> Row:
    return {f"{name}_x": spot and spot[0], f"{name}_y": spot and spot[1]}


def _item_rows(g: GameRows, team_of: dict[str, str], known: items.Catalog) -> dict[str, list[Row]]:
    trades = [
        {
            "game": g.game,
            "t": x.t,
            "kind": x.kind,
            "team": x.team,
            "player": x.player,
            **items.facts(known, x.item),
        }
        for x in g.trades
    ]
    bought = {(x.player, x.item) for x in g.trades if x.kind == "bought"}
    held = [
        {
            "game": g.game,
            "team": team_of.get(h.player),
            "player": h.player,
            **items.facts(known, h.item),
            "first_t": h.first_t,
            "at_end": h.at_end,
            "bought": (h.player, h.item) in bought,
            "quest_role": items.quest_role(h.item),
            "rune": items.RUNES.get(h.item),
        }
        for h in g.held
    ]
    return {"item_trades": trades, "items_held": held}


def event_rows(feeds: list[GameRows], valid: set[str]) -> dict[str, list[Row]]:
    out: dict[str, list[Row]] = {name: [] for name in TABLES}
    known = items.catalog()
    for g in feeds:
        if g.game not in valid:
            continue
        team_of = {p.player: p.team for p in g.players}
        by_team = defaultdict(list)
        for p in g.players:
            if p.champion is None:  # a listed substitute who did not play: zeros, not a player
                continue
            by_team[p.team].append(p)
            out["player_checkpoints"] += [
                {
                    "game": g.game,
                    "team": p.team,
                    "player": p.player,
                    "minute": c.minute,
                    "net_worth": c.net_worth,
                    "xp": c.xp,
                    "cs": c.cs,
                }
                for c in p.checkpoints
            ]
        for t in g.teams:
            out["team_checkpoints"] += _team_checkpoints(g, t, by_team[t.team])
        out["kills"] += [
            {
                "game": g.game,
                "t": k.t,
                "killer": k.killer,
                "victim": k.victim,
                "killer_team": k.killer_team,
                "victim_team": k.victim_team,
                "assists": k.assists,
                **_at(k.killer_at, "killer"),
                **_at(k.victim_at, "victim"),
            }
            for k in g.kills
        ]
        out["level_ups"] += [
            {
                "game": g.game,
                "team": team_of.get(u.player),
                "player": u.player,
                "level": u.level,
                "t": u.t,
            }
            for u in g.level_ups
        ]
        out["objective_takes"] += [
            {
                "game": g.game,
                "t": x.t,
                "kind": x.kind,
                "variant": x.variant,
                "team": x.team,
                "player": x.player,
                "lane": x.lane,
            }
            for x in g.takes
        ]
        out["control_wards"] += [
            {
                "game": g.game,
                "t": w.t,
                "kind": w.kind,
                "team": w.team,
                "player": w.player,
                **_at(w.at, "spot"),
            }
            for w in g.wards
        ]
        for name, rows in _item_rows(g, team_of, known).items():
            out[name] += rows
        out["ultimates"] += [
            {"game": g.game, "t": u.t, "team": u.team, "player": u.player} for u in g.ultimates
        ]
        out["inhibitors"] += [
            {
                "game": g.game,
                "t": i.t,
                "lane": i.lane,
                "team": i.team,
                "player": i.player,
                "back_t": i.back_t,
            }
            for i in g.inhibitors
        ]
    return out
