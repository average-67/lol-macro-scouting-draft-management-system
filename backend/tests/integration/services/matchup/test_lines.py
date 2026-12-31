from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.rules import SERVED
from lol_draft.schemas.common import Suggestion
from lol_draft.schemas.enums import CheckKey, SuggestionAction, WhyCode, WindowKind
from lol_draft.schemas.matchup.matchup import MatchupOut
from lol_draft.schemas.window import Window
from lol_draft.services.matchup.lines import build_lines
from support.lec import counters_of, play
from support.world import Side, World

if TYPE_CHECKING:
    from lol_draft.services.draft.lists.counters import Counters
    from support.world import Open

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)
A, B = "alpha", "beta"


@pytest.fixture(scope="module")
def counts(store: Open) -> Counters:
    world = World()
    for i in range(6):
        play(world, Side(A, A5), Side(B, B5), START + timedelta(days=i))
    return counters_of(store(world))


def _ban(champion: str, count: int) -> Suggestion:
    return Suggestion(
        subject=champion,
        action=SuggestionAction.ban,
        why=WhyCode.banned_against_opponent,
        rate=Share(count=count, total=6),
        elsewhere=Share(count=0, total=6),
    )


ALL = Window(key="all", kind=WindowKind.all)


def test_each_line_names_the_player_it_hits_and_what_he_picks_instead(counts: Counters) -> None:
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
    assert mid.in_pool_of == counts.lineup(A)["mid"]
    assert 0 < len(mid.instead) <= 3
    assert "Ahri" not in mid.instead
    locked = mid.instead[0]
    assert locked not in build_lines(counts, pair, A, B, frozenset({locked})).protect[0].instead
    jungle, zed = out.target
    assert jungle.in_pool_of == counts.lineup(B)["jungle"]
    assert "Sejuani" not in jungle.instead
    assert (zed.in_pool_of, zed.instead) == (None, [])


def test_the_protect_test_is_a_record() -> None:
    assert SERVED[CheckKey.protect] == Evidence.history
