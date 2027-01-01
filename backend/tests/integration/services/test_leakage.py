import json
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from lol_draft.dao.reads.games import tracked_teams
from lol_draft.services.draft.lists.counter_rows import draft_rows
from support.lec import play
from support.world import Side, World

if TYPE_CHECKING:
    from support.world import Open

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
LATER = ["Zed", "Lee Sin", "Azir", "Kalista", "Thresh"]
START = datetime(2026, 2, 1, tzinfo=UTC)
AS_OF = START + timedelta(days=12, hours=12)


def views(store: Open, *, rewrite: bool) -> str:
    world = World()
    for i in range(20):
        when = START + timedelta(days=i)
        later = when > AS_OF
        ours = Side("alpha", LATER if later and rewrite else A5)
        ours.stats = {"top": {"gold_15": 5000.0 + 100 * i}}
        winner = "red" if later and rewrite else "blue"
        play(world, ours, Side("beta", B5), when, winner=winner)
    found = store(world)
    return json.dumps(draft_rows(found, tracked_teams(found), AS_OF), sort_keys=True, default=str)


def test_later_games_change_nothing(store: Open) -> None:
    assert views(store, rewrite=False) == views(store, rewrite=True)


def test_champion_roles_keep_rare_champions_as_league_labels(store: Open) -> None:
    db = World()
    db.game(
        Side("a", ["Zed", "Vi", "Ahri", "Jinx", "Nami"]),
        Side("b", ["Zed", "Sejuani", "Syndra", "Xayah", "Rakan"]),
    )
    for _ in range(2):
        db.game(
            Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
            Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
        )
    roles = draft_rows(store(db), {})["champion_roles"]

    by_champion = {row["champion"]: row for row in roles}
    assert by_champion["Zed"] == {"champion": "Zed", "usual": "top", "main": "top"}
    assert by_champion["Aatrox"] == {
        "champion": "Aatrox",
        "usual": "top",
        "main": "top",
    }
