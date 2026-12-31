from typing import TYPE_CHECKING, Any, NamedTuple

if TYPE_CHECKING:
    from datetime import datetime

type Rows = dict[type[Any], list[Any]]


class TeamRow(NamedTuple):
    id: int
    slug: str
    name: str
    short_name: str
    country_code: str | None
    region: str | None
    main_colour: str | None
    is_tracked: bool


class PlayerRow(NamedTuple):
    id: int
    slug: str
    name: str
    country_code: str | None
    region: str | None


class LeagueRow(NamedTuple):
    id: int
    slug: str
    name: str
    region: str | None
    is_international: bool


class TournamentRow(NamedTuple):
    id: int
    league_id: int
    slug: str
    name: str
    year: int
    tier: str | None
    tier_type: str


class PatchRow(NamedTuple):
    id: int
    major: int
    minor: int
    name: str
    game_version: str


class ChampionRow(NamedTuple):
    id: int
    slug: str
    name: str
    picture: str
    classes: list[str]


class ItemRow(NamedTuple):
    id: int
    name: str
    kind: str


class MatchRow(NamedTuple):
    id: int
    tournament_id: int
    stage: str | None
    group_name: str | None
    best_of: int | None
    started_at: datetime
    team_1_id: int
    team_2_id: int
    status: str
    team_1_score: int | None
    team_2_score: int | None
    excluded_reason: str | None


class GameRow(NamedTuple):
    id: int
    match_id: int
    game_number: int
    patch_id: int | None
    started_at: datetime
    duration_seconds: int | None
    source: str


class TeamGameRow(NamedTuple):
    game_id: int
    team_id: int
    opponent_id: int
    side: str
    is_winner: bool
    kills: int | None
    towers: int | None
    inhibitors: int | None
    dragons: int | None
    grubs: int | None
    heralds: int | None
    barons: int | None
    atakhans: int | None
    baron_buff_gold: int | None


class PlayerGameRow(NamedTuple):
    game_id: int
    player_id: int
    team_id: int
    role: str | None
    champion_id: int
    kills: int | None
    deaths: int | None
    assists: int | None
    damage_dealt: int | None
    damage_taken: int | None
    double_kills: int | None
    triple_kills: int | None
    quadra_kills: int | None
    penta_kills: int | None
    gold_earned: int | None
    lane_cs: int | None
    jungle_cs: int | None
    vision_score: float | None
    wards_destroyed: int | None
    enemy_half_share: float | None
    item_runes: list[str] | None


class DraftStepRow(NamedTuple):
    game_id: int
    step_number: int
    action: str
    team_id: int
    champion_id: int | None


class AssistPairRow(NamedTuple):
    game_id: int
    killer_id: int
    assister_id: int
    kills: int


class PlayerMinuteRow(NamedTuple):
    game_id: int
    player_id: int
    minute: int
    gold: int | None
    xp: int | None
    cs: float | None


class KillRow(NamedTuple):
    game_id: int
    event_number: int
    happened_at: float
    killer_id: int | None
    victim_id: int
    killer_team_id: int | None
    victim_team_id: int
    assister_ids: list[int]
    killer_x: float | None
    killer_y: float | None
    victim_x: float | None
    victim_y: float | None
    respawn_seconds: int | None


class ObjectiveRow(NamedTuple):
    game_id: int
    event_number: int
    happened_at: float
    team_id: int
    player_id: int | None
    kind: str
    dragon_type: str | None
    lane: str | None
    tower_tier: int | None
    respawned_at: float | None


class ItemTradeRow(NamedTuple):
    game_id: int
    event_number: int
    happened_at: float
    player_id: int
    team_id: int
    action: str
    item_id: int
    is_kept: bool | None


class LevelUpRow(NamedTuple):
    game_id: int
    event_number: int
    happened_at: float
    player_id: int
    team_id: int
    level: int


class UltimateRow(NamedTuple):
    game_id: int
    event_number: int
    happened_at: float
    player_id: int
    team_id: int


class ControlWardRow(NamedTuple):
    game_id: int
    event_number: int
    happened_at: float
    player_id: int
    team_id: int
    action: str
    x: float | None
    y: float | None


class BuffRow(NamedTuple):
    game_id: int
    event_number: int
    happened_at: float
    player_id: int
    team_id: int
    kind: str
    ended_at: float | None


class MovementRow(NamedTuple):
    game_id: int
    player_id: int
    minute: int
    team_id: int
    xs: list[float | None]
    ys: list[float | None]


class TeamStatsRow(NamedTuple):
    game_id: int
    team_id: int
    stats: str


class PlayerStatsRow(NamedTuple):
    game_id: int
    player_id: int
    stats: str


LISTS: dict[type[Any], str] = {
    TeamRow: "teams",
    PlayerRow: "players",
    LeagueRow: "leagues",
    TournamentRow: "tournaments",
    PatchRow: "patches",
    ChampionRow: "champions",
    ItemRow: "items",
}
MATCHES: dict[type[Any], str] = {
    MatchRow: "matches",
    GameRow: "games",
    TeamGameRow: "team_games",
    PlayerGameRow: "player_games",
    DraftStepRow: "draft_steps",
    AssistPairRow: "assist_pairs",
    PlayerMinuteRow: "player_minutes",
    KillRow: "events.kills",
    ObjectiveRow: "events.objectives",
    ItemTradeRow: "events.items",
    LevelUpRow: "events.level_ups",
    UltimateRow: "events.ultimates",
    ControlWardRow: "events.control_wards",
    BuffRow: "events.buffs",
    MovementRow: "events.movement",
    TeamStatsRow: "raw.team_games",
    PlayerStatsRow: "raw.player_games",
}
