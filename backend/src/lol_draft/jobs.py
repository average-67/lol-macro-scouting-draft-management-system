# Loaded lazily so `serve` and `openapi` do not import ingest or export code.

import contextlib
import logging
from typing import TYPE_CHECKING

from pydantic import ValidationError

from lol_draft.core.settings import BACKEND
from lol_draft.core.stats import x_of_n
from lol_draft.dao.engine import BUILD_LIMIT, connect
from lol_draft.evaluate.ban_impact import ban_impact_test
from lol_draft.evaluate.evaluation import (
    EVALUATION_VERSION,
    Report,
    evaluate,
    served_markdown,
    to_markdown,
)
from lol_draft.evaluate.events import dragon_events_test
from lol_draft.evaluate.flags import flags_test
from lol_draft.evaluate.fresh import fresh_test
from lol_draft.evaluate.maps_wards import maps_wards_test
from lol_draft.evaluate.protect import protect_test
from lol_draft.evaluate.repeat import RepeatRow, served_tests
from lol_draft.evaluate.repeat import from_build as repeat_from_build
from lol_draft.evaluate.repeat import to_markdown as repeat_markdown
from lol_draft.evaluate.role_accuracy import from_build
from lol_draft.evaluate.role_accuracy import to_markdown as roles_markdown
from lol_draft.evaluate.shrink import shrink_test
from lol_draft.evaluate.side_after_win import after_win_red_test
from lol_draft.evaluate.strength import strength_test
from lol_draft.evaluate.traits import traits_tests
from lol_draft.evaluate.win_estimate import win_tests
from lol_draft.export import writer as export_writer
from lol_draft.ingest.build import ingest
from lol_draft.schemas.reference import Evaluation

if TYPE_CHECKING:
    import argparse
    from pathlib import Path

    from sqlalchemy import Engine

log = logging.getLogger("lol_draft")


def run_ingest(args: argparse.Namespace) -> int:
    if args.out.resolve().is_relative_to((BACKEND / "data").resolve()):
        log.error("ingest output must not be inside backend/data")
        return 1
    report = ingest(args.data, args.out, workers=args.workers)
    for line in report.lines():
        log.info("%s", line)
    return 0


# the draft lists and the macro tests in one Evaluation, with the repeat rows for the markdown
def evaluate_all(build: Engine, report: Report | None = None) -> tuple[Evaluation, list[RepeatRow]]:
    evaluation = evaluate(build) if report is None else evaluate(build, report=report)
    repeats = repeat_from_build(build)
    return evaluation.model_copy(
        update={
            "tests": [
                *evaluation.tests,
                *served_tests(repeats),
                *win_tests(build),
                ban_impact_test(build),
                shrink_test(build),
                strength_test(build),
                after_win_red_test(build),
                maps_wards_test(build),
                dragon_events_test(build),
                fresh_test(build),
                protect_test(build),
                flags_test(build),
                *traits_tests(build),
            ]
        }
    ), repeats


def run_evaluate(args: argparse.Namespace) -> int:
    if export_writer.same_output(args.build, args.markdown):
        log.error("evaluation output must not replace the build database")
        return 1
    build = connect(args.build, read_only=True, limit=BUILD_LIMIT)
    try:
        report = Report()
        evaluation, repeats = evaluate_all(build, report)
        roles = from_build(build)
    finally:
        build.dispose()
    evaluation_path(args.build).write_text(evaluation.model_dump_json(context={"samples": True}))
    args.markdown.write_text(
        to_markdown(evaluation.rows, report)
        + "\n"
        + repeat_markdown(repeats)
        + "\n"
        + served_markdown(evaluation.tests)
        + "\n"
        + roles_markdown(roles)
    )
    for r in evaluation.rows:
        log.info(
            "%s %s phase %s, %s lists: %s (league %s)",
            r.season,
            r.kind,
            r.phase,
            r.lists,
            x_of_n(r.hit),
            r.league and x_of_n(r.league),
        )
    return 0


def evaluation_path(build_db: Path) -> Path:
    # the version is in the name: bump it when the scoring changes but the rows keep their shape
    return build_db.with_suffix(f".evaluation-v{EVALUATION_VERSION}.json")


# Cache the walk-forward evaluation because it takes ~15 s.
def cached_evaluation(path: Path, newest: float, build: Engine) -> Evaluation:
    if path.exists() and path.stat().st_mtime >= newest:
        with contextlib.suppress(ValidationError):  # a cache from an older shape is redone
            return Evaluation.model_validate_json(path.read_text())
    evaluation, _ = evaluate_all(build)
    try:
        path.write_text(evaluation.model_dump_json(context={"samples": True}))
    except OSError as error:
        log.warning("evaluation cache not written to %s: %s", path, error)
    return evaluation


def run_export(args: argparse.Namespace) -> int:
    if export_writer.same_output(args.build, args.out):
        log.error("export output must not replace the build database")
        return 1
    build = connect(args.build, read_only=True, limit=BUILD_LIMIT)
    try:
        newest = args.build.stat().st_mtime
        evaluation = cached_evaluation(evaluation_path(args.build), newest, build)
        manifest = export_writer.run(build, args.out, evaluation, args.workers)
    finally:
        build.dispose()
    for f in manifest.issues[:50]:
        log.error("%s %s: %s", f.table, f.where, f.rule)
    if manifest.findings:
        log.error("leak scan: %d findings; %s is not safe to host", manifest.findings, args.out)
        return 1
    log.info("app database written to %s; leak scan clean", args.out)
    for name, rows in manifest.rows.items():
        log.info("%s: %d rows", name, rows)
    return 0
