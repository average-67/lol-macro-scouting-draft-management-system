# Downloads GRID Open Access data for one title into a folder outside the repository: the series
# list from Central Data, then each series' state. A rerun lists recent series again and fetches
# only what is new or was not finished. Nothing here may reach git, an export or the app (5.2).

import hashlib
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
    from collections.abc import Callable, Iterator

    from lol_draft.openaccess.client import Client

log = logging.getLogger("lol_draft")

DIR_VAR = "GRID_OA_DIR"
DEFAULT_DIR = REPO.parent / "grid-open-access"
PAGE = 50
NODE_DEPTH = 3
# A rerun lists the series Central Data changed since the last run (less OVERLAP), and fetches a
# series again while it is unfinished and scheduled this recently: older unfinished ones were
# cancelled or not covered.
RECENT = timedelta(days=30)
OVERLAP = timedelta(days=1)
PROGRESS = 100


def data_dir() -> Path:
    return Path(os.environ.get(DIR_VAR) or DEFAULT_DIR)


def _at(text: str | None) -> datetime | None:
    return datetime.fromisoformat(text) if text else None


@dataclass(frozen=True, slots=True)
class Store:
    root: Path  # <data dir>/<title>
    title: str  # GRID's short name: lol or val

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

    # what this key may read of a schema, found once per schema version (Client.allowed)
    def selection(self, name: str, schema: Json, find: Callable[[], str]) -> str:
        digest = hashlib.sha256(json.dumps(schema, sort_keys=True).encode()).hexdigest()
        path = self.root / "schema" / f"{name}.{digest[:16]}.selection"
        if not path.is_file():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(find())
        return path.read_text()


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


# `window`: a SeriesFilter time field, `startTimeScheduled` on a first run, `updatedAt` after
def _list_query(
    node: str,
    title_id: str,
    window: tuple[str, datetime] | None,
    after: str | None,
    page: int = PAGE,
) -> str:
    since = f", {window[0]}: {{gte: {json.dumps(window[1].isoformat())}}}" if window else ""
    cursor = f", after: {json.dumps(after)}" if after else ""
    return (
        f"query {{ allSeries(first: {page}{cursor}, orderBy: StartTimeScheduled, "
        f"orderDirection: ASC, filter: {{titleIds: {{in: [{json.dumps(title_id)}]}}{since}}}) "
        f"{{ totalCount pageInfo {{ hasNextPage endCursor }} "
        f"edges {{ node {{ {node} }} }} }} }}"
    )


def _state_query(series_id: str, selection: str) -> str:
    return f"query {{ seriesState(id: {json.dumps(series_id)}) {{ {selection} }} }}"


# the newest series that should have a state: the one the allowed state fields are found on
def _sample(catalog: dict[str, Json], now: datetime) -> str | None:
    started = [
        (start, sid)
        for sid, node in catalog.items()
        if (start := _at(node.get("startTimeScheduled"))) and start < now - OVERLAP
    ]
    return max(started)[1] if started else None


# what a series closed to this key still shows, to keep its place in the list
MINIMAL = "id startTimeScheduled"
SAVE_EVERY = 20  # pages between catalog saves: an interrupted first run resumes from there


@dataclass(frozen=True, slots=True)
class Lister:
    client: Client
    fields: str
    title_id: str
    window: tuple[str, datetime] | None

    def _page(self, fields: str, after: str | None, first: int) -> Json:
        text = _list_query(fields, self.title_id, self.window, after, page=first)
        return self.client.query(CENTRAL, text)["data"]["allSeries"]

    # `first` series after `after`, the last one's cursor and whether more follow. A page the
    # key may not read is halved until the closed series is alone; that one keeps MINIMAL.
    def take(self, after: str | None, first: int) -> tuple[list[Json], str | None, bool]:
        try:
            page = self._page(self.fields, after, first)
        except OpenAccessError as e:
            if not e.denied:
                raise
            if first == 1:
                page = self._page(MINIMAL, after, 1)
                for edge in page["edges"]:
                    edge["node"]["closed"] = True
                    log.warning("series %s: only %s open to this key", edge["node"]["id"], MINIMAL)
            else:
                half = first // 2
                nodes, cursor, more = self.take(after, half)
                if not more:
                    return nodes, cursor, more
                rest, cursor, more = self.take(cursor, first - half)
                return nodes + rest, cursor, more
        info = page["pageInfo"]
        nodes = [edge["node"] for edge in page["edges"]]
        return nodes, info["endCursor"], info["hasNextPage"]

    def pages(self) -> Iterator[list[Json]]:
        after, more = None, True
        while more:
            nodes, after, more = self.take(after, PAGE)
            yield nodes
            if after is None:
                return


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
    title_id = client.title_id(store.title)
    node_type = central_schema.child(
        "node", central_schema.child("edges", central_schema.child("allSeries"))
    )
    fields = store.selection(
        "central",
        central,
        lambda: client.allowed(
            CENTRAL,
            lambda s: _list_query(s, title_id, None, None, page=1),
            central_schema,
            node_type,
            NODE_DEPTH,
        ),
    )
    last = _at(store.meta().get("listed_at"))
    catalog = store.catalog()
    resume = max(
        (t for n in catalog.values() if (t := _at(n.get("startTimeScheduled")))), default=None
    )
    window = (
        ("startTimeScheduled", since)
        if since
        else ("updatedAt", last - OVERLAP)
        if last
        else ("startTimeScheduled", resume)  # a first run that stopped part way
        if resume
        else None
    )
    for i, nodes in enumerate(Lister(client, fields, title_id, window).pages(), 1):
        catalog |= {str(n["id"]): n for n in nodes}
        counts["listed"] += len(nodes)
        if closed := sum(bool(n.get("closed")) for n in nodes):
            counts["closed"] += closed
        if i % SAVE_EVERY == 0:
            store.save_catalog(catalog)
            log.info("listed %d series", counts["listed"])
    store.save_catalog(catalog)
    store.save_meta({**store.meta(), "listed_at": now.isoformat(), "series": len(catalog)})
    sample = _sample(catalog, now)
    if sample is None:
        return counts
    selection = store.selection(
        "state",
        state,
        lambda: client.allowed(
            STATE,
            lambda s: _state_query(sample, s),
            state_schema,
            state_schema.child("seriesState"),
        ),
    )
    todo = due(catalog, store, now)[:limit]
    log.info(
        "%d series listed, %d in the catalog, %d to fetch",
        counts["listed"],
        len(catalog),
        len(todo),
    )
    for i, sid in enumerate(todo, 1):
        try:
            out = client.query(STATE, _state_query(sid, selection))
        except OpenAccessError as e:
            counts["denied" if e.denied else "failed"] += 1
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
