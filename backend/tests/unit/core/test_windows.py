from lol_draft.core.windows import (
    is_last,
    is_range,
    last_n,
    patch_range,
    range_key,
    slug,
    window_label,
    window_scope,
)


def test_slug() -> None:
    assert slug("G2 Esports") == "g2-esports"
    assert slug("  Team  BDS! ") == "team-bds"
    assert slug("Leviatán") == "leviatan"


# the sheet names its window in words, not by its key
def test_window_label_reads_as_words() -> None:
    assert window_label("all") == "all games"
    assert window_label("patches-11.00-11.00") == "patch 11.00"
    assert window_label("patches-16.2-16.10") == "patches 16.2 to 16.10"
    assert window_label("2025") == "2025"
    assert window_label("vct-americas-stage-1-2025") == "vct-americas-stage-1-2025"


def test_patch_range_reads_bare_and_scoped_keys() -> None:
    assert patch_range("patches-16.12-16.15") == ((16, 12), (16, 15))
    assert patch_range("2026~patches-16.12-16.15") == ((16, 12), (16, 15))
    assert patch_range("lcs-spring-2026~patches-16.2-16.10") == ((16, 2), (16, 10))
    assert patch_range("2026") is None
    assert patch_range("lcs-spring-2026") is None


def test_window_scope_is_all_for_a_bare_key() -> None:
    assert window_scope("patches-16.1-16.2") == "all"
    assert window_scope("2026~patches-16.1-16.2") == "2026"
    assert window_scope("cup-2026") == "cup-2026"
    assert window_scope("all") == "all"


def test_range_key_joins_scope_and_patches() -> None:
    assert range_key("all", "16.1", "16.2") == "patches-16.1-16.2"
    assert range_key("2026", "16.1", "16.2") == "2026~patches-16.1-16.2"
    assert is_range("2026~patches-16.1-16.2")
    assert is_range("patches-16.1-16.2")
    assert not is_range("2026")


def test_window_label_names_the_scope_of_a_range() -> None:
    assert window_label("2026~patches-16.2-16.10") == "2026, patches 16.2 to 16.10"
    assert window_label("cup-2026~patches-16.2-16.2") == "cup-2026, patch 16.2"


def test_last_n_keys() -> None:
    assert last_n("last-10") == 10
    assert last_n("last-5") == 5
    assert last_n("last-7") is None
    assert last_n("last-10@x") is None
    assert last_n("2026") is None
    assert is_last("last-20")
    assert not is_last("patches-1.1-1.2")


def test_window_label_of_last_n() -> None:
    assert window_label("last-10") == "last 10 games"
