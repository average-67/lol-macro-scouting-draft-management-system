from lol_draft.core.windows import (
    one_spelling,
    patch_ends,
    patch_range,
    scope_parts,
    slug,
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


def test_several_seasons_or_events_are_one_window() -> None:
    assert scope_parts("2025,2026") == {"2025", "2026"}
    assert scope_parts("cup-2026,2025~patches-16.1-16.2") == {"cup-2026", "2025"}
    assert scope_parts("all") == scope_parts("patches-16.1-16.2") == frozenset()


def test_one_window_has_one_spelling() -> None:
    assert one_spelling("2026,2025,2026") == "2025,2026"
    assert one_spelling("b,a~patches-16.1-16.2") == "a,b~patches-16.1-16.2"
    assert one_spelling("patches-16.1-16.2") == "patches-16.1-16.2"


def test_patch_ends_keep_the_names() -> None:
    assert patch_ends("2026~patches-16.01-16.10") == ("16.01", "16.10")
    assert patch_ends("patches-16.01") == ("16.01", "")
    assert patch_ends("2026") is None
