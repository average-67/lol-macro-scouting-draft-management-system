import base64
import gc
import secrets
import time
from collections import OrderedDict, deque
from typing import TYPE_CHECKING, Any

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from lol_draft.api.body import BodyLimit
from lol_draft.api.cache import AnswerCache, Next
from lol_draft.api.deps import GATES
from lol_draft.api.errors import error_response, install_handlers
from lol_draft.api.routes import routers
from lol_draft.dao.answers import AnswerDao
from lol_draft.dao.catalog import Catalog
from lol_draft.dao.counters import CounterDao
from lol_draft.dao.engine import connect
from lol_draft.dao.profiles import LOGOS_URL, Profiles
from lol_draft.schemas.enums import ErrorCode
from lol_draft.schemas.errors import ErrorOut

if TYPE_CHECKING:
    from pathlib import Path

    from starlette.types import Scope

    from lol_draft.core.settings import Settings

TITLE = "lol-draft"
VERSION = "0.1.0"
DESCRIPTION = """
League of Legends draft preparation for coaches: scouting reports, map play, a live Fearless
draft board and series ledger, built on the GRID esports data.

**One data path.** Every answer is read from the aggregate-only app database written by
`lol-draft export` (`backend/data/app.duckdb`), the same wherever the API runs; `lol-draft serve`
refuses to start without it. Every answer counts the games up to the data cut (`data_cut` in
`/api/health`).

**No GRID IDs.** Teams are keyed by name slug (`/api/teams`), players by name, series by
`YYYY-MM-DD-slugA-slugB`.

**Every number is a count, a share or a measure.** A share is `count` of `total` (12 of 20
games); the client divides it and greys a small `total`. A measure is a value in the unit of its
field name (gold, per minute), beside its `games`. Two kinds of content: a record (what
happened, no marker) and a flag (a call whose held-out test passed, in /api/teams/{team}/flags;
/api/accuracy says how sure we are).

**Windows** are seasons and events (tournaments), never day counts;
`/api/teams/{team}/filters` lists the values a team has games in. Game filters (`window`,
`opponent`, `game_number`, `side`, `patch`, `phase`) narrow the games an answer counts, row filters
(`player`, `role`, `champion`) narrow its rows; one a route cannot apply is 422.

**Access.** With a password set, every route but `/api/health` sits behind a password gate: HTTP
Basic, any user name, the shared password; without it the answer is 401. Browser origins are
allowed by CORS; each client is limited to a number of requests a minute (429).

**Settings** (environment variables): `LOL_DRAFT_PASSWORD` turns the password gate on;
`LOL_DRAFT_CORS_ORIGINS` is a comma-separated list of allowed origins (unset: localhost,
127.0.0.1 and file:// pages only); `LOL_DRAFT_RATE_LIMIT` is the requests per client a minute;
`LOL_DRAFT_APP_DB` points the API at another app database.

**Team features** (`/api/teams/{team}/...`): a window is "all", one season or one event, and
nothing stored for the request (a window or slice with no games) answers 404
`no_games_in_window`, or `no_round_detail` when the team has games there but none with in-game
detail (result-only data) and the feature needs it: objectives, economy and the maps.
The draft board, ledger, forecast and lane answers read the app
database's counters, counted at the data cut. Aggregates only: no dates, no single game.

**Draft lists** count each player's games by recency bucket, and carry codes and counts only
(`Why.code`): the client words them.

Errors: every 404, 413, 422, 401 and 429 is `{"code", "params"}`: a stable code and the values
for its
message; the client words it.
"""
TAGS = [
    {
        "name": "data",
        "description": "What the data holds: health, teams, champions, filters, and the "
        "league-wide accuracy of each call (held-out tests against plain guesses).",
    },
    {"name": "team", "description": "One team's features, each beside the league."},
    {
        "name": "draft",
        "description": "The draft itself: forecast before it, the live board and the Fearless "
        "ledger of a series in progress.",
    },
    {"name": "champions", "description": "One champion's lane answers."},
]
CACHED = 256
WINDOW_S = 60.0
MAX_CLIENTS = 10_000


def _password_gate(app: FastAPI, password: str) -> None:
    expected = password.encode()

    @app.middleware("http")
    async def gate(request: Request, call_next: Next) -> Response:
        scheme, _, value = request.headers.get("authorization", "").partition(" ")
        given = b""
        if scheme.lower() == "basic":
            try:
                given = base64.b64decode(value).partition(b":")[2]
            except ValueError:
                given = b""
        # the host's healthcheck carries no password; health holds counts only
        if request.url.path == "/api/health" or secrets.compare_digest(given, expected):
            return await call_next(request)
        challenge = {"WWW-Authenticate": 'Basic realm="lol-draft"'}
        return error_response(
            ErrorCode.unauthorized, status.HTTP_401_UNAUTHORIZED, headers=challenge
        )


# the proxy's header when the settings name one (the host overwrites it); generic forwarding
# headers are user-controlled
def _client(request: Request, header: str | None) -> str:
    named = request.headers.get(header, "").strip() if header else ""
    return named or (request.client.host if request.client else "")


# in-process, per instance (one replica serves the app)
def _rate_limit(app: FastAPI, rate: int, header: str | None) -> None:
    hits: OrderedDict[str, deque[float]] = OrderedDict()

    @app.middleware("http")
    async def limit(request: Request, call_next: Next) -> Response:
        now = time.monotonic()
        client = _client(request, header)
        recent = hits.get(client)
        if recent is None:
            if len(hits) >= MAX_CLIENTS:
                hits.popitem(last=False)
            recent = hits[client] = deque()
        else:
            hits.move_to_end(client)
        while recent and now - recent[0] > WINDOW_S:
            recent.popleft()
        if len(recent) >= rate:
            return error_response(ErrorCode.rate_limited, status.HTTP_429_TOO_MANY_REQUESTS)
        recent.append(now)
        return await call_next(request)


# file:// pages send the origin "null": allowed with the local pages, only while no origin is listed
def _cors(app: FastAPI, origins: tuple[str, ...]) -> None:
    local = r"^(null|https?://(localhost|127\.0\.0\.1)(:\d+)?)$"
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(origins),
        allow_origin_regex=None if origins else local,
        allow_methods=["GET", "POST"],
        allow_headers=["Authorization", "Content-Type"],
    )


ERRORS: dict[int | str, dict[str, Any]] = {404: {"model": ErrorOut}, 422: {"model": ErrorOut}}


def _base() -> FastAPI:
    app = FastAPI(
        title=TITLE,
        version=VERSION,
        description=DESCRIPTION,
        openapi_tags=TAGS,
        responses=ERRORS | GATES,
        separate_input_output_schemas=False,
        generate_unique_id_function=lambda route: route.name,
    )
    for router in routers():
        app.include_router(router)
    return app


# what the first request would read, read before the server takes requests; those tables live
# as long as the process, so the collector stops walking them: a full collection over them paused
# a request by 43-48 ms (measured 2026-12-13)
def warm(app: FastAPI) -> None:
    app.state.catalog.warm()
    app.state.counters.warm()
    gc.freeze()


# the routes read the app database only through dependencies, so the schema needs none
def contract() -> dict[str, Any]:
    return _base().openapi()


# the app database is opened on the first request
def create_app(settings: Settings) -> FastAPI:
    engine = connect(settings.app_db, read_only=True)
    app = _base()
    app.state.settings = settings
    catalog = Catalog(engine, Profiles(settings.logos_dir))
    catalog.check_export_version(allow_missing=True)
    app.state.catalog = catalog
    app.state.answers = AnswerDao(engine)
    app.state.counters = CounterDao(engine)
    app.middleware("http")(AnswerCache(CACHED))
    if settings.password:
        _password_gate(app, settings.password)
    # added after the gate, so it runs before it: a client without the password is limited too
    _rate_limit(app, settings.rate_limit, settings.client_ip_header)

    # after the cache, so the cache keeps plain bodies and each client gets its own encoding
    app.add_middleware(GZipMiddleware, minimum_size=2048)
    app.add_middleware(BodyLimit)
    # outermost: a browser's preflight is answered before the password gate asks for credentials
    _cors(app, settings.cors_origins)

    install_handlers(app)
    if settings.logos_dir.is_dir():
        app.mount(LOGOS_URL, StaticFiles(directory=settings.logos_dir), name="logos")
    _web(app, settings.web_dir)
    return app


class _AppPages(StaticFiles):
    """The built app; a deep link such as /teams/x/draft is a route of the app, not a file, so it
    gets index.html with 200. Unknown /api paths and missing files (a name with a dot) stay 404."""

    async def get_response(self, path: str, scope: Scope) -> Response:
        try:
            return await super().get_response(path, scope)
        except HTTPException as e:
            page = path.rsplit("/", 1)[-1]
            if e.status_code != status.HTTP_404_NOT_FOUND or path.startswith("api") or "." in page:
                raise
            return await super().get_response("index.html", scope)


# mounted last, so every /api route keeps priority
def _web(app: FastAPI, web: Path | None) -> None:
    if web:
        app.mount("/", _AppPages(directory=web, html=True), name="web")
