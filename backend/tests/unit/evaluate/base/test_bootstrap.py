from lol_draft.evaluate.base.bootstrap import cluster_bootstrap, cluster_gain


def test_bootstrap_span_is_fixed_by_the_seed_and_holds_the_pooled_rate() -> None:
    clusters = [(3, 4), (1, 4), (4, 4), (0, 4), (2, 4)]
    span = cluster_bootstrap(clusters)
    assert span is not None
    assert span == cluster_bootstrap(clusters)
    assert span[0] <= 10 / 20 <= span[1]


def test_too_few_series_give_no_span() -> None:
    assert cluster_bootstrap([(3, 4)] * 4) is None
    assert cluster_bootstrap([]) is None


def test_a_wider_spread_of_series_gives_a_wider_span() -> None:
    even = cluster_bootstrap([(2, 4)] * 10)
    uneven = cluster_bootstrap([(4, 4)] * 5 + [(0, 4)] * 5)
    assert even is not None
    assert uneven is not None
    assert uneven[1] - uneven[0] > even[1] - even[0]


def test_clusters_may_carry_summed_differences() -> None:
    span = cluster_bootstrap([(1.5, 3), (2.0, 3), (1.0, 3), (2.5, 3), (1.5, 3), (2.0, 3)])
    assert span is not None
    assert 0 < span[0] <= 0.6 <= span[1]


def test_gain_span_is_fixed_by_the_seed_and_needs_five_series() -> None:
    series = [(3, 4, 1, 4), (4, 4, 2, 4), (3, 4, 2, 4), (4, 4, 1, 4), (2, 4, 1, 4)]
    span = cluster_gain(series)
    assert span is not None
    assert span == cluster_gain(series)
    assert 0 < span[0] <= 16 / 20 - 7 / 20 <= span[1]
    assert cluster_gain(series[:4]) is None
