import argparse
import json
import logging
import os
from collections.abc import Callable
from pathlib import Path

import polars as pl
import uvicorn

from lol_draft.api.app import create_app
from lol_draft.engine.replay import HitRow, replay
from lol_draft.engine.tables import NAMES, Tables
from lol_draft.ingest.build import build_tables
from lol_draft.ingest.bundle import write_bundle
from lol_draft.ingest.scan import record_responses, scan

log = logging.getLogger("lol_draft")

DEFAULT_DATA = Path("../stl-hackathon-2026-grid-starter")
DEFAULT_TABLES = Path(".cache/tables")
DEFAULT_BUNDLE = Path(".cache/bundle")

type Command = Callable[[argparse.Namespace], int]


def data_dir() -> Path:
    return Path(os.environ.get("STL_DATA_DIR", str(DEFAULT_DATA)))


def ingest(args: argparse.Namespace) -> int:
    counts = build_tables(args.data, args.out, workers=args.workers)
    for name, rows in counts.items():
        log.info("%s: %d rows", name, rows)
    return 0


def run_replay(args: argparse.Namespace) -> int:
    t = Tables.load(args.tables)
    rows = [
        row.model_dump(mode="json")
        for order in args.orders
        for row in replay(t, args.season, order)
    ]
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(rows, indent=1))
    for row in rows:
        if row["bucket"] == "all" and row["pick_number"] is None:
            log.info("%s %s: %s", row["list_name"], row["kind"], row["hits"]["label"])
    return 0


def openapi(args: argparse.Namespace) -> int:
    empty = Tables(**{name: pl.DataFrame() for name in NAMES})
    text = json.dumps(create_app(empty).openapi(), indent=2, sort_keys=True) + "\n"
    if args.check:
        if not args.out.exists() or args.out.read_text() != text:
            log.error("%s is out of date: run `uv run lol-draft openapi`", args.out)
            return 1
        return 0
    args.out.write_text(text)
    return 0


def serve(args: argparse.Namespace) -> int:
    rows = [
        HitRow.model_validate(row)
        for path in sorted(args.replay.glob("replay-*.json"))
        for row in json.loads(path.read_text())
    ]
    uvicorn.run(
        create_app(Tables.load(args.tables), benchmark=rows), host=args.host, port=args.port
    )
    return 0


def bundle(args: argparse.Namespace) -> int:
    write_bundle(Tables.load(args.tables), args.out)
    log.info("bundle written to %s", args.out)
    return 0


def run_scan(args: argparse.Namespace) -> int:
    count = record_responses(args.bundle, args.responses)
    findings = scan([args.bundle, args.responses], args.data / "meta")
    for f in findings:
        log.error("%s: %s %s", f.path, f.what, f.detail)
    log.info("scanned the bundle and %d responses: %d findings", count, len(findings))
    return 1 if findings else 0


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(prog="lol-draft")
    sub = root.add_subparsers(dest="command", required=True)
    p = sub.add_parser("ingest", help="read the GRID data into .cache/tables")
    p.add_argument("--data", type=Path, default=data_dir())
    p.add_argument("--out", type=Path, default=DEFAULT_TABLES)
    p.add_argument("--workers", type=int, default=None)
    p.set_defaults(run=ingest)
    r = sub.add_parser("replay", help="walk-forward top-6 hit rates for one season")
    r.add_argument("--season", type=int, required=True)
    r.add_argument("--tables", type=Path, default=DEFAULT_TABLES)
    r.add_argument("--out", type=Path, default=Path(".cache/replay.json"))
    r.add_argument("--orders", nargs="+", default=["weighted", "borda", "likely"])
    r.set_defaults(run=run_replay)
    o = sub.add_parser("openapi", help="write contract/openapi.json from the API")
    o.add_argument("--out", type=Path, default=Path("contract/openapi.json"))
    o.add_argument("--check", action="store_true", help="fail when the contract is out of date")
    o.set_defaults(run=openapi)
    v = sub.add_parser("serve", help="serve the API over the ingested tables")
    v.add_argument("--tables", type=Path, default=DEFAULT_TABLES)
    v.add_argument("--replay", type=Path, default=Path(".cache"))
    v.add_argument("--host", default="127.0.0.1")
    v.add_argument("--port", type=int, default=8000)
    v.set_defaults(run=serve)
    b = sub.add_parser("bundle", help="write the hosted bundle: no GRID IDs, no box scores")
    b.add_argument("--tables", type=Path, default=DEFAULT_TABLES)
    b.add_argument("--out", type=Path, default=DEFAULT_BUNDLE)
    b.set_defaults(run=bundle)
    c = sub.add_parser("scan", help="fail on any GRID ID, UUID or box-score key in the bundle")
    c.add_argument("--bundle", type=Path, default=DEFAULT_BUNDLE)
    c.add_argument("--responses", type=Path, default=Path(".cache/responses"))
    c.add_argument("--data", type=Path, default=data_dir())
    c.set_defaults(run=run_scan)
    return root


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    args = parser().parse_args(argv)
    command: Command = args.run
    return command(args)
