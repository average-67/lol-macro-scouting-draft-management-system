# Downloads GRID Open Access data for one title into a folder outside the repository: the series
# list from Central Data, then each series' state. A rerun lists recent series again and fetches
# only what is new or was not finished. Nothing here may reach git, an export or the app (5.2).

import json
import logging
import os
from collections import Counter
from compression import zstd
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import TYPE_CHECKING

from lol_draft.core.settings import REPO
from lol_draft.openaccess.client import CENTRAL, STATE, Json, OpenAccessError, Schema

if TYPE_CHECKING:
    from lol_draft.openaccess.client import Client

log = logging.getLogger("lol_draft")

DIR_VAR = "GRID_OA_DIR"
DEFAULT_DIR = REPO.parent / "grid-open-access"
TITLE_IDS = {"lol": "3", "val": "6"}
PAGE = 50
NODE_DEPTH = 3
# a rerun lists series scheduled from this long before the last run on, and fetches a series
# again while it is unfinished and this recent: older unfinished ones were cancelled or not covered
RECENT = timedelta(days=30)
PROGRESS = 100


def data_dir() -> Path:
    return Path(os.environ.get(DIR_VAR) or DEFAULT_DIR)


def _at(text: str | None) -> datetime | None:
    return datetime.fromisoformat(text) if text else None


@dataclass(frozen=True, slots=True)
class Store:
    root: Path  # <data dir>/<title>
    title: str  # a key of TITLE_IDS

    def _read(self, path: Path) -> Json | None:
        if not path.is_file():
            return None
        with zstd.open(path, "rt", encoding="utf-8") as f:
            return json.load(f)

    def _write(self, path: Path, value: Json) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        with zstd.open(tmp, "wt", encoding="utf-8") as f:
            json.dump(value, f)
        tmp.replace(path)

    def catalog(self) -> dict[str, Json]:
        return (self._read(self.root / "catalog.json.zst") or {}).get("series", {})

    def save_catalog(self, series: dict[str, Json]) -> None:
        self._write(self.root / "catalog.json.zst", {"series": series})

    def state(self, series_id: str) -> Json | None:
        return self._read(self.root / "state" / f"{series_id}.json.zst")

    def save_state(self, series_id: str, value: Json) -> None:
        self._write(self.root / "state" / f"{series_id}.json.zst", value)

    def stored(self) -> set[str]:
        return {p.name.removesuffix(".json.zst") for p in (self.root / "state").glob("*.json.zst")}

    def meta(self) -> Json:
        path = self.root / "sync.json"
        return json.loads(path.read_text()) if path.is_file() else {}

    def save_meta(self, meta: Json) -> None:
        self.root.mkdir(parents=True, exist_ok=True)
        (self.root / "sync.json").write_text(json.dumps(meta, indent=2) + "\n")

    def save_schema(self, name: str, introspection: Json) -> None:
        self._write(self.root / "schema" / f"{name}.json.zst", introspection)


def finished(state: Json | None) -> bool:
    series = ((state or {}).get("data") or {}).get("seriesState") or {}
    return bool(series.get("finished"))


# A series is fetched when it has started and has no stored state yet, or when its stored state
# is unfinished and it was scheduled within RECENT.
def due(catalog: dict[str, Json], store: Store, now: datetime) -> list[str]:
    stored = store.stored()
    out = []
    for sid, node in sorted(catalog.items(), key=lambda kv: kv[1].get("startTimeScheduled") or ""):
        start = _at(node.get("startTimeScheduled"))
        if start is None or start > now:
            continue
        if sid not in stored or (start > now - RECENT and not finished(store.state(sid))):
            out.append(sid)
    return out


def _list_query(schema: Schema, title_id: str, since: datetime | None, after: str | None) -> str:
    connection = schema.child("allSeries")
    node = schema.child("node", schema.child("edges", connection))
    window = f"{{gte: {json.dumps(since.isoformat())}}}" if since else "{}"
    cursor = f", after: {json.dumps(after)}" if after else ""
    return (
        f"query {{ allSeries(first: {PAGE}{cursor}, filter: {{titleId: {title_id}, "
        f"startTimeScheduled: {window}}}) {{ totalCount pageInfo {{ hasNextPage endCursor }} "
        f"edges {{ node {{ {schema.selection(node, NODE_DEPTH)} }} }} }} }}"
    )


def list_series(
    client: Client, schema: Schema, title_id: str, since: datetime | None
) -> list[Json]:
    nodes, after = [], None
    while True:
        page = client.query(CENTRAL, _list_query(schema, title_id, since, after))["data"][
            "allSeries"
        ]
        nodes += [edge["node"] for edge in page["edges"]]
        if not page["pageInfo"]["hasNextPage"]:
            return nodes
        after = page["pageInfo"]["endCursor"]
        if len(nodes) % (PAGE * 20) == 0:
            log.info("listed %d of %d series", len(nodes), page["totalCount"])


def sync(
    client: Client,
    store: Store,
    *,
    since: datetime | None = None,
    limit: int | None = None,
    now: datetime | None = None,
) -> Counter:
    now = now or datetime.now(UTC)
    counts: Counter = Counter()
    central = client.schema(CENTRAL)
    state = client.schema(STATE)
    store.save_schema("central", central)
    store.save_schema("state", state)
    central_schema, state_schema = Schema.of(central), Schema.of(state)
    last = _at(store.meta().get("listed_at"))
    since = since or (last - RECENT if last else None)
    catalog = store.catalog()
    for node in list_series(client, central_schema, TITLE_IDS[store.title], since):
        catalog[str(node["id"])] = node
        counts["listed"] += 1
    store.save_catalog(catalog)
    store.save_meta({**store.meta(), "listed_at": now.isoformat(), "series": len(catalog)})
    selection = state_schema.selection(state_schema.child("seriesState"))
    todo = due(catalog, store, now)[:limit]
    log.info(
        "%d series listed, %d in the catalog, %d to fetch",
        counts["listed"],
        len(catalog),
        len(todo),
    )
    for i, sid in enumerate(todo, 1):
        try:
            out = client.query(
                STATE, f"query {{ seriesState(id: {json.dumps(sid)}) {{ {selection} }} }}"
            )
        except OpenAccessError as e:
            counts["failed"] += 1
            log.warning("series %s: %s", sid, e)
            continue
        store.save_state(sid, {"fetched_at": now.isoformat(), **out})
        counts["finished" if finished(out) else "unfinished"] += 1
        if i % PROGRESS == 0:
            log.info("fetched %d of %d", i, len(todo))
    store.save_meta({**store.meta(), "synced_at": now.isoformat(), "states": len(store.stored())})
    return counts


def status(store: Store) -> dict[str, int | str | None]:
    meta = store.meta()
    stored = store.stored()
    return {
        "dir": str(store.root),
        "series": len(store.catalog()),
        "states": len(stored),
        "listed_at": meta.get("listed_at"),
        "synced_at": meta.get("synced_at"),
    }
