"""The Summoner's Rift items of Data Dragon since patch 15.1: name -> icon id and kind.

Run: python -I backend/scripts/fetch_items.py > backend/src/lol_draft/data/items.json

Kinds: "boots" are boots made from other boots or from the basic pair; "finished" is any other item
built from parts, for at least 1,500 gold, that builds into nothing the shop sells; an item a
finished one turns into by itself (Manamune to Muramana) is finished too. All others: null.
An item keeps the entry of the last patch that had it.
"""

import json
import sys
import urllib.request

CDN = "https://ddragon.leagueoflegends.com"
FIRST = (15, 1)
FINISHED_GOLD = 1500  # below it: the support quest items
RIFT = "11"
RIFT_ID_LENGTH = 4  # longer ids are the same item in another mode


def _get(path: str):
    with urllib.request.urlopen(f"{CDN}/{path}", timeout=30) as response:
        return json.load(response)


def _patch(version: str) -> tuple[int, int]:
    major, minor = version.split(".")[:2]
    return int(major), int(minor)


def kinds(items: dict[str, dict]) -> dict[str, str | None]:
    def boots(key: str) -> bool:
        return "Boots" in items[key].get("tags", [])

    def kind(key: str) -> str | None:
        item = items[key]
        if item.get("specialRecipe"):
            base = str(item["specialRecipe"])
            return kind(base) if base in items else None
        parts = [p for p in item.get("from", []) if p in items]
        if any(boots(p) for p in parts):
            return "boots"
        sold = [i for i in item.get("into", []) if i in items and not items[i].get("specialRecipe")]
        if parts and not sold and item["gold"]["total"] >= FINISHED_GOLD:
            return "finished"
        return None

    return {key: kind(key) for key in items}


def main() -> None:
    versions = [v for v in _get("api/versions.json") if v[0].isdigit() and _patch(v) >= FIRST]
    out: dict[str, dict[str, str | None]] = {}
    for version in reversed(versions):
        items = {
            key: item
            for key, item in _get(f"cdn/{version}/data/en_US/item.json")["data"].items()
            if item["maps"].get(RIFT)
            and len(key) == RIFT_ID_LENGTH
            and (item["gold"]["total"] or item["gold"]["purchasable"])
        }
        of = kinds(items)
        for key in sorted(items, reverse=True):
            out[items[key]["name"]] = {"id": key, "kind": of[key]}
    json.dump(dict(sorted(out.items())), sys.stdout, indent=1, ensure_ascii=False)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
