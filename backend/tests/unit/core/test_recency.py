from lol_draft.core.draft.pools import RECENCY, bucket_counts


def _slow(history: list[str]) -> dict[str, list[int]]:
    out: dict[str, list[int]] = {}
    for age, champion in enumerate(reversed(history)):
        b = next((i for i, (lo, hi) in enumerate(RECENCY) if lo <= age < hi), None)
        if b is not None:
            out.setdefault(champion, [0] * len(RECENCY))[b] += 1
    return out


def test_bucket_counts_match_the_direct_lookup_at_every_length() -> None:
    for n in (0, 1, 9, 10, 11, 25, 40, 60, 200):
        history = [f"c{i % 7}" for i in range(n)]
        assert bucket_counts(history) == _slow(history)
