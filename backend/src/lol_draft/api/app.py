from datetime import datetime, timedelta

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from lol_draft.api.routes import Api, analysis_router, benchmark_router, data_router
from lol_draft.engine.macro import Macro
from lol_draft.engine.replay import HitRow
from lol_draft.engine.rules import RuleError
from lol_draft.engine.tables import Tables

TITLE = "lol-draft"
VERSION = "0.1.0"


def default_now(tables: Tables) -> datetime:
    """Just after the latest game: the app answers as of the end of the data."""
    latest = tables.end()
    return datetime.now().astimezone() if latest is None else latest + timedelta(seconds=1)


def create_app(
    tables: Tables,
    now: datetime | None = None,
    benchmark: list[HitRow] | None = None,
    macro: dict[str, Macro] | None = None,
) -> FastAPI:
    """`macro`: per team ID, precomputed at the end of the data (the hosted bundle)."""
    app = FastAPI(title=TITLE, version=VERSION)
    api = Api(tables, now or default_now(tables), macro)
    app.include_router(data_router(api))
    app.include_router(analysis_router(api))
    app.include_router(benchmark_router(benchmark or []))

    @app.exception_handler(RuleError)
    def rule_error(_: Request, exc: RuleError) -> JSONResponse:
        content = {"code": exc.code, "message": api.public_text(exc.message)}
        return JSONResponse(status_code=422, content=content)

    return app
