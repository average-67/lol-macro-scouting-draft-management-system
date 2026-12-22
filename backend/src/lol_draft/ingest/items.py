# What an item is, by its name: Data Dragon's id and kind (data/items.json, written by
# scripts/fetch_items.py), the role a lane quest names, the rune that hands an item out.

import json
import re
from typing import Any

from lol_draft.dao.profiles import DATA

QUEST = re.compile(r"^(?:(Top|Jungle|Mid|Bot|Support) (?:Lane )?Quest|(Unleashed Teleport))")
RUNES = {
    "Slightly Magical Footwear": "Magical Footwear",
    "Total Biscuit of Everlasting Will": "Biscuit Delivery",
    "Elixir of Force": "Triple Tonic",
}

type Catalog = dict[str, dict[str, str | None]]  # name -> id, kind


def catalog() -> Catalog:
    return json.loads((DATA / "items.json").read_text(encoding="utf-8"))


# the reward of the top lane quest is a Teleport, which later patches name with the quest
def quest_role(item: str) -> str | None:
    found = QUEST.match(item)
    return found and (found[1].lower() if found[1] else "top")


def facts(known: Catalog, item: str) -> dict[str, Any]:
    entry = known.get(item, {})
    return {"item": item, "item_id": entry.get("id"), "item_kind": entry.get("kind")}
