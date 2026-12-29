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
    teamgames = "teamgames"  # a team's side of a game: the league baselines count these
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
    chances = "chances"  # games where the champion was still open
    drops = "drops"  # bans dropped
    wards = "wards"
    snapshots = "snapshots"  # a late-game position read, one per 15 s


class Feature(StrEnum):
    players = "players"
    champions = "champions"
    items = "items"
    habits = "habits"
    objectives = "objectives"
    economy = "economy"
    maps_wards = "maps_wards"
    maps_kills = "maps_kills"
    maps_deaths = "maps_deaths"
    matchup = "matchup"
    history = "history"
    replay = "replay"  # one answer per team and series, and the team's index; written once
    filters = "filters"  # stored only: the windows a team can be scouted in, per team
    accuracy = "accuracy"  # the one league-wide answer, keyed by nothing else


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


# laning 0:00-14:00, mid game 14:00-25:00, late 25:00 on (no ward is placed outside the base
# before 3:00, so no earlier bucket)
class MapPhase(StrEnum):
    laning = "laning"
    mid = "mid"
    late = "late"


# why a 422 `invalid_opponent` refused the opponent, in its `reason` param
class OpponentReason(StrEnum):
    no_games_in_window = "no_games_in_window"


# Each code names a count in `Why`.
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
    # ban reasons: the enemy player's pool, bans the enemy met, the league's ban rate
    in_player_pool = "in_player_pool"
    banned_against_us = "banned_against_us"
    league_priority = "league_priority"


# what a player trait measures; each has its own test, `trait_<key>` in CheckKey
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


# what a suggestion row says to do about its subject
class SuggestionAction(StrEnum):
    ban = "ban"


# a draft step: a ban or a pick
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


# the team that took a draft step, `team` being the one asked for
class StepWho(StrEnum):
    team = "team"
    opponent = "opponent"


# the league line behind a champion's ban impact: whether banning a pool champion lowered results
class BanImpactCode(StrEnum):
    no_clear_drop = "no_clear_drop"
    small_drop = "small_drop"


# two teams' season records in one word: no probability, no rating
class StrengthWord(StrEnum):
    close = "close"
    edge = "edge"
    none = "none"


class StrengthReason(StrEnum):
    too_few_games = "too_few_games"
    no_shared_league = "no_shared_league"


# the tests of `lol-draft evaluate`, as docs/evaluation.md names them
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
    draft_team_list = "draft_team_list"
    next_game = "next_game"
    instead = "instead"
    macro_outer_plates = "macro_outer_plates"
    lane_flag = "lane_flag"
    win_estimate = "win_estimate"
    win_draft = "win_draft"
    proven_bans = "proven_bans"
    ban_impact = "ban_impact"
    champion_shrink = "champion_shrink"
    after_win_red = "after_win_red"
    maps_wards = "maps_wards"
    protect = "protect"
    ban_flags = "ban_flags"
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


# what the `value` of a served test is
class TestStatistic(StrEnum):
    correlation = "correlation"  # correlation of one season's values with the next's
    mean_miss = "mean_miss"  # mean absolute miss of a forecast
    share = "share"  # a share of units, with the interval of the share
    share_gain = "share_gain"  # hit share minus the plain list's share
    gain = "gain"  # difference of two shares, with its interval
    brier_gain = "brier_gain"  # Brier score of the baseline minus the Brier score of the rule


class EvalKind(StrEnum):
    ban_in_list = "ban_in_list"
    ban_names_gone = "ban_names_gone"
    pick_in_list = "pick_in_list"
    pick_first = "pick_first"
    role_first = "role_first"
    next_game_in_list = "next_game_in_list"
    instead_in_list = "instead_in_list"


# where a player's champion pool comes from; scrims are not in the data
class PoolSource(StrEnum):
    pro_games = "pro_games"


class Scope(StrEnum):
    all = "all"
    sure = "sure"
    open = "open"


# what one accuracy row tests and what a flag is about: the tested calls, named once
class AccuracyKind(StrEnum):
    ban_in_list = "ban_in_list"  # the real ban was in the five shown
    ban_names_gone = "ban_names_gone"  # names shown were gone by the end of the draft
    pick_in_list = "pick_in_list"  # the real pick was in the five shown for its role
    pick_reply = (
        "pick_reply"  # the real pick was in the five the team made after the enemy's last pick
    )
    ban_shield = (
        "ban_shield"  # the real pick was in the five the team made after the previous draft action
    )
    pick_first = "pick_first"  # the real pick was the first shown
    next_game_in_list = "next_game_in_list"  # Fearless next-game shortlist
    instead_in_list = "instead_in_list"  # the replacement list of a pool champion gone
    win_gate = "win_gate"
    win_estimate = "win_estimate"
    win_draft = "win_draft"
    ban_line = "ban_line"  # a ban the team repeats
    protect = "protect"  # a pick opponents ban
    after_win_red = "after_win_red"
    gd15 = "gd15"
    cs15 = "cs15"
    vision = "vision"
    wards_cleared = "wards_cleared"
    dragon_share = "dragon_share"
    outer_plates = "outer_plates"
    control_wards = "control_wards"
    fresh_picks = "fresh_picks"
    maps_wards = "maps_wards"
    lane_flag = "lane_flag"
    ban_impact = "ban_impact"
    proven_bans = "proven_bans"
    player_pools = "player_pools"
    champion_habits = "champion_habits"
    head_to_head = "head_to_head"
    replay_next_action = "replay_next_action"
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


# what a test found, in the words a coach reads
class AccuracyResult(StrEnum):
    holds_up = "holds_up"  # the held-out test passed: the call is a flag
    record_only = "record_only"  # tested, does not predict the next games: shown as what happened
    too_few_games = "too_few_games"  # too few games to test


# what an accuracy row's `sample` counts
class SampleUnit(StrEnum):
    games = "games"
    teams = "teams"
    series = "series"
    tries = "tries"
    pairs = "pairs"


# served numbers shown as a record, with no test and no claim
class HistoryKind(StrEnum):
    side_by_game = "side_by_game"
    team_bans = "team_bans"
    opponent_bans = "opponent_bans"
    jungle_start = "jungle_start"
    kill_maps = "kill_maps"
    death_maps = "death_maps"
    match_history = "match_history"
    last_games = "last_games"
    first_takes = "first_takes"
    turrets = "turrets"


# what the team did with a champion in a listed game; the same `how` filter as the VALORANT app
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
