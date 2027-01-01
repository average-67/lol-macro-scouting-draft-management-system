import json
from collections import Counter
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from grid_loader.read.models import Assists, Json, Numbers

COUNTED_LISTS = {
    "objectives": ("type", "completionCount"),
    "unitKills": ("unitName", "count"),
    "multikills": ("numberOfKills", "count"),
    "weaponKills": ("weaponName", "count"),
}
DRAGONS = ("Infernal", "Mountain", "Cloud", "Ocean", "Hextech", "Chemtech")
OBJECTIVES = {
    "dragons": (*(f"slay{kind}Drake" for kind in DRAGONS), "slayElderDragon"),
    "barons": ("slayBaron",),
    "grubs": ("slayVoidGrub",),
    "heralds": ("slayRiftHerald",),
    "inhibitors": ("destroyFortifier",),
    "towers": ("destroyTower",),
    "atakhans": ("slayVoraciousAtakhan", "slayRuinousAtakhan", "slayThornboundAtakhan"),
}
MULTIKILLS = {"double_kills": "2", "triple_kills": "3", "quadra_kills": "4", "penta_kills": "5"}


def counted(state: Json, name: str) -> dict[str, Any]:
    key, count = COUNTED_LISTS[name]
    found = state.get(name) or {}
    return found if isinstance(found, dict) else {str(x[key]): x[count] for x in found}


def stats(state: Json) -> str:
    out: Json = {k: v for k, v in state.items() if isinstance(v, bool | int | float)}
    lists = {name: counted(state, name) for name in COUNTED_LISTS}
    out |= {name: found for name, found in lists.items() if found}
    items = (state.get("inventory") or {}).get("items")
    if items:
        out["items"] = [item["name"] for item in items]
    if power_plays := state.get("baronPowerPlays"):
        out["baronPowerPlays"] = [play["value"] for play in power_plays]
    return json.dumps(out, separators=(",", ":"))


def team_numbers(state: Json) -> Numbers:
    done = counted(state, "objectives")
    return {"kills": _whole(state.get("kills")) or 0} | {
        column: sum(done.get(name) or 0 for name in names) for column, names in OBJECTIVES.items()
    }


def baron_buff_gold(state: Json) -> int | None:
    power_plays = state.get("baronPowerPlays")
    if not power_plays and state.get("forwardPercentage") is None:
        return None
    return sum(round(play["value"]) for play in power_plays or [])


def player_numbers(state: Json) -> Numbers:
    units, multikills = counted(state, "unitKills"), counted(state, "multikills")
    share = state.get("forwardPercentage")
    return {
        "kills": _whole(state.get("kills")),
        "deaths": _whole(state.get("deaths")),
        "assists": _whole(state.get("killAssistsGiven")),
        "damage_dealt": _whole(state.get("damageDealt")),
        "damage_taken": _whole(state.get("damageTaken")),
        **{column: multikills.get(size) or 0 for column, size in MULTIKILLS.items()},
        "gold_earned": _whole(state.get("totalMoneyEarned")),
        "lane_cs": units.get("minion") or 0,
        "jungle_cs": units.get("neutralMinion") or 0,
        "enemy_half_share": None if share is None else share / 100,
    }


def assists(players: list[Json]) -> Assists:
    return Counter(
        {
            (p["id"], helper["playerId"]): helper["killAssistsReceived"]
            for p in players
            for helper in p.get("killAssistsReceivedFromPlayer") or []
            if helper["killAssistsReceived"]
        }
    )


def best_of(series_format: str | None) -> int | None:
    digits = (series_format or "").removeprefix("best-of-")
    return int(digits) if digits.isdigit() else None


def _whole(value: float | None) -> int | None:
    return None if value is None else round(value)
