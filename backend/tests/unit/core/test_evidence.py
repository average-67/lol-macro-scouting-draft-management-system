from collections import Counter

from lol_draft.core.evidence import Claimed, Evidence, Rate, wilson
from lol_draft.core.order import ranked
from lol_draft.core.stats import share_of, x_of_n
from lol_draft.schemas.enums import Unit


def test_x_of_n_text() -> None:
    assert x_of_n(Rate(x=9, n=14, unit=Unit.games)) == "9/14 games"


def test_rate_zero_n_has_no_share() -> None:
    assert share_of(Rate(x=0, n=0, unit=Unit.games)) is None


def test_wilson_70pct_at_10() -> None:
    lo, hi = wilson(7, 10)
    assert lo is not None
    assert hi is not None
    assert (round(lo, 2), round(hi, 2)) == (0.40, 0.89)
    assert wilson(0, 0) == (None, None)


def test_rate_carries_its_wilson_range_and_the_thin_flag() -> None:
    r = Rate(x=7, n=10, unit=Unit.games)
    assert (r.low, r.high, r.thin) == (0.397, 0.892, False)
    assert (Rate(x=0, n=0, unit=Unit.games).low, share_of(Rate(x=0, n=0, unit=Unit.games))) == (
        None,
        None,
    )
    assert Rate(x=3, n=7, unit=Unit.games).thin


def test_ranked_breaks_ties_by_name_whatever_the_insertion_order() -> None:
    assert ranked(Counter(["b", "a", "c", "c"])) == [("c", 2), ("a", 1), ("b", 1)]
    assert ranked(Counter(["b", "a"]), 1) == [("a", 1)]


def test_claimed_is_flat_and_its_test_is_optional() -> None:
    assert list(Evidence) == ["repeats", "history", "estimated", "untested"]
    got = Claimed(evidence=Evidence.history)
    assert got.model_dump() == {"evidence": "history", "test": None}
    assert Claimed(evidence="repeats", test="macro_cs15").test == "macro_cs15"
