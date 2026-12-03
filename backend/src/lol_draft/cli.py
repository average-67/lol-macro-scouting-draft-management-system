import argparse
import json
import logging
import os
from collections.abc import Callable
from pathlib import Path

from lol_draft.engine.replay import replay
from lol_draft.engine.tables import Tables
from lol_draft.ingest.build import build_tables

log = logging.getLogger("lol_draft")

DEFAULT_DATA = Path("../stl-hackathon-2026-grid-starter")
DEFAULT_TABLES = Path(".cache/tables")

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
    return root


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    args = parser().parse_args(argv)
    command: Command = args.run
    return command(args)
