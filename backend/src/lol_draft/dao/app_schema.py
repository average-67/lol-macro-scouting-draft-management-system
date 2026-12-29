import json
from compression import zstd
from typing import Any

from sqlalchemy import (
    ARRAY,
    JSON,
    BigInteger,
    Column,
    Double,
    Integer,
    LargeBinary,
    MetaData,
    String,
    Table,
    TypeDecorator,
)

# Results and statistics, no GRID files or IDs (core/floor.py). Absent key parts are "", not null.
# A slice is "game:<n>" (game of the series), "side:blue" / "side:red" or "phase:<phase>" (maps).
metadata = MetaData()


def _key(name: str) -> Column:
    return Column(name, String, primary_key=True, default="")


def pack(text: str) -> bytes:
    return zstd.compress(text.encode())


def unpack(frame: bytes) -> str:
    return zstd.decompress(frame).decode()


# An answer is JSON stored as one zstd frame per row. DuckDB's own zstd compresses a vector of
# rows together, so reading one answer decompressed thousands of them.
class Packed(TypeDecorator[Any]):
    impl = LargeBinary
    cache_ok = True

    def process_bind_param(self, value: Any, dialect: Any) -> bytes | None:  # noqa: ANN401
        del dialect  # the hook signature is fixed by SQLAlchemy
        if isinstance(value, bytes):  # already one frame: the export workers pack theirs
            return value
        return None if value is None else pack(json.dumps(value))

    def process_result_value(self, value: Any, dialect: Any) -> Any:  # noqa: ANN401
        del dialect  # the hook signature is fixed by SQLAlchemy
        return None if value is None else json.loads(unpack(value))


ANSWER_KEY = ("feature", "team", "window", "opponent", "slice")
answers = Table(
    "answers", metadata, *map(_key, ANSWER_KEY), Column("payload", Packed, nullable=False)
)

# Kinds: pick (key role), banned, ban (key phase), patch (key patch, champion "").
draft_meta = Table(
    "draft_meta",
    metadata,
    Column("kind", String),
    Column("key", String),
    Column("champion", String),
    Column("k", BigInteger),
    Column("games", BigInteger),
)
player_pool = Table(
    "player_pool",
    metadata,
    Column("handle", String),
    Column("champion", String),
    *(
        Column(f"b{i}", BigInteger) for i in range(4)
    ),  # one per recency bucket (core/draft.py RECENCY)
    Column("games", BigInteger),
)
team_draft = Table(
    "team_draft",
    metadata,
    Column("team", String),
    Column("kind", String),
    Column("phase", BigInteger),
    Column("role", String),
    Column("champion", String),
    Column("k", BigInteger),
    Column("games", BigInteger),
)
team_versus = Table(
    "team_versus",
    metadata,
    Column("team", String),
    Column("opponent", String),
    Column("phase", BigInteger),
    Column("champion", String),
    Column("k", BigInteger),
    Column("games", BigInteger),
)
# the draft lists' fading counts (core/tally.py)
draft_tally = Table(
    "draft_tally",
    metadata,
    Column("kind", String),
    Column("key", String),
    Column("slot", BigInteger),
    Column("champion", String),
    Column("slow", Double),
    Column("shut", Double),
    Column("fast", Double),
    Column("fast_shut", Double),
    Column("games", BigInteger),
)
team_goals = Table(
    "team_goals",
    metadata,
    Column("team", String),
    Column("goal", String),
    Column("x", BigInteger),
    Column("n", BigInteger),
)
role_slots = Table(
    "role_slots",
    metadata,
    Column("team", String),
    Column("seq", BigInteger),
    Column("role", String),
    Column("k", BigInteger),
)
role_answers = Table(
    "role_answers",
    metadata,
    Column("role", String),
    Column("enemy", String),
    Column("champion", String),
    Column("k", BigInteger),
)
pick_reply = Table(
    "pick_reply",
    metadata,
    Column("event", String),
    Column("team", String),
    Column("rule", String),
    Column("trigger", String),
    Column("champion", String),
    Column("k", BigInteger),
    Column("games", BigInteger),
)
pairs = Table(
    "pairs",
    metadata,
    Column("mate", String),
    Column("role", String),
    Column("champion", String),
    Column("k", BigInteger),
)
lane_strength = Table(
    "lane_strength",
    metadata,
    Column("role", String),
    Column("champion", String),
    Column("games", BigInteger),
    Column("strength", Double),
)
lane_pairs = Table(
    "lane_pairs",
    metadata,
    Column("role", String),
    Column("champion", String),
    Column("opponent", String),
    Column("n", BigInteger),
    Column("behind", BigInteger),
    Column("total", Double),
)
# the rating of each team with 10+ games after the latest game, and the one fitted scale and side
team_rating = Table(
    "team_rating",
    metadata,
    Column("team", String),
    Column("rating", Double),
    Column("games", BigInteger),
    Column("wins", BigInteger),
)
# `weight`, `games` and `gain`: the win_draft test's fitted weight, its games and its Brier gain
rating_fit = Table(
    "rating_fit",
    metadata,
    Column("scale", Double),
    Column("side", Double),
    Column("weight", Double),
    Column("games", BigInteger),
    Column("gain", Double),
)
# wins and games of each champion's picks in every game up to the export (the draft's strength)
champion_record = Table(
    "champion_record",
    metadata,
    Column("champion", String),
    Column("games", BigInteger),
    Column("wins", BigInteger),
)
# per team: the player of its latest game in each role
lineups = Table(
    "lineups",
    metadata,
    Column("team", String),
    Column("role", String),
    Column("player", String),
)
# per team, kind seen_split (picked or banned in its latest league split), played (by its current
# players, ever) or comfort (decayed pool of `player`, any team; player "" otherwise)
team_champions = Table(
    "team_champions",
    metadata,
    Column("team", String),
    Column("kind", String),
    Column("player", String),
    Column("champion", String),
)
# a champion's league-wide roles: `usual` its most common, `main` its most played with ties by role
# name
champion_roles = Table(
    "champion_roles",
    metadata,
    Column("champion", String),
    Column("usual", String),
    Column("main", String),
)
COUNTERS = (
    draft_meta,
    player_pool,
    team_draft,
    team_versus,
    draft_tally,
    team_goals,
    role_slots,
    role_answers,
    pick_reply,
    pairs,
    lane_strength,
    lane_pairs,
    team_rating,
    rating_fit,
    champion_record,
    lineups,
    team_champions,
    champion_roles,
)

catalog_teams = Table(
    "catalog_teams",
    metadata,
    Column("slug", String, primary_key=True),
    Column("name", String),
    Column("season", Integer),
    Column("events", ARRAY(String)),
    Column("played", BigInteger),
    Column("competition", String),
    Column("all_games", BigInteger),
    Column("series", BigInteger),
    Column("series_won", BigInteger),
)
catalog_windows = Table(
    "catalog_windows",
    metadata,
    Column("team", String, primary_key=True),
    Column("window", String, primary_key=True),
    Column("games", BigInteger),
)
# another key for the games of a served window (`also` in the filters): the routes answer with the
# window's answer
window_aliases = Table(
    "window_aliases",
    metadata,
    Column("team", String, primary_key=True),
    Column("alias", String, primary_key=True),
    Column("window", String),
)
catalog_champions = Table(
    "catalog_champions",
    metadata,
    Column("name", String, primary_key=True),
    Column("icon", String),
)
# league-wide picks and bans per league and patch; `games` is the games of that league and patch
champion_presence = Table(
    "champion_presence",
    metadata,
    Column("league", String),
    Column("patch", String),
    Column("champion", String),
    Column("picked", BigInteger),
    Column("banned", BigInteger),
    Column("games", BigInteger),
)
# the export's facts: version, data_cut, teams, games, seasons, windows, rules, rows, answers
manifest = Table(
    "manifest",
    metadata,
    Column("key", String, primary_key=True),
    Column("value", JSON, nullable=False),
)
