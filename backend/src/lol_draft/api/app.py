from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from lol_draft.api.about import DESCRIPTION, TAGS
from lol_draft.api.middleware.body import BodyLimit
from lol_draft.api.middleware.cache import AnswerCache
from lol_draft.api.middleware.errors import install_handlers
from lol_draft.api.middleware.guard import Guard
from lol_draft.api.responses import GATES
from lol_draft.api.routes import routers
from lol_draft.core.game import CACHED, NAME
from lol_draft.core.settings import Settings
from lol_draft.dao.store import connect
from lol_draft.schemas.errors import ErrorOut
from lol_draft.services.live.dataset import LiveData
from lol_draft.services.live.logos import Logos

VERSION = "0.1.0"
ERRORS: dict[int | str, dict[str, Any]] = {404: {"model": ErrorOut}, 422: {"model": ErrorOut}}


def _base() -> FastAPI:
    app = FastAPI(
        title=NAME,
        version=VERSION,
        description=DESCRIPTION,
        openapi_tags=TAGS,
        openapi_url="/api/openapi.json",
        docs_url="/api/docs",
        redoc_url=None,
        responses=ERRORS | GATES,
        separate_input_output_schemas=False,
        generate_unique_id_function=lambda route: route.name,
    )
    for router in routers():
        app.include_router(router)
    return app


def contract() -> dict[str, Any]:
    return _base().openapi()


def _cors(app: FastAPI, origins: tuple[str, ...], *, local_pages: bool) -> None:
    local = r"^(null|https?://(localhost|127\.0\.0\.1)(:\d+)?)$"
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(origins),
        allow_origin_regex=local if local_pages and not origins else None,
        allow_methods=["GET", "POST"],
        allow_headers=["Authorization", "Content-Type"],
    )


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    live = LiveData(connect(settings.database_url), Logos(settings.logos_url))
    app = _base()
    app.state.live = live
    app.middleware("http")(AnswerCache(CACHED))
    app.add_middleware(BodyLimit)
    Guard(settings).install(app)
    _cors(app, settings.cors_origins, local_pages=settings.password is None)
    install_handlers(app)
    live.watch()
    return app
