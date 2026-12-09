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


class HealthStatus(StrEnum):
    ok = "ok"
    no_data = "no_data"


class Unit(StrEnum):
    games = "games"
    team_games = "team-games"
    player_games = "player-games"
    bans = "bans"
    meetings = "meetings"
    times = "times"
    steps = "steps"
    names = "names"
    objectives = "objectives"
    dragons = "dragons"
    barons = "barons"
    first_heralds = "first heralds"
    dragon_3_takes = "dragon 3 takes"
    game_1_picks = "game-1 picks"
    games_when_open = "games when open"
    picks_new_on_stage = "picks new on stage"
    dropped_bans = "dropped bans"
    games_won_by_better_record = "games won by the better record"
    game_5_picks = "game-5 picks"
    soul_takes = "soul takes"


# one stored answer kind per team endpoint (app.duckdb `answers.feature`)
class Feature(StrEnum):
    players = "players"
    draft_habits = "draft_habits"
    fearless = "fearless"
    objectives = "objectives"
    economy = "economy"
    maps_wards = "maps_wards"
    maps_kills = "maps_kills"
    maps_deaths = "maps_deaths"
    jungle = "jungle"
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


class JungleVerdict(StrEnum):
    like_league = "like_league"
    more_top = "more_top"
    more_bottom = "more_bottom"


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


# why a champion is on a draft list: each code names the count in `Why`
class WhyCode(StrEnum):
    player_plays = "player_plays"
    enemy_answers = "enemy_answers"
    pair_with = "pair_with"
    team_picks_phase = "team_picks_phase"
    league_picks_role = "league_picks_role"
    league_bans_phase = "league_bans_phase"
    team_bans_phase = "team_bans_phase"
    team_banned_series = "team_banned_series"
    lane_edge = "lane_edge"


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


class GateVerdict(StrEnum):
    edge = "edge"
    nothing = "nothing"
    untested = "untested"


# what one walk-forward test of the draft lists counts as right
class EvalKind(StrEnum):
    ban_in_list = "ban_in_list"
    ban_names_gone = "ban_names_gone"
    pick_in_list = "pick_in_list"
    pick_first = "pick_first"
    role_first = "role_first"


# which lists a test row scores: every list, or only the sure or open ones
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


# the fixed notes the client words, each with its numbers
class NoteCode(StrEnum):
    context = "context"
    cs = "cs"
    vision = "vision"
    control_wards = "control_wards"
    strength = "strength"
    wards_cleared = "wards_cleared"
    forecast = "forecast"
    streak_baseline = "streak_baseline"
    lists_chosen = "lists_chosen"
