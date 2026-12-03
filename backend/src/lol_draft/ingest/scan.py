import json
import re
from collections.abc import Iterator
from dataclasses import dataclass
from itertools import pairwise
from pathlib import Path

import polars as pl
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.ingest.bundle import load_bundle

UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
SPLIT = re.compile(r"[^A-Za-z0-9-]+")
MIN_ID_LENGTH = 4  # shorter IDs (some champion IDs) collide with ordinary text
BOX_KEYS = {
    "net_worth",
    "gold_15",
    "vision_score",
    "dragons",
    "dragons_total",
    "jungle_top_start",
    "first_tower",
    "first_herald",
    "first_dragon",
    "first_blood",
    "first_grubs",
    "minions_early",
    "neutral_early",
}
ID_KEYS = {"game", "series", "game_id", "series_id", "player_id", "team_id"}


@dataclass(frozen=True)
class Finding:
    path: str
    what: str  # "grid id" | "uuid" | "box-score key" | "id key"
    detail: str


def grid_ids(meta_dir: Path) -> set[str]:
    """Every GRID ID in meta/*.csv: columns named *_id and the team_ids lists."""
    ids: set[str] = set()
    for path in meta_dir.glob("*.csv"):
        frame = pl.read_csv(path, infer_schema=False)
        for column in frame.columns:
            if column.endswith(("_id", "_ids")):
                for value in frame[column].drop_nulls().to_list():
                    ids |= {v for v in SPLIT.split(value) if len(v) >= MIN_ID_LENGTH}
    return ids


def _walk(value: object) -> Iterator[tuple[str | None, object]]:
    if isinstance(value, dict):
        for k, v in value.items():
            yield str(k), v
            yield from _walk(v)
    elif isinstance(value, list):
        for v in value:
            yield None, v
            yield from _walk(v)


def _check_value(path: Path, value: object, ids: set[str]) -> list[Finding]:
    if not isinstance(value, str):
        return []
    if value in ids:
        return [Finding(str(path), "grid id", value)]
    if UUID.search(value):
        return [Finding(str(path), "uuid", value)]
    return []


def _scan_json(path: Path, ids: set[str]) -> list[Finding]:
    out = []
    for key, value in _walk(json.loads(path.read_text())):
        if key is not None:
            head = key.split(":")[0]
            if key in BOX_KEYS:
                out.append(Finding(str(path), "box-score key", key))
            if key in ID_KEYS:
                out.append(Finding(str(path), "id key", key))
            out += _check_value(path, head, ids)
        out += _check_value(path, value, ids)
    return out


def _scan_parquet(path: Path, ids: set[str]) -> list[Finding]:
    frame = pl.read_parquet(path)
    out = [Finding(str(path), "box-score key", c) for c in frame.columns if c in BOX_KEYS]
    for column in frame.columns:
        if frame[column].dtype == pl.String:
            values = set(frame[column].drop_nulls().unique().to_list())
            out += [Finding(str(path), "grid id", f"{column}={v}") for v in sorted(values & ids)]
            out += [
                Finding(str(path), "uuid", f"{column}={v}")
                for v in sorted(values)
                if UUID.search(v)
            ]
    return out


def scan(paths: list[Path], meta_dir: Path) -> list[Finding]:
    ids = grid_ids(meta_dir)
    files = [f for p in paths for f in ([p] if p.is_file() else sorted(p.rglob("*")))]
    out: list[Finding] = []
    for f in files:
        if f.suffix == ".json":
            out += _scan_json(f, ids)
        elif f.suffix == ".parquet":
            out += _scan_parquet(f, ids)
    return out


def record_responses(bundle_dir: Path, out_dir: Path) -> int:
    """Call every GET route for every team, plus a board and a ledger, on the bundle app."""
    bundle = load_bundle(bundle_dir)
    client = TestClient(create_app(bundle.tables, macro=bundle.macro))
    out_dir.mkdir(parents=True, exist_ok=True)
    teams = [t["slug"] for t in client.get("/api/teams").json()]
    urls = ["/api/health", "/api/teams", "/api/champions", "/api/draft/win-gate", "/api/benchmark"]
    for a in teams:
        urls += [f"/api/report/{a}", f"/api/macro/{a}", f"/api/series?team={a}"]
    pairs = list(pairwise(teams))
    urls += [f"/api/strength?team={a}&opponent={b}" for a, b in pairs]
    answers = [(url, client.get(url)) for url in urls]
    for a, b in pairs:
        body = {"teams": [a, b], "best_of": 3, "game1_holder": a}
        answers.append((f"board {a} {b}", client.post("/api/draft/board", json=body)))
        answers.append((f"ledger {a} {b}", client.post("/api/series/ledger", json=body)))
    for i, (_, r) in enumerate(answers):
        (out_dir / f"{i:04d}.json").write_text(r.text)
    return len(answers)
