import json
from compression import zstd
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

type Json = dict[str, Any]
type Event = Json


def read_events(path: Path) -> Iterator[Event]:
    with zstd.open(path, "rt", encoding="utf-8") as lines:
        for line in lines:
            yield from json.loads(line).get("events", [])


# Keys no reader looks at (a player's items and abilities are most of a state): not merged.
UNREAD = frozenset({"inventory", "abilities"})


# Missing fields in partial states are not deletions; lists of dicts merge by ID. This runs on
# every state of a feed, so a plain value is stored before any type check of the old one.
def merge_into(base: Json, delta: Json) -> None:
    for key, value in delta.items():
        kind = type(value)
        if kind is dict:
            if key in UNREAD:
                continue
            old = base.get(key)
            if type(old) is dict:
                merge_into(old, value)
                continue
        elif kind is list:
            if key in UNREAD:
                continue
            old = base.get(key)
            if type(old) is list and _keyed(old) and _keyed(value):
                by_id = {item["id"]: item for item in old}
                for item in value:
                    if item["id"] in by_id:
                        merge_into(by_id[item["id"]], item)
                    else:
                        old.append(item)
                continue
        base[key] = value


def _keyed(items: list[Any]) -> bool:
    return all(type(item) is dict and "id" in item for item in items)
