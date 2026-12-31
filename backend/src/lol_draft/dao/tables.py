from sqlalchemy import ARRAY, Boolean, Column, DateTime, Double, Integer, MetaData, String, Table
from sqlalchemy.dialects.postgresql import JSONB

SCHEMA = "api"
metadata = MetaData(schema=SCHEMA)

games = Table(
    "games",
    metadata,
    Column("game", Integer),
    Column("series", Integer),
    Column("game_number", Integer),
    Column("event", String),
    Column("event_key", String),
    Column("league", String),
    Column("season", Integer),
    Column("patch", String),
    Column("started_at", DateTime(timezone=True)),
    Column("blue", String),
    Column("red", String),
    Column("winner", String),
    Column("first_pick_team", String),
    Column("minutes", Double),
    Column("stage", String),
    Column("best_of", Integer),
    Column("detail", Boolean),
)

draft = Table(
    "draft",
    metadata,
    Column("game", Integer),
    Column("seq", Integer),
    Column("kind", String),
    Column("team", String),
    Column("champion", String),
    Column("phase", Integer),
    Column("role", String),
    Column("started_at", DateTime(timezone=True)),
    Column("detail", Boolean),
)

player_games = Table(
    "player_games",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("player", String),
    Column("name", String),
    Column("champion", String),
    Column("role", String),
    Column("gold_10", Double),
    Column("gold_15", Double),
    Column("gold_20", Double),
    Column("cs_15", Double),
    Column("cs_at_10", Double),
    Column("cs_at_15", Double),
    Column("cs_at_20", Double),
    Column("xp_at_10", Double),
    Column("xp_at_15", Double),
    Column("xp_at_20", Double),
    Column("vision_score", Double),
    Column("wards_cleared", Integer),
    Column("damage_share", Double),
    Column("started_at", DateTime(timezone=True)),
    Column("win", Boolean),
    Column("detail", Boolean),
    Column("kills", Integer),
    Column("deaths", Integer),
    Column("assists", Integer),
    Column("team_kills", Integer),
    Column("cs", Integer),
    Column("gold", Integer),
    Column("damage", Integer),
    Column("damage_taken", Integer),
    Column("enemy_half", Double),
)

team_games = Table(
    "team_games",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("side", String),
    Column("win", Boolean),
    Column("started_at", DateTime(timezone=True)),
    Column("minutes", Double),
    Column("detail", Boolean),
    Column("dragons", Integer),
    Column("dragons_total", Integer),
    Column("tower_count", Integer),
    Column("towers_total", Integer),
    Column("first_tower", Boolean),
    Column("first_herald", Boolean),
    Column("first_dragon", Boolean),
    Column("first_grubs", Boolean),
    Column("first_blood", Boolean),
    Column("control_wards", Integer),
    Column("wards_bought", Integer),
    Column("objectives", ARRAY(String)),
    Column("towers", ARRAY(String)),
    Column("plates", ARRAY(String)),
    Column("gold_15", Double),
    Column("wards_cleared", Integer),
    Column("vision_score", Double),
    Column("jungle_top_start", Boolean),
    Column("first_blood_at", Integer),
)

record_checks = Table(
    "record_checks",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("equal", Boolean),
)

teams = Table(
    "teams",
    metadata,
    Column("team", String),
    Column("name", String),
    Column("tracked", Boolean),
    Column("tag", String),
    Column("country", String),
    Column("region", String),
    Column("colour", String),
)

players = Table(
    "players",
    metadata,
    Column("player", String),
    Column("country", String),
    Column("region", String),
)

gold_leads = Table(
    "gold_leads",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("minute", Integer),
    Column("gold_lead", Double),
)

takes = Table(
    "takes",
    metadata,
    Column("game", Integer),
    Column("t", Integer),
    Column("kind", String),
    Column("team", String),
    Column("player", String),
    Column("lane", String),
    Column("dragon", String),
)

ward_places = Table(
    "ward_places",
    metadata,
    Column("game", Integer),
    Column("t", Integer),
    Column("team", String),
    Column("x", Double),
    Column("y", Double),
    Column("map_x", Double),
    Column("map_y", Double),
)

spots = Table(
    "spots",
    metadata,
    Column("kind", String),
    Column("game", Integer),
    Column("team", String),
    Column("side", String),
    Column("t", Integer),
    Column("x", Double),
    Column("y", Double),
    Column("view_x", Double),
    Column("view_y", Double),
)

purchases = Table(
    "purchases",
    metadata,
    Column("game", Integer),
    Column("player", String),
    Column("t", Integer),
    Column("item", String),
    Column("item_id", String),
    Column("item_kind", String),
)

runes = Table(
    "runes",
    metadata,
    Column("game", Integer),
    Column("player", String),
    Column("rune", String),
)

ultimates = Table(
    "ultimates",
    metadata,
    Column("game", Integer),
    Column("player", String),
    Column("t", Integer),
)

level_ups = Table(
    "level_ups",
    metadata,
    Column("game", Integer),
    Column("player", String),
    Column("level", Integer),
    Column("t", Integer),
)

tactics = Table(
    "tactics",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("invaded", Boolean),
    Column("lane_swap", Boolean),
    Column("late_moments", Integer),
    Column("late_together", Integer),
)

barons = Table(
    "barons",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("barons", Integer),
    Column("buildings", Integer),
    Column("gold", Integer),
)

assist_pairs = Table(
    "assist_pairs",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("killer", String),
    Column("assister", String),
    Column("kills", Integer),
)

kills = Table(
    "kills",
    metadata,
    Column("game", Integer),
    Column("t", Integer),
    Column("team", String),
    Column("killer", String),
    Column("victim", String),
    Column("assisters", ARRAY(String)),
    Column("x", Double),
    Column("y", Double),
    Column("lane", String),
    Column("killer_x", Double),
    Column("killer_y", Double),
    Column("back_s", Integer),
)

movement = Table(
    "movement",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("player", String),
    Column("t", Integer),
    Column("x", Double),
    Column("y", Double),
)

planned = Table(
    "planned",
    metadata,
    Column("started_at", DateTime(timezone=True)),
    Column("league", String),
    Column("team_1", String),
    Column("team_1_name", String),
    Column("team_2", String),
    Column("team_2_name", String),
    Column("best_of", Integer),
)

versions = Table(
    "versions",
    metadata,
    Column("load", Integer),
    Column("evaluation", Integer),
)

evaluations = Table(
    "evaluations",
    metadata,
    Column("id", Integer),
    Column("result", JSONB),
    schema="data_loading",
)
