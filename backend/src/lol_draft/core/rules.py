from lol_draft.core.numbers.evidence import Evidence
from lol_draft.schemas.enums import AccuracyKind, CheckKey, TraitKey

SERVED = {
    CheckKey.ban_in_list: Evidence.repeats,
    CheckKey.ban_names_gone: Evidence.repeats,
    CheckKey.pick_in_list: Evidence.repeats,
    CheckKey.pick_first: Evidence.repeats,
    CheckKey.next_game_in_list: Evidence.repeats,
    CheckKey.instead_in_list: Evidence.repeats,
    CheckKey.team_bans: Evidence.history,
    CheckKey.macro_cs15: Evidence.repeats,
    CheckKey.macro_gd15: Evidence.repeats,
    CheckKey.macro_dragon_share: Evidence.repeats,
    CheckKey.fresh_picks: Evidence.repeats,
    CheckKey.macro_vision: Evidence.repeats,
    CheckKey.macro_wards_cleared: Evidence.repeats,
    CheckKey.macro_outer_plates: Evidence.history,
    CheckKey.champion_shrink: Evidence.estimated,
    CheckKey.macro_control_wards: Evidence.repeats,
    CheckKey.lane_flag: Evidence.repeats,
    CheckKey.win_estimate: Evidence.history,
    CheckKey.win_draft: Evidence.history,
    CheckKey.proven_bans: Evidence.history,
    CheckKey.ban_impact: Evidence.repeats,
    CheckKey.win_gate: Evidence.repeats,
    CheckKey.after_loss_first_pick: Evidence.repeats,
    CheckKey.maps_wards: Evidence.repeats,
    CheckKey.maps_kills: Evidence.repeats,
    CheckKey.maps_deaths: Evidence.repeats,
    CheckKey.turret_share: Evidence.repeats,
    CheckKey.first_takes: Evidence.repeats,
    CheckKey.jungle_start: Evidence.history,
    CheckKey.turrets: Evidence.history,
    CheckKey.side_by_game: Evidence.history,
    CheckKey.last_games: Evidence.history,
    CheckKey.match_history: Evidence.history,
    CheckKey.protect: Evidence.repeats,
    CheckKey.ban_flags: Evidence.repeats,
    CheckKey.pick_reply: Evidence.repeats,
    CheckKey.ban_shield: Evidence.repeats,
    CheckKey.player_pools: Evidence.repeats,
    CheckKey.head_to_head: Evidence.history,
    CheckKey.first_item_clock: Evidence.history,
    CheckKey.first_item_by_12: Evidence.history,
    CheckKey.level_6: Evidence.history,
    CheckKey.level_11: Evidence.history,
    CheckKey.level_16: Evidence.repeats,
    CheckKey.ultimates_per_game: Evidence.repeats,
    **{CheckKey(f"trait_{k}"): Evidence.repeats for k in TraitKey},
}

ACCURACY_OF = {
    CheckKey.ban_flags: AccuracyKind.ban_line,
    CheckKey.macro_gd15: AccuracyKind.gd15,
    CheckKey.macro_cs15: AccuracyKind.cs15,
    CheckKey.macro_vision: AccuracyKind.vision,
    CheckKey.macro_wards_cleared: AccuracyKind.wards_cleared,
    CheckKey.macro_dragon_share: AccuracyKind.dragon_share,
    CheckKey.macro_outer_plates: AccuracyKind.outer_plates,
    CheckKey.macro_control_wards: AccuracyKind.control_wards,
    **{k: AccuracyKind(k.value) for k in CheckKey if k.value in AccuracyKind.__members__},
}

RECORDS = {
    CheckKey.proven_bans,
    CheckKey.team_bans,
    CheckKey.macro_outer_plates,
    CheckKey.win_draft,
    CheckKey.head_to_head,
    CheckKey.side_by_game,
    CheckKey.last_games,
    CheckKey.jungle_start,
    CheckKey.turrets,
    CheckKey.first_item_clock,
    CheckKey.first_item_by_12,
    CheckKey.level_6,
    CheckKey.level_11,
}

CHECKS = {CheckKey.match_history}

TEAM_LIST = Evidence.repeats

SHRINK_K = 80

AFTER_LOSS_MIN = 5
AFTER_LOSS_LAST = 20

REPEATS_MIN_GAMES = 8
REPEATS_MIN_COUNT = 2

POOL_HALF_LIFE = 20.0
POOL_SCORE = 1.5
