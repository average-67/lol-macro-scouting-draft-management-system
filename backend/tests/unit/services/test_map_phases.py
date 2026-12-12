from lol_draft.schemas.enums import MapPhase
from lol_draft.services.maps import _kept, phase_of


def test_a_phase_ends_before_its_bound() -> None:
    assert phase_of(0) == MapPhase.laning
    assert phase_of(839) == MapPhase.laning
    assert phase_of(840) == MapPhase.mid
    assert phase_of(1499) == MapPhase.mid
    assert phase_of(1500) == MapPhase.late


def test_cells_keep_eight_spots_in_each_phase() -> None:
    kept = _kept({(MapPhase.laning, 3, 0): 8, (MapPhase.late, 3, 0): 7, (MapPhase.mid, 4, 1): 5})
    assert kept[None] == {(3, 0): 15}
    assert kept[MapPhase.laning] == {}  # 15 - 8 would show the hidden 7 late spots
    assert kept[MapPhase.late] == {}
    assert kept[MapPhase.mid] == {}


def test_a_whole_cell_minus_its_phase_cells_never_leaves_one_to_seven() -> None:
    counts = {(MapPhase.laning, 0, 0): 10, (MapPhase.mid, 0, 0): 9, (MapPhase.late, 0, 0): 3}
    kept = _kept(counts)
    assert kept[None] == {(0, 0): 22}
    assert kept[MapPhase.laning] == {(0, 0): 10}
    assert (0, 0) not in kept[MapPhase.mid]  # 22 - 10 - 9 = 3: the smaller part hides
    exact = _kept({(MapPhase.laning, 0, 0): 8, (MapPhase.mid, 0, 0): 8})
    assert exact[MapPhase.laning] == exact[MapPhase.mid] == {(0, 0): 8}
