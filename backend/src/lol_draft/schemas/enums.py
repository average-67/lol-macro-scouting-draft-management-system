from enum import StrEnum


class ErrorCode(StrEnum):
    team_not_found = "team_not_found"
    window_not_found = "window_not_found"
    no_games_in_window = "no_games_in_window"
    no_round_detail = "no_round_detail"
    champion_not_found = "champion_not_found"
    league_not_found = "league_not_found"
    invalid_opponent = "invalid_opponent"
    invalid_request = "invalid_request"
    invalid_draft_action = "invalid_draft_action"
    picked_earlier = "picked_earlier"
    banned_this_game = "banned_this_game"
    wrong_turn = "wrong_turn"
    wrong_teams = "wrong_teams"
    same_team = "same_team"
    too_many_actions = "too_many_actions"
    invalid_winner = "invalid_winner"
    series_over = "series_over"
    game_incomplete = "game_incomplete"
    not_found = "not_found"
    method_not_allowed = "method_not_allowed"
    rate_limited = "rate_limited"
    unauthorized = "unauthorized"


class WindowKind(StrEnum):
    all = "all"
    season = "season"
    event = "event"
    meta = "meta"
    range = "range"
    season_range = "season_range"
    event_range = "event_range"


class HealthStatus(StrEnum):
    ok = "ok"
    no_data = "no_data"


class Unit(StrEnum):
    games = "games"
    teamgames = "teamgames"
    playergames = "playergames"
    bans = "bans"
    meetings = "meetings"
    series = "series"
    teams = "teams"
    players = "players"
    times = "times"
    steps = "steps"
    names = "names"
    objectives = "objectives"
    dragons = "dragons"
    barons = "barons"
    heralds = "heralds"
    takes = "takes"
    souls = "souls"
    picks = "picks"
    chances = "chances"
    drops = "drops"
    wards = "wards"
    snapshots = "snapshots"


class Side(StrEnum):
    blue = "blue"
    red = "red"


class GameResult(StrEnum):
    won = "won"
    lost = "lost"


class Role(StrEnum):
    top = "top"
    jungle = "jungle"
    mid = "mid"
    bot = "bot"
    support = "support"


class Trend(StrEnum):
    ahead = "ahead"
    behind = "behind"
    even = "even"


class FirstThing(StrEnum):
    tower = "tower"
    herald = "herald"
    dragon = "dragon"
    blood = "blood"
    grubs = "grubs"


class MapKind(StrEnum):
    wards = "wards"
    kills = "kills"
    deaths = "deaths"
    jungler = "jungler"


class Lane(StrEnum):
    top = "top"
    mid = "mid"
    bot = "bot"


class WonWhen(StrEnum):
    ahead_15 = "ahead_15"
    behind_15 = "behind_15"
    under_25 = "under_25"
    from_25_to_35 = "from_25_to_35"
    over_35 = "over_35"


class NumberKey(StrEnum):
    kills = "kills"
    deaths = "deaths"
    assists = "assists"
    gold_per_min = "gold_per_min"
    kill_share = "kill_share"
    damage_taken_per_min = "damage_taken_per_min"
    enemy_half = "enemy_half"


class TakeKind(StrEnum):
    dragon = "dragon"
    grubs = "grubs"
    herald = "herald"
    baron = "baron"
    atakhan = "atakhan"
    tower = "tower"
    inhibitor = "inhibitor"


class MinorKind(StrEnum):
    plate = "plate"
    scuttle = "scuttle"


class DragonKind(StrEnum):
    infernal = "infernal"
    mountain = "mountain"
    ocean = "ocean"
    cloud = "cloud"
    hextech = "hextech"
    chemtech = "chemtech"
    elder = "elder"


class MapPhase(StrEnum):
    laning = "laning"
    mid = "mid"
    late = "late"


class OpponentReason(StrEnum):
    no_games_in_window = "no_games_in_window"


class WhyCode(StrEnum):
    player_plays = "player_plays"
    enemy_answers = "enemy_answers"
    pair_with = "pair_with"
    team_picks_phase = "team_picks_phase"
    league_picks_role = "league_picks_role"
    league_bans_phase = "league_bans_phase"
    team_bans_phase = "team_bans_phase"
    team_banned_series = "team_banned_series"
    banned_against_opponent = "banned_against_opponent"
    team_banned_versus = "team_banned_versus"
    in_player_pool = "in_player_pool"
    banned_against_us = "banned_against_us"
    league_priority = "league_priority"


class TraitKey(StrEnum):
    vision_per_min = "vision_per_min"
    wards_cleared_per_min = "wards_cleared_per_min"
    damage_share = "damage_share"
    cs_per_min_15 = "cs_per_min_15"
    cs_diff_10 = "cs_diff_10"
    cs_diff_15 = "cs_diff_15"
    cs_diff_20 = "cs_diff_20"
    xp_diff_10 = "xp_diff_10"
    xp_diff_15 = "xp_diff_15"
    xp_diff_20 = "xp_diff_20"
    gold_diff_10 = "gold_diff_10"
    gold_diff_15 = "gold_diff_15"
    gold_diff_20 = "gold_diff_20"


class SuggestionAction(StrEnum):
    ban = "ban"


class MissReason(StrEnum):
    """Why a champion was not among the five names of a step's list."""

    close = "close"
    new_to_player = "new_to_player"
    rare_ban = "rare_ban"
    unseen = "unseen"
    other = "other"


class StepKind(StrEnum):
    ban = "ban"
    pick = "pick"


class StepWho(StrEnum):
    team = "team"
    opponent = "opponent"


class BanImpactCode(StrEnum):
    no_clear_drop = "no_clear_drop"
    small_drop = "small_drop"


class StrengthWord(StrEnum):
    close = "close"
    edge = "edge"
    none = "none"


class StrengthReason(StrEnum):
    too_few_games = "too_few_games"
    no_shared_league = "no_shared_league"


class CheckKey(StrEnum):
    win_gate = "win_gate"
    macro_cs15 = "macro_cs15"
    macro_gd15 = "macro_gd15"
    macro_dragon_share = "macro_dragon_share"
    fresh_picks = "fresh_picks"
    macro_vision = "macro_vision"
    macro_wards_cleared = "macro_wards_cleared"
    macro_control_wards = "macro_control_wards"
    draft_lists = "draft_lists"
    ban_in_list = "ban_in_list"
    ban_names_gone = "ban_names_gone"
    pick_in_list = "pick_in_list"
    pick_first = "pick_first"
    next_game_in_list = "next_game_in_list"
    instead_in_list = "instead_in_list"
    team_bans = "team_bans"
    draft_team_list = "draft_team_list"
    macro_outer_plates = "macro_outer_plates"
    lane_flag = "lane_flag"
    win_estimate = "win_estimate"
    win_draft = "win_draft"
    proven_bans = "proven_bans"
    ban_impact = "ban_impact"
    champion_shrink = "champion_shrink"
    after_loss_first_pick = "after_loss_first_pick"
    maps_wards = "maps_wards"
    maps_kills = "maps_kills"
    maps_deaths = "maps_deaths"
    turret_share = "turret_share"
    first_takes = "first_takes"
    jungle_start = "jungle_start"
    turrets = "turrets"
    side_by_game = "side_by_game"
    last_games = "last_games"
    match_history = "match_history"
    protect = "protect"
    ban_flags = "ban_flags"
    pick_reply = "pick_reply"
    ban_shield = "ban_shield"
    player_pools = "player_pools"
    head_to_head = "head_to_head"
    first_item_clock = "first_item_clock"
    first_item_by_12 = "first_item_by_12"
    level_6 = "level_6"
    level_11 = "level_11"
    level_16 = "level_16"
    ultimates_per_game = "ultimates_per_game"
    trait_vision_per_min = "trait_vision_per_min"
    trait_wards_cleared_per_min = "trait_wards_cleared_per_min"
    trait_damage_share = "trait_damage_share"
    trait_cs_per_min_15 = "trait_cs_per_min_15"
    trait_cs_diff_10 = "trait_cs_diff_10"
    trait_cs_diff_15 = "trait_cs_diff_15"
    trait_cs_diff_20 = "trait_cs_diff_20"
    trait_xp_diff_10 = "trait_xp_diff_10"
    trait_xp_diff_15 = "trait_xp_diff_15"
    trait_xp_diff_20 = "trait_xp_diff_20"
    trait_gold_diff_10 = "trait_gold_diff_10"
    trait_gold_diff_15 = "trait_gold_diff_15"
    trait_gold_diff_20 = "trait_gold_diff_20"


class TestStatistic(StrEnum):
    correlation = "correlation"
    mean_miss = "mean_miss"
    share = "share"
    share_gain = "share_gain"
    gain = "gain"
    brier_gain = "brier_gain"


class EvalKind(StrEnum):
    ban_in_list = "ban_in_list"
    ban_names_gone = "ban_names_gone"
    pick_in_list = "pick_in_list"
    pick_first = "pick_first"
    role_first = "role_first"
    next_game_in_list = "next_game_in_list"
    instead_in_list = "instead_in_list"


class PoolSource(StrEnum):
    pro_games = "pro_games"


class Scope(StrEnum):
    all = "all"


class AccuracyKind(StrEnum):
    ban_in_list = "ban_in_list"
    ban_names_gone = "ban_names_gone"
    pick_in_list = "pick_in_list"
    pick_reply = "pick_reply"
    ban_shield = "ban_shield"
    pick_first = "pick_first"
    next_game_in_list = "next_game_in_list"
    instead_in_list = "instead_in_list"
    win_gate = "win_gate"
    win_estimate = "win_estimate"
    win_draft = "win_draft"
    ban_line = "ban_line"
    protect = "protect"
    after_loss_first_pick = "after_loss_first_pick"
    gd15 = "gd15"
    cs15 = "cs15"
    vision = "vision"
    wards_cleared = "wards_cleared"
    dragon_share = "dragon_share"
    outer_plates = "outer_plates"
    control_wards = "control_wards"
    fresh_picks = "fresh_picks"
    maps_wards = "maps_wards"
    maps_kills = "maps_kills"
    maps_deaths = "maps_deaths"
    turret_share = "turret_share"
    first_takes = "first_takes"
    jungle_start = "jungle_start"
    turrets = "turrets"
    side_by_game = "side_by_game"
    last_games = "last_games"
    team_bans = "team_bans"
    match_history = "match_history"
    lane_flag = "lane_flag"
    ban_impact = "ban_impact"
    proven_bans = "proven_bans"
    player_pools = "player_pools"
    head_to_head = "head_to_head"
    first_item_clock = "first_item_clock"
    first_item_by_12 = "first_item_by_12"
    level_6 = "level_6"
    level_11 = "level_11"
    level_16 = "level_16"
    ultimates_per_game = "ultimates_per_game"
    trait_vision_per_min = "trait_vision_per_min"
    trait_wards_cleared_per_min = "trait_wards_cleared_per_min"
    trait_damage_share = "trait_damage_share"
    trait_cs_per_min_15 = "trait_cs_per_min_15"
    trait_cs_diff_10 = "trait_cs_diff_10"
    trait_cs_diff_15 = "trait_cs_diff_15"
    trait_cs_diff_20 = "trait_cs_diff_20"
    trait_xp_diff_10 = "trait_xp_diff_10"
    trait_xp_diff_15 = "trait_xp_diff_15"
    trait_xp_diff_20 = "trait_xp_diff_20"
    trait_gold_diff_10 = "trait_gold_diff_10"
    trait_gold_diff_15 = "trait_gold_diff_15"
    trait_gold_diff_20 = "trait_gold_diff_20"


class AccuracyResult(StrEnum):
    holds_up = "holds_up"
    record_only = "record_only"
    too_few_games = "too_few_games"


class SampleUnit(StrEnum):
    games = "games"
    teams = "teams"
    tries = "tries"
    pairs = "pairs"


class AccuracyUse(StrEnum):
    call = "call"
    history = "history"
    check = "check"


class HistoryHow(StrEnum):
    picked = "picked"
    banned = "banned"
    first_picked = "first_picked"
    banned_against = "banned_against"
    first_clear = "first_clear"


class RepeatKind(StrEnum):
    pick = "pick"
    ban = "ban"
    first_pick = "first_pick"


class MarkerKind(StrEnum):
    patch = "patch"
    roster = "roster"
