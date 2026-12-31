from collections import Counter

from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.order import ranked
from lol_draft.core.numbers.samples import share_of, x_of_n


def test_x_of_n_text() -> None:
    assert x_of_n(Share(count=9, total=14)) == "9/14"


def test_a_share_with_no_chances_has_no_share() -> None:
    assert share_of(Share(count=0, total=0)) is None


def test_a_share_is_a_count_and_its_total_only() -> None:
    assert Share(count=7, total=10).model_dump() == {"count": 7, "total": 10}


def test_ranked_breaks_ties_by_name_whatever_the_insertion_order() -> None:
    assert ranked(Counter(["b", "a", "c", "c"])) == [("c", 2), ("a", 1), ("b", 1)]
    assert ranked(Counter(["b", "a"]), 1) == [("a", 1)]
