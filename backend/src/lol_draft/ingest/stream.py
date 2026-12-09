import json
from compression import zstd
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator
    from pathlib import Path

type Json = dict[str, Any]
type Event = Json


def read_events(path: Path) -> Iterator[Event]:
    with zstd.open(path, "rt", encoding="utf-8") as lines:
        for line in lines:
            yield from json.loads(line).get("events", [])


# game states in feed order; yields each game's live merged state (the same dict, updated in
# place) after every update
def merge(states: Iterable[Json]) -> Iterator[Json]:
    games: dict[Any, Json] = {}
    for state in states:
        base = games.setdefault(state.get("id"), {})
        merge_into(base, state)
        yield base


# a partial state merges into the last full one; lists of dicts merge by `id`; a missing field is
# not a deletion
def merge_into(base: Json, delta: Json) -> None:
    for key, value in delta.items():
        old = base.get(key)
        if isinstance(old, dict) and isinstance(value, dict):
            merge_into(old, value)
        elif isinstance(old, list) and isinstance(value, list) and _keyed(old, value):
            by_id = {item["id"]: item for item in old}
            for item in value:
                if item["id"] in by_id:
                    merge_into(by_id[item["id"]], item)
                else:
                    old.append(item)
        else:
            base[key] = value


def _keyed(*lists: list[Any]) -> bool:
    return all(isinstance(item, dict) and "id" in item for items in lists for item in items)
