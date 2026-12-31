import json
import urllib.request
from pathlib import Path
from typing import Any

ITEMS = Path(__file__).parents[1] / "grid_loader/src/grid_loader/data/items.json"
CDN = "https://ddragon.leagueoflegends.com"
FIRST = (15, 1)
FINISHED_GOLD = 1500
RIFT = "11"
RIFT_ID_LENGTH = 4


def _get(path: str) -> Any:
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
    text = json.dumps(dict(sorted(out.items())), indent=1, ensure_ascii=False)
    ITEMS.write_text(f"{text}\n", encoding="utf-8")


if __name__ == "__main__":
    main()
