from lol_draft.core.evidence import Evidence
from lol_draft.core.settings import OPEN_ACCESS
from lol_draft.schemas.enums import AccuracyKind, CheckKey, HistoryKind, TraitKey

# raise when an exported table or answer changes: an older database then stops at start
EXPORT_VERSION = 100

# The evidence the answers state for a block with a test of its own. `lol-draft evaluate` recomputes
# each test, and the export refuses a database whose test evidence differs from this.
SERVED = {
    CheckKey.macro_cs15: Evidence.repeats,  # the ungated line (the gated flag: too few games)
    CheckKey.macro_gd15: Evidence.repeats,
    CheckKey.macro_dragon_share: Evidence.history,  # holds in an event's halves, not across events
    CheckKey.fresh_picks: Evidence.history,  # a count by game, not a forecast
    CheckKey.macro_vision: Evidence.repeats,
    CheckKey.macro_wards_cleared: Evidence.repeats,
    CheckKey.macro_outer_plates: Evidence.history,
    CheckKey.champion_shrink: Evidence.estimated,  # shrunk, not read
    CheckKey.macro_control_wards: Evidence.history,  # purchases per minute: no repeat beyond wins
    CheckKey.lane_flag: Evidence.repeats,
    CheckKey.win_estimate: Evidence.estimated,
    CheckKey.win_draft: Evidence.history,
    CheckKey.proven_bans: Evidence.history,
    CheckKey.ban_impact: Evidence.history,
    CheckKey.win_gate: Evidence.repeats,  # the clear edge word; close stays history
    CheckKey.after_win_red: Evidence.repeats,  # only red after a win; the rest stays history
    CheckKey.maps_wards: Evidence.estimated,
    CheckKey.protect: Evidence.history,  # failed on the main leagues (-13.1 pts); a record
    CheckKey.ban_flags: Evidence.history,  # failed with protect on the main leagues; a record
    # a player's first item, levels and ultimates (against the champion's other players)
    CheckKey.first_item_clock: Evidence.repeats,
    CheckKey.first_item_by_12: Evidence.repeats,
    CheckKey.level_6: Evidence.repeats,
    CheckKey.level_11: Evidence.repeats,
    CheckKey.level_16: Evidence.repeats,
    CheckKey.ultimates_per_game: Evidence.repeats,
    **{CheckKey(f"trait_{k}"): Evidence.repeats for k in TraitKey},
}

SERVED_WITH_OPEN_ACCESS = SERVED | {
    CheckKey.win_draft: Evidence.repeats,  # the drafts' strength gap adds to rating and side
    CheckKey.proven_bans: Evidence.repeats,  # with Open Access games the share repeats
    CheckKey.ban_impact: Evidence.repeats,  # a small drop when banned, below 0 over series
    CheckKey.maps_wards: Evidence.history,  # inferred wards; the map's repeat holds 0 in 2026
}


def served(sources: tuple[str, ...]) -> dict[CheckKey, Evidence]:
    return SERVED_WITH_OPEN_ACCESS if OPEN_ACCESS in sources else SERVED


# the accuracy kind of each test; a test without one (champion_shrink) has no row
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

# served numbers shown as a record only (no test, no claim): the /accuracy `history_only` list
HISTORY_ONLY = tuple(HistoryKind)

# The evidence of the draft lists, from the latest season of the evaluation: each row that has a
# plain list to beat is above it with a 95% interval over 0. The export refuses an
# evaluation that says otherwise.
DRAFT_LISTS = {
    CheckKey.draft_lists: Evidence.repeats,
    CheckKey.next_game: Evidence.repeats,
    CheckKey.instead: Evidence.repeats,
}

# the evidence of the draft lists against the team's own last 15 games (`team_gain` of the rows)
TEAM_LIST = Evidence.repeats

# pseudo-games of the league's pick share pulled into a team's share (`shrunk`): chosen on the
# 2025 games, scored on 2026 by `lol-draft evaluate` (test `champion_shrink`)
SHRINK_K = 80

# a team needs this many games in scope before `/habits` lists what it repeats
REPEATS_MIN_GAMES = 8
REPEATS_MIN_COUNT = 2  # a champion taken once is no repeat

POOL_HALF_LIFE = 20.0  # games of the player
POOL_SCORE = 1.5
