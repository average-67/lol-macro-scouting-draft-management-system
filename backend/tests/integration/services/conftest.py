from typing import TYPE_CHECKING

import pytest

from support.world import Side, World

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from support.world import Open

C9 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
TL = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
FLY = ["Renekton", "Lee Sin", "Azir", "Kalista", "Thresh"]


def league() -> World:
    world = World()
    for i in range(4):
        for other, picks in (("tl", TL), ("fly", FLY)):
            series = f"c9-{other}-{i}"
            world.game(
                Side("c9", C9, bans=["Zed"], kills=[(0.5, 0.5)] * 3),
                Side(other, picks, bans=["Zeri"]),
                series=series,
            )
            world.game(
                Side(other, picks, bans=["Zeri"]),
                Side("c9", ["Ornn", "Vi", "Orianna", "Jinx", "Nami"], bans=["Yone"]),
                winner="red",
                number=2,
                series=series,
                first_pick="red",
            )
        world.game(Side("tl", TL), Side("fly", FLY), series=f"tl-fly-{i}")
    return world


@pytest.fixture(scope="module")
def league_store(store: Open) -> Store:
    return store(league())
