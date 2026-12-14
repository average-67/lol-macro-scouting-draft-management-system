from enum import StrEnum


class ErrorCode(StrEnum):
    team_not_found = "team_not_found"
    window_not_found = "window_not_found"
    no_games_in_window = "no_games_in_window"
    below_privacy_floor = "below_privacy_floor"
    champion_not_found = "champion_not_found"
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
    last = "last"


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


class Feature(StrEnum):
    players = "players"
    habits = "habits"
    objectives = "objectives"
    economy = "economy"
    maps_wards = "maps_wards"
    maps_kills = "maps_kills"
    maps_deaths = "maps_deaths"
    matchup = "matchup"
    filters = "filters"  # stored only: the windows a team can be scouted in, per team
    reference = "reference"  # the one league-wide answer, keyed by nothing else


class Side(StrEnum):
    blue = "blue"
    red = "red"


class Role(StrEnum):
    top = "top"
    jungle = "jungle"
    mid = "mid"
    bot = "bot"
    support = "support"


class DraftKind(StrEnum):
    ban = "ban"
    pick = "pick"


class Held(StrEnum):
    held = "held"
    new = "new"
    faded = "faded"


class PlayerTag(StrEnum):
    new_to_pro = "new_to_pro"
    new_this_split = "new_this_split"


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


class SideVerdict(StrEnum):
    within_chance = "within_chance"
    blue = "blue"
    red = "red"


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
    same_team = "same_team"
    last_window = "last_window"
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
    lane_edge = "lane_edge"


# what a suggestion row says to do about its subject
class SuggestionAction(StrEnum):
    ban = "ban"
    pick = "pick"


class Sureness(StrEnum):
    sure = "sure"
    open = "open"


# two teams' season records in one word: no probability, no rating
class StrengthWord(StrEnum):
    close = "close"
    clear_edge = "clear_edge"
    none = "none"


class StrengthReason(StrEnum):
    too_few_games = "too_few_games"
    no_shared_league = "no_shared_league"


# the tests a `test` field names, in /api/reference `tests`
class CheckKey(StrEnum):
    win_gate = "win_gate"
    macro_cs15 = "macro_cs15"
    macro_control_wards = "macro_control_wards"
    forecast = "forecast"
    streak_baseline = "streak_baseline"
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


# what the `value` of a served test is
class TestStatistic(StrEnum):
    correlation = "correlation"  # rank correlation of one season's values with the next's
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
    win_gate = "win_gate"


class Scope(StrEnum):
    all = "all"
    sure = "sure"
    open = "open"


# league facts measured once on 2025-26, context beside a team's numbers
class FactCode(StrEnum):
    lane_gold = "lane_gold"
    closing = "closing"
    fearless_drain = "fearless_drain"
    dragon_3 = "dragon_3"
    deaths_before = "deaths_before"
    herald = "herald"
    ward_objective = "ward_objective"
    baron = "baron"
    signature_bans = "signature_bans"


# The client words these fixed notes.
class NoteCode(StrEnum):
    context = "context"
    vision = "vision"
    strength = "strength"
    wards_cleared = "wards_cleared"
    lists_chosen = "lists_chosen"
