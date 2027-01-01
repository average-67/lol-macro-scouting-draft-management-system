from lol_draft.schemas.enums import MapPhase
from lol_draft.services.game.maps import _kept, phase_of


def test_a_phase_ends_before_its_bound() -> None:
    assert phase_of(0) == MapPhase.laning
    assert phase_of(839) == MapPhase.laning
    assert phase_of(840) == MapPhase.mid
    assert phase_of(1499) == MapPhase.mid
    assert phase_of(1500) == MapPhase.late


def test_every_cell_with_a_spot_is_kept_in_its_phase_and_the_whole_game() -> None:
    kept = _kept({(MapPhase.laning, 3, 0): 8, (MapPhase.late, 3, 0): 1, (MapPhase.mid, 4, 1): 5})
    assert kept[None] == {(3, 0): 9, (4, 1): 5}
    assert kept[MapPhase.laning] == {(3, 0): 8}
    assert kept[MapPhase.late] == {(3, 0): 1}
    assert kept[MapPhase.mid] == {(4, 1): 5}
