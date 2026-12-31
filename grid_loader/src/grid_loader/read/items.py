import json
from dataclasses import dataclass
from typing import Self

from grid_loader.settings import DATA

CONTROL_WARD = "Control Ward"
WARDS = {2055, 3340, 3363, 3364}
RUNE_BEHIND = {
    "Slightly Magical Footwear": "Magical Footwear",
    "Total Biscuit of Everlasting Will": "Biscuit Delivery",
    "Elixir of Force": "Triple Tonic",
}


@dataclass(frozen=True, slots=True)
class Item:
    id: int
    name: str
    kind: str


class Catalog(dict[str, Item]):
    @classmethod
    def load(cls) -> Self:
        known = json.loads((DATA / "items.json").read_text(encoding="utf-8"))
        return cls(
            {
                name: Item(number, name, _kind(number, item["kind"]))
                for name, item in known.items()
                if item["id"] and (number := int(item["id"]))
            }
        )


def _kind(number: int, kind: str | None) -> str:
    return "ward" if number in WARDS else kind or "other"
