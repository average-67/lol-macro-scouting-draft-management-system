from typing import TYPE_CHECKING

import pytest

from lol_draft.services import matchup, rows
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection

    from support.build_db import Connect

C9 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
TL = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
FLY = ["Renekton", "Lee Sin", "Azir", "Kalista", "Thresh"]


# twelve best-of-two series in one split: c9 against tl and fly, tl against fly; c9 bans Zed in
# game 1 of each series and is on blue in game 1
def league() -> BuildDb:
    db = BuildDb()
    for i in range(4):
        for other, picks in (("tl", TL), ("fly", FLY)):
            series = f"c9-{other}-{i}"
            db.game(
                Side("c9", C9, bans=["Zed"], kills=[(0.5, 0.5)] * 3),
                Side(other, picks, bans=["Zeri"]),
                series=series,
            )
            db.game(
                Side(other, picks, bans=["Zeri"]),
                Side("c9", ["Ornn", "Vi", "Orianna", "Jinx", "Nami"], bans=["Yone"]),
                winner="red",
                number=2,
                series=series,
                first_pick="red",
            )
        db.game(Side("tl", TL), Side("fly", FLY), series=f"tl-fly-{i}")
    return db


@pytest.fixture
def connect(tmp_path: Path) -> Iterator[Connect]:
    engines = []

    def open_(db: BuildDb) -> Connection:
        engine = db.write(tmp_path / f"build{len(engines)}.duckdb")
        engines.append(engine)
        return engine.connect()

    yield open_
    rows.clear()
    matchup.records.cache_clear()
    for e in engines:
        e.dispose()


@pytest.fixture
def build_db(connect: Connect) -> Connection:
    return connect(league())
