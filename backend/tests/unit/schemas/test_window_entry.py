from lol_draft.schemas.catalog import WindowEntry
from lol_draft.schemas.enums import WindowKind


def test_a_window_under_ten_games_is_thin() -> None:
    def entry(played: int) -> WindowEntry:
        return WindowEntry(
            value="last-5", played=played, kind=WindowKind.last, first=None, last=None
        )

    assert entry(5).thin
    assert not entry(10).thin
