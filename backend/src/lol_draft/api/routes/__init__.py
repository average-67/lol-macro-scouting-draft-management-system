# one module per area, as in the VALORANT app
from fastapi import APIRouter

from lol_draft.api.routes import catalog, champions, draft, team


def routers() -> list[APIRouter]:
    return [
        catalog.router(),
        catalog.scoped(),
        team.router(),
        draft.router(),
        champions.router(),
    ]
