from typing import TYPE_CHECKING

from lol_draft.core.evidence import Share
from lol_draft.core.rules import ACCURACY_OF
from lol_draft.schemas.enums import AccuracyKind
from lol_draft.services import flags
from lol_draft.services.rows import team_games
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from support.build_db import Connect

C9 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
TL = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


# c9 plays 10 games in 5 series of two: it bans Zed in all 10; tl bans Vi in the first game of each
# series; two other teams play each other and ban Vi once in ten games
def world() -> BuildDb:
    db = BuildDb()
    for i in range(5):
        for number in (1, 2):
            db.game(
                Side("c9", C9, bans=["Zed"]),
                Side("tl", TL, bans=["Vi"] if number == 1 else ["Zeri"]),
                number=number,
                series=f"s{i}",
            )
    for i in range(10):
        db.game(
            Side("a", TL, bans=["Vi"] if i == 0 else ["Zeri"]),
            Side("b", TL, bans=["Zeri"]),
            series=f"o{i}",
        )
    return db


def test_a_ban_line_is_a_flag_with_the_leagues_count_beside_it(connect: Connect) -> None:
    rows = team_games(connect(world()), "all")
    zed = next(f for f in flags.ban_lines(rows, "c9") if f.subject == "Zed")
    assert zed.kind == AccuracyKind.ban_line
    assert (zed.count, zed.total) == (10, 10)
    assert zed.league == Share(count=0, total=30)
    assert zed.value is None
    assert not any(f.subject == "Vi" for f in flags.ban_lines(rows, "c9"))  # a pick line is no flag


def test_flags_need_eight_games(connect: Connect) -> None:
    db = BuildDb()
    for i in range(7):
        db.game(Side("c9", C9, bans=["Zed"]), Side("tl", TL), series=f"s{i}")
    assert flags.ban_lines(team_games(connect(db), "all"), "c9") == []


def test_every_flag_kind_is_an_accuracy_kind() -> None:
    assert flags.HELD
    assert AccuracyKind.protect not in flags.HELD  # failed its test: a record in /lines
    assert set(ACCURACY_OF.values()) >= flags.HELD
