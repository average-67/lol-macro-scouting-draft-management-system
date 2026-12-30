"""Compares Lookout's numbers with what the app's own code reads from the reader's file."""

import sys
from collections import Counter

import duckdb
from sqlalchemy import create_engine

from config import BUILD
from pg import psql

from lol_draft.core.windows import slug
from lol_draft.dao.build_reads.positions import spot_counts
from lol_draft.schemas.enums import MapKind
from lol_draft.services.objectives import outer_plates

pg = lambda s: [tuple(x.split("|")) for x in psql(s).splitlines()]
num = lambda v: int(float(v or 0))


def same(what: str, mine: dict, theirs: dict) -> None:
    wrong = {
        k: (mine.get(k), theirs.get(k))
        for k in mine.keys() | theirs.keys()
        if mine.get(k) != theirs.get(k)
    }
    print(
        f"{'same' if not wrong else 'DIFFERENT'}: {what}, {len(mine)} values",
        dict(list(wrong.items())[:4]) if wrong else "",
    )
    if wrong:
        sys.exit(1)


d = duckdb.connect(BUILD, read_only=True)
d.execute("set timezone = 'UTC'")
theirs = Counter()
for name, plates, win, dragons, starter in d.execute(
    "select n.name, plates, win, dragons, t.source = 'grid' from teams t join names n using (team) where started_at is not null"
).fetchall():
    if starter:
        k = slug(name)
        theirs[k, "games"] += 1
        theirs[k, "wins"] += win
        theirs[k, "plates"] += outer_plates(plates)
        theirs[k, "dragons"] += dragons
mine = {
    (k, w): num(x)
    for k, *v in pg(
        "select slug, count(*), count(*) filter (where is_winner), sum((select count(*) from events.objectives o where o.game_id = f.game_id and o.team_id = f.team_id and kind = 'plate' and coalesce(tower_tier, 1) = 1 and happened_at < 840)), sum(dragons) from team_game_facts f join teams t on t.id = f.team_id where has_timeline group by 1"
    )
    for w, x in zip(("games", "wins", "plates", "dragons"), v)
}
same(
    "games, wins, plates and dragons of every team",
    {k: v for k, v in mine.items() if v},
    {k: v for k, v in theirs.items() if v},
)
fixed = "not ({0} = 'Malrang' and {1} in ('Rell', 'Karma'))"  # a wrong role in the feed that the loader corrects
theirs = {
    (p, str(y), r or "", c): str(n)
    for p, y, r, c, n in d.execute(f"""select last, year(started_at), role, champion, count(*) from players join (select player, lower(arg_max(name, started_at)) last from players group by 1) using (player)
    where started_at is not null and {fixed.format("name", "champion")} group by all""").fetchall()
}
same(
    "champion games of every player",
    {
        k[:4]: k[4]
        for k in pg(
            f"select lower(player), extract(year from started_at)::int, role, champion, count(*) from player_game_facts where {fixed.format('player', 'champion')} group by 1, 2, 3, 4"
        )
    },
    theirs,
)
names = d.execute("select team, name from names").fetchall()
d.close()

with create_engine(f"duckdb:///{BUILD}", connect_args={"read_only": True}).connect() as c:
    for s in ("cloud9", "t1", "g2-esports"):
        team = next(t for t, n in names if slug(n) == s)
        for kind, k, grid in (
            (MapKind.wards, "ward", 10),
            (MapKind.kills, "kill", 5),
            (MapKind.deaths, "death", 5),
        ):
            theirs = Counter()
            for (phase, cell, _), n in spot_counts(c, "all", kind, team, None).items():
                theirs[("early", "middle", "late")[list(type(phase)).index(phase)], str(cell)] += n
            base = (
                "and (m.x - 619 / 14990.0) * 14990 / 13946 + (1 - m.y - 506 / 15100.0) * 15100 / 13930 > 0.2 and f.has_all_wards"
                if k == "ward"
                else ""
            )  # the app leaves out the own base
            rows = pg(f"""select case when m.happened_at < 840 then 'early' when m.happened_at < 1500 then 'middle' else 'late' end, floor(m.y * {grid}) * {grid} + floor(m.x * {grid}), count(*)
                from map_places m join team_game_facts f using (game_id, team_id) join teams t on t.id = m.team_id where t.slug = '{s}' and m.kind = '{k}' and f.duration_seconds >= 600 {base} group by 1, 2""")
            same(f"{s}: {k}s per square of the map", {r[:2]: int(r[2]) for r in rows}, dict(theirs))
# movement comes from other events than the kills: a player must have been near the spot at most 5 seconds before dying
near = pg("""select count(*), count(*) filter (where sqrt((p.x - k.x) ^ 2 + (p.y - k.y) ^ 2) < 0.15) from map_places k
    join movement_points p on p.game_id = k.game_id and p.player_id = k.player_id and p.minute = k.happened_at::int / 60 and p.happened_at = k.happened_at::int / 5 * 5 where k.kind = 'death' and k.game_id % 5 = 0""")[
    0
]
print(f"places before a death: {near[1]} of {near[0]} near the spot of the death")
assert int(near[1]) > 0.97 * int(near[0])
