from lol_draft.core.share import shared


def test_equal_rates_and_names_are_one_object() -> None:
    rate = {"x": 3, "n": 9, "unit": "games", "hidden": False, "low": 0.1, "high": 0.6}
    body = shared({"a": dict(rate), "b": [dict(rate)], "name": "AHRI".lower()})
    again = shared({"name": "AHRI".lower()})
    assert body["a"] is body["b"][0]
    assert body["name"] is again["name"]
    assert body["a"] == rate


def test_other_dicts_stay_apart() -> None:
    body = shared({"p": {"games": 3}, "q": {"games": 3}})
    assert body["p"] is not body["q"]
