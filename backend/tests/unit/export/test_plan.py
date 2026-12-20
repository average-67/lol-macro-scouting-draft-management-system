import ast
from pathlib import Path
from unittest.mock import MagicMock

import lol_draft
from lol_draft.core.part import WHOLE
from lol_draft.export.plan import SHAPES, count, keys
from lol_draft.export.writer import Exporter
from lol_draft.schemas.enums import Feature

SRC = Path(lol_draft.__file__).parent
READS = {"read", "find", "of_window"}
# feature -> why it has no entry in SHAPES or no route module of its own; a read whose feature is
# a variable (not a literal Feature.X) is not counted and needs an exception here
NOT_PER_TEAM = {
    Feature.accuracy: "no team, window or slice: written once by Exporter._league",
    Feature.replay: "no window or shape: written once for every team by Exporter._replays",
}
NO_ROUTE_READ = {Feature.filters: "read in dao/catalog.py, served by the filters route"}


# the features named in the first argument of every answers.read / find / of_window, and the second
# of `served`, under `folder`
def _read(folder: str) -> set[str]:
    found: set[str] = set()
    for path in (SRC / folder).rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text())):
            if not isinstance(node, ast.Call):
                continue
            name = getattr(node.func, "attr", "") or getattr(node.func, "id", "")
            if name not in READS | {"served"}:
                continue
            # served(answers, feature, ...) is the team routes' one read
            at = 1 if name == "served" else 0
            arg = node.args[at] if len(node.args) > at else None
            if isinstance(arg, ast.Attribute):
                found.add(Feature[arg.attr])
            elif isinstance(arg, ast.Call) and isinstance(name := arg.args[0], ast.JoinedStr):
                prefix = ast.unparse(name.values[0]).strip("'")  # Feature(f"maps_{kind}")
                found |= {f for f in Feature if f.startswith(prefix)}
    return found


def test_every_stored_feature_has_a_shape_a_read_and_a_route() -> None:
    stored = set(Feature)
    assert set(SHAPES) == stored - set(NOT_PER_TEAM)
    assert set(Exporter(MagicMock()).features) == set(SHAPES)
    assert stored <= _read("dao") | _read("api")
    assert stored - set(NO_ROUTE_READ) <= _read("api/routes")


def test_keys_follow_the_shape() -> None:
    teams = ["a", "b"]
    windows = ["all", "last-5"]

    def cuts(feature: Feature) -> list[tuple[str, str, str]]:
        return [
            (k.window, k.opponent, k.slice) for k, _ in keys(SHAPES[feature], "a", windows, teams)
        ]

    parts = ["", *(f"game:{n}" for n in range(1, 6)), "side:blue", "side:red"]
    assert cuts(Feature.habits) == [("all", "", s) for s in parts] + [
        ("last-5", "", s) for s in parts
    ]
    assert cuts(Feature.matchup) == [
        ("all", "", ""),
        ("all", "b", ""),
        ("last-5", "", ""),
        ("last-5", "b", ""),
    ]
    macro = [k.slice for k, _ in keys(SHAPES[Feature.economy], "a", ["all"], teams)]
    assert macro == ["", "side:blue", "side:red"]
    assert [p for _, p in keys(SHAPES[Feature.filters], "a", windows, teams)] == [WHOLE]


def test_count_matches_the_keys_made() -> None:
    teams = ["a", "b", "c"]
    for shape in SHAPES.values():
        assert count(shape, len(teams)) == len(list(keys(shape, "a", ["all"], teams)))
