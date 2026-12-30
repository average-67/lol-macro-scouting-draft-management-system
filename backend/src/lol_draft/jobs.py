# The CLI imports this only for a job, so `serve` and `openapi` load no ingest or export code.

import contextlib
import logging
import time
from typing import TYPE_CHECKING

from pydantic import ValidationError

from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.core.samples import x_of_n
from lol_draft.core.settings import BACKEND, Settings
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.engine import BUILD_LIMIT, connect
from lol_draft.evaluate.evaluation import EVALUATION_VERSION
from lol_draft.evaluate.evaluation import run as run_suite
from lol_draft.evaluate.markdown import to_markdown
from lol_draft.export import build as export_build
from lol_draft.ingest.build import ingest
from lol_draft.schemas.evaluation import Evaluation

if TYPE_CHECKING:
    import argparse
    from pathlib import Path

    from sqlalchemy import Engine

log = logging.getLogger("lol_draft")


def run_ingest(args: argparse.Namespace) -> int:
    if args.out.resolve().is_relative_to((BACKEND / "data").resolve()):
        log.error("ingest output must not be inside backend/data")
        return 1
    start = time.perf_counter()
    report = ingest(
        args.data,
        args.out,
        workers=args.workers,
        open_access=args.open_access,
        opponents_since=args.opponents_since,
    )
    for line in report.lines():
        log.info("%s", line)
    log.info("%.0f s -> %s", time.perf_counter() - start, args.out)
    return 0


# the build database, read through the sources and the first day of the settings
def _open(build_db: Path) -> Engine:
    scope = Settings.from_env()
    Sources.use(scope.sources, scope.since, scope.pages)
    return connect(build_db, read_only=True, limit=BUILD_LIMIT)


def run_evaluate(args: argparse.Namespace) -> int:
    if export_build.same_output(args.build, args.markdown):
        log.error("evaluation output must not replace the build database")
        return 1
    start = time.perf_counter()
    build = _open(args.build)
    try:
        suite = run_suite(build, args.workers, roles=True)
    finally:
        build.dispose()
    evaluation_path(args.build).write_text(
        suite.evaluation.model_dump_json(context={"samples": True}), encoding="utf-8"
    )
    args.markdown.write_text(to_markdown(suite), encoding="utf-8")
    for r in suite.evaluation.rows:
        log.info(
            "%s %s phase %s, %s lists: %s (league %s)",
            r.season,
            r.kind,
            r.phase,
            r.lists,
            x_of_n(r.hit),
            r.league and x_of_n(r.league),
        )
    log.info("%.0f s -> %s", time.perf_counter() - start, args.markdown)
    return 0


def evaluation_path(build_db: Path) -> Path:
    # what decides the result is in the name: the versions (bump EVALUATION_VERSION when the tests
    # change but the rows keep their shape, EXPORT_VERSION moves with the counting rules) and the
    # sources and first day the reads keep
    scope = f"{'+'.join(sorted(set(Sources.chosen)))}-{Sources.since or 'all'}"
    return build_db.with_suffix(f".evaluation-v{EVALUATION_VERSION}-r{EXPORT_VERSION}-{scope}.json")


# The tests take minutes on the real data: an export reuses a cache newer than the build.
def cached_evaluation(build_db: Path, build: Engine, workers: int = 1) -> Evaluation:
    path = evaluation_path(build_db)
    if path.exists() and path.stat().st_mtime >= build_db.stat().st_mtime:
        with contextlib.suppress(ValidationError):  # a cache of an older shape is redone
            return Evaluation.model_validate_json(path.read_text(encoding="utf-8"))
    evaluation = run_suite(build, workers).evaluation
    try:
        path.write_text(evaluation.model_dump_json(context={"samples": True}), encoding="utf-8")
    except OSError as error:
        log.warning("evaluation cache not written to %s: %s", path, error)
    return evaluation


def run_export(args: argparse.Namespace) -> int:
    if export_build.same_output(args.build, args.out):
        log.error("export output must not replace the build database")
        return 1
    start = time.perf_counter()
    build = _open(args.build)
    try:
        evaluation = cached_evaluation(args.build, build, args.workers)
        manifest = export_build.run(build, args.out, evaluation, args.workers)
    finally:
        build.dispose()
    for f in manifest.issues[:50]:
        log.error("%s %s: %s", f.table, f.where, f.rule)
    if manifest.findings:
        log.error("leak scan: %d findings; %s is not safe to host", manifest.findings, args.out)
        return 1
    size = args.out.stat().st_size
    log.info(
        "%.0f s, leak scan clean -> %s (%d bytes)", time.perf_counter() - start, args.out, size
    )
    for name, rows in manifest.rows.items():
        log.info("%s: %d rows", name, rows)
    return 0
