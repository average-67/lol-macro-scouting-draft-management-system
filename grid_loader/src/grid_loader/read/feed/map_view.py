import math
from typing import NamedTuple

type Point = tuple[float, float]

FOUNTAINS: dict[str, Point] = {"blue": (499.0, 386.0), "red": (14445.0, 14316.0)}
FOUNTAIN_RADIUS = 1000.0
PICTURE_LEFT, PICTURE_WIDTH = 619 / 14990, 13946 / 14990
PICTURE_BOTTOM, PICTURE_HEIGHT = 506 / 15100, 13930 / 15100


class Frame(NamedTuple):
    base: Point
    forward: Point
    to_top: Point
    length: float

    def view(self, at: Point) -> Point:
        x, y = at[0] - self.base[0], at[1] - self.base[1]
        depth = (x * self.forward[0] + y * self.forward[1]) / self.length
        side = (x * self.to_top[0] + y * self.to_top[1]) / self.length
        return depth - side, depth + side


def frame(mine: Point, theirs: Point) -> Frame:
    dx, dy = theirs[0] - mine[0], theirs[1] - mine[1]
    length = math.hypot(dx, dy)
    forward = dx / length, dy / length
    to_top = (-forward[1], forward[0])
    if to_top[1] < to_top[0]:
        to_top = (-to_top[0], -to_top[1])
    return Frame(mine, forward, to_top, length)


def fountain(side: str, starts: list[Point]) -> Point:
    usual = FOUNTAINS[side]
    if not starts:
        return usual
    seen = sum(x for x, _ in starts) / len(starts), sum(y for _, y in starts) / len(starts)
    is_near = abs(seen[0] - usual[0]) + abs(seen[1] - usual[1]) < FOUNTAIN_RADIUS
    return seen if is_near else usual


def on_picture(view: Point) -> Point:
    x, y = view
    return x * PICTURE_WIDTH + PICTURE_LEFT, 1 - (y * PICTURE_HEIGHT + PICTURE_BOTTOM)
