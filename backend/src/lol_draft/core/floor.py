# What the app database keeps and what the leak scan fails on (docs/decisions.md, "Data rules"). The
# licence allows results, statistics, drafts and single-game counts; it forbids the GRID files, the
# raw event data and GRID IDs.

GRID = 20  # stored map cells per side: 5 x 5 of the build's 100 grid
FORBIDDEN_COLUMNS = frozenset({"game_id", "series_id", "player_id", "team_id"})

RATE_KEYS = frozenset({"x", "n", "unit"})


# the shape of a published Share, read from a dict
def is_rate(d: dict) -> bool:
    return d.keys() >= RATE_KEYS
