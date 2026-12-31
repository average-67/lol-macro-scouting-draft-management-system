from lol_draft.core.numbers.evidence import Evidence
from lol_draft.schemas.enums import AccuracyKind, CheckKey, HistoryKind, TraitKey

SERVED = {
    CheckKey.macro_cs15: Evidence.repeats,
    CheckKey.macro_gd15: Evidence.repeats,
    CheckKey.macro_dragon_share: Evidence.history,
    CheckKey.fresh_picks: Evidence.history,
    CheckKey.macro_vision: Evidence.history,
    CheckKey.macro_wards_cleared: Evidence.repeats,
    CheckKey.macro_outer_plates: Evidence.history,
    CheckKey.champion_shrink: Evidence.estimated,
    CheckKey.macro_control_wards: Evidence.history,
    CheckKey.lane_flag: Evidence.repeats,
    CheckKey.win_estimate: Evidence.estimated,
    CheckKey.win_draft: Evidence.history,
    CheckKey.proven_bans: Evidence.history,
    CheckKey.ban_impact: Evidence.repeats,
    CheckKey.win_gate: Evidence.repeats,
    CheckKey.after_win_red: Evidence.repeats,
    CheckKey.maps_wards: Evidence.estimated,
    CheckKey.protect: Evidence.repeats,
    CheckKey.ban_flags: Evidence.repeats,
    CheckKey.pick_reply: Evidence.repeats,
    CheckKey.ban_shield: Evidence.repeats,
    CheckKey.champion_habits: Evidence.history,
    CheckKey.player_pools: Evidence.repeats,
    CheckKey.head_to_head: Evidence.history,
    CheckKey.first_item_clock: Evidence.repeats,
    CheckKey.first_item_by_12: Evidence.repeats,
    CheckKey.level_6: Evidence.repeats,
    CheckKey.level_11: Evidence.repeats,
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

HISTORY_ONLY = tuple(HistoryKind)

DRAFT_LISTS = {
    CheckKey.draft_lists: Evidence.repeats,
    CheckKey.next_game: Evidence.repeats,
    CheckKey.instead: Evidence.repeats,
}

TEAM_LIST = Evidence.repeats

SHRINK_K = 80

REPEATS_MIN_GAMES = 8
REPEATS_MIN_COUNT = 2

POOL_HALF_LIFE = 20.0
POOL_SCORE = 1.5
