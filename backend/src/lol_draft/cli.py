import argparse
import logging
import os
from collections.abc import Callable
from pathlib import Path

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


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(prog="lol-draft")
    sub = root.add_subparsers(dest="command", required=True)
    p = sub.add_parser("ingest", help="read the GRID data into .cache/tables")
    p.add_argument("--data", type=Path, default=data_dir())
    p.add_argument("--out", type=Path, default=DEFAULT_TABLES)
    p.add_argument("--workers", type=int, default=None)
    p.set_defaults(run=ingest)
    return root


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    args = parser().parse_args(argv)
    command: Command = args.run
    return command(args)
