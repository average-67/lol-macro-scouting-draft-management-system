from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest

from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.rules import SERVED
from lol_draft.schemas.common import Suggestion
from lol_draft.schemas.enums import CheckKey, SuggestionAction, WhyCode, WindowKind
from lol_draft.schemas.matchup import MatchupOut
from lol_draft.schemas.window import Window
from lol_draft.services.lines import build_lines
from support.grid import FakeGrid, FakeTeam, counters_of, game

if TYPE_CHECKING:
    from lol_draft.dao.counters import CounterDao

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)
A, B = "alpha", "beta"


@pytest.fixture(scope="module")
def counts(tmp_path_factory: pytest.TempPathFactory) -> CounterDao:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path_factory.mktemp("lines"))
    for i in range(6):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5))
    return counters_of(grid)


def _ban(champion: str, count: int) -> Suggestion:
    return Suggestion(
        subject=champion,
        action=SuggestionAction.ban,
        why=WhyCode.banned_against_opponent,
        rate=Share(count=count, total=6),
        elsewhere=Share(count=0, total=6),
    )


ALL = Window(key="all", kind=WindowKind.all)


def test_each_line_names_the_player_it_hits_and_what_he_picks_instead(counts: CounterDao) -> None:
    pair = MatchupOut.model_construct(
        window=ALL,
        games=6,
        team_bans=[_ban("Sejuani", 4), _ban("Zed", 2)],
        opponent_bans=[_ban("Ahri", 3)],
    )
    out = build_lines(counts, pair, A, B)
    assert (out.window, out.games) == (ALL, 6)
    (mid,) = out.protect
    assert (mid.champion, mid.rate) == ("Ahri", Share(count=3, total=6))
    assert mid.in_pool_of == counts.lineup(A)["mid"]  # his own pool: protect
    assert 0 < len(mid.instead) <= 3
    assert "Ahri" not in mid.instead
    locked = mid.instead[0]
    assert locked not in build_lines(counts, pair, A, B, frozenset({locked})).protect[0].instead
    jungle, zed = out.target
    assert jungle.in_pool_of == counts.lineup(B)["jungle"]  # their pool: target
    assert "Sejuani" not in jungle.instead
    assert (zed.in_pool_of, zed.instead) == (None, [])  # in no pool: nothing to replace


def test_the_protect_test_is_a_record() -> None:
    assert SERVED[CheckKey.protect] == Evidence.history
