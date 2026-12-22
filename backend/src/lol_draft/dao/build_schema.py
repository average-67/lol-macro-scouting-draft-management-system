from duckdb_engine.datatypes import Struct
from sqlalchemy import (
    ARRAY,
    BigInteger,
    Boolean,
    Column,
    DateTime,
    Double,
    Integer,
    MetaData,
    String,
    Table,
)

# Each row's source identifies its data feed ("grid", or "open_access" for the series states).
metadata = MetaData()

SPOT = Struct(
    {"t": BigInteger, "x": Double, "y": Double, "player": String, "assists": ARRAY(String)}
)


def _source() -> Column:
    return Column("source", String, nullable=False)


def _started_at() -> Column:
    return Column("started_at", DateTime(timezone=True))


games = Table(
    "games",
    metadata,
    Column("game", String),
    Column("series", String),
    Column("game_number", Integer),
    Column("event", String),
    Column("league", String),
    Column("split", String),
    Column("season", Integer),
    Column("stage", String),
    Column("patch", String),
    _started_at(),
    Column("blue", String),
    Column("red", String),
    Column("winner", String),
    Column("first_pick_team", String),
    Column("minutes", Double),
    _source(),
)

draft = Table(
    "draft",
    metadata,
    Column("game", String),
    Column("seq", Integer),
    Column("kind", String),
    Column("team", String),
    Column("champion", String),
    Column("phase", Integer),
    Column("role", String),
    _started_at(),
    _source(),
)

players = Table(
    "players",
    metadata,
    Column("game", String),
    Column("team", String),
    Column("player", String),
    Column("name", String),
    Column("champion", String),
    Column("game_role", String),
    Column("net_worth", Double),
    Column("gold_15", Double),
    Column("gold_10", Double),
    Column("vision_score", Double),
    Column("wards_cleared", BigInteger),
    Column("cs_15", Double),
    Column("gold_20", Double),
    Column("damage_share", Double),
    *(Column(f"{n}_at_{m}", Double) for n in ("cs", "xp") for m in (10, 15, 20)),
    _started_at(),
    Column("win", Boolean),
    Column("placeholder", Boolean),
    Column("role", String),
    Column("position", Integer),
    _source(),
)

teams = Table(
    "teams",
    metadata,
    Column("game", String),
    Column("team", String),
    Column("side", String),
    Column("dragons", BigInteger),
    Column("first_tower", Boolean),
    Column("first_herald", Boolean),
    Column("first_dragon", Boolean),
    Column("first_blood", Boolean),
    Column("first_grubs", Boolean),
    Column("control_wards", BigInteger),
    Column("control_wards_enemy", BigInteger),
    Column("wards_bought", BigInteger),
    Column("late_grouped", BigInteger),
    Column("late_snapshots", BigInteger),
    Column("first_blood_s", BigInteger),
    Column("kills_10", BigInteger),
    Column("first_scuttle", Boolean),
    Column("scuttle_side", String),
    Column("first_epic", String),
    Column("took_first_epic", Boolean),
    Column("barons", BigInteger),
    Column("invade", Boolean),
    Column("gold_lead", ARRAY(Double)),
    Column("ward_grid", ARRAY(BigInteger)),
    Column("early_grid", ARRAY(BigInteger)),
    Column("setup", String),
    Column("objectives", ARRAY(String)),
    Column("towers", ARRAY(String)),
    Column("plates", ARRAY(String)),
    Column("ward_spots", ARRAY(SPOT)),
    Column("kill_spots", ARRAY(SPOT)),
    Column("death_spots", ARRAY(SPOT)),
    Column("minutes", Double),
    Column("dragons_total", BigInteger),
    Column("gold_15", Double),
    Column("wards_cleared", BigInteger),
    Column("vision_score", Double),
    Column("jungle_top_start", Boolean),
    _started_at(),
    Column("win", Boolean),
    _source(),
)

names = Table(
    "names",
    metadata,
    Column("team", String),
    Column("name", String),
    _source(),
)

# what the last ingest read and dropped (ingest/report.py), one row per metric
ingest_report = Table(
    "ingest_report",
    metadata,
    Column("metric", String),
    Column("value", BigInteger),
    _source(),
)


# One row per player (and per team) at each of 5, 10, 15, 20, 25 and 30 minutes the game reached.
# Positions in the tables below are in the acting team's map view (own base at 0, 0, enemy base at
# 1, 1), the same as the spots of `teams`.
player_checkpoints = Table(
    "player_checkpoints",
    metadata,
    Column("game", String),
    Column("team", String),
    Column("player", String),
    Column("minute", Integer),
    Column("net_worth", Double),
    Column("xp", Double),
    Column("cs", Double),
    _source(),
)

team_checkpoints = Table(
    "team_checkpoints",
    metadata,
    Column("game", String),
    Column("team", String),
    Column("minute", Integer),
    Column("net_worth", Double),
    Column("xp", Double),
    Column("cs", Double),
    Column("gold_lead", Double),
    _source(),
)

kills = Table(
    "kills",
    metadata,
    Column("game", String),
    Column("t", Integer),
    Column("killer", String),
    Column("victim", String),
    Column("killer_team", String),
    Column("victim_team", String),
    Column("assists", ARRAY(String)),
    Column("killer_x", Double),
    Column("killer_y", Double),
    Column("victim_x", Double),
    Column("victim_y", Double),
    _source(),
)

level_ups = Table(
    "level_ups",
    metadata,
    Column("game", String),
    Column("team", String),
    Column("player", String),
    Column("level", Integer),
    Column("t", Integer),
    _source(),
)

objective_takes = Table(
    "objective_takes",
    metadata,
    Column("game", String),
    Column("t", Integer),
    Column("kind", String),
    Column("variant", String),
    Column("team", String),
    Column("player", String),
    Column("lane", String),
    _source(),
)

control_wards = Table(
    "control_wards",
    metadata,
    Column("game", String),
    Column("t", Integer),
    Column("kind", String),
    Column("team", String),
    Column("player", String),
    Column("spot_x", Double),
    Column("spot_y", Double),
    _source(),
)

# `item_id` is Data Dragon's; `item_kind` is "finished", "boots" or null (data/items.json).
item_trades = Table(
    "item_trades",
    metadata,
    Column("game", String),
    Column("t", Integer),
    Column("kind", String),
    Column("team", String),
    Column("player", String),
    Column("item", String),
    Column("item_id", String),
    Column("item_kind", String),
    _source(),
)

# Every item a player had, one row each. `first_t` is exact for a bought item, otherwise the item
# was there by then. `quest_role` is the role a lane quest names, `rune` the rune behind the item.
items_held = Table(
    "items_held",
    metadata,
    Column("game", String),
    Column("team", String),
    Column("player", String),
    Column("item", String),
    Column("item_id", String),
    Column("item_kind", String),
    Column("first_t", Integer),
    Column("at_end", Boolean),
    Column("bought", Boolean),
    Column("quest_role", String),
    Column("rune", String),
    _source(),
)

# Recasts are one row; champions whose R is not counted have none (ingest/timeline.py).
ultimates = Table(
    "ultimates",
    metadata,
    Column("game", String),
    Column("t", Integer),
    Column("team", String),
    Column("player", String),
    _source(),
)

inhibitors = Table(
    "inhibitors",
    metadata,
    Column("game", String),
    Column("t", Integer),
    Column("lane", String),
    Column("team", String),
    Column("player", String),
    Column("back_t", Integer),
    _source(),
)
