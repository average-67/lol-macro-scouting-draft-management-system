from lol_draft.core.windows import (
    is_patch_window,
    patch_range,
    range_key,
    slug,
    split_scope,
    window_scope,
)


def test_slug() -> None:
    assert slug("G2 Esports") == "g2-esports"
    assert slug("  Team  BDS! ") == "team-bds"
    assert slug("Leviatán") == "leviatan"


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
    assert is_patch_window("2026~patches-16.1-16.2")
    assert is_patch_window("patches-16.1-16.2")
    assert not is_patch_window("2026")


def test_scope_keys_round_trip() -> None:
    assert split_scope("2026~patches-16.2-16.10") == ("2026", "patches-16.2-16.10")
    assert split_scope("2026") == ("2026", "")
