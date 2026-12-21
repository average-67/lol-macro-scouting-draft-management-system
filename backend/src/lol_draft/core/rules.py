from lol_draft.core.evidence import Evidence
from lol_draft.schemas.enums import AccuracyKind, CheckKey, HistoryKind, TraitKey

# Bump when an exported table or answer changes to reject incompatible databases.
# 74: numbers are `Share {count, total}`; `scope`, `evidence`, `test`, `unit`, `low`, `high`,
# `thin` are gone, answers carry `window` and `games`, habits lose `previous` and `held`, the
# blue-side wins and the win estimate lose their range-based words
# 73: `/flags` gathers every tested call in one flag shape `{kind, subject, count, total, league,
# value, league_value}`; `/protect` and `Feature.protect` are gone
# 72: `/accuracy` replaces `/reference` (feature `accuracy`, rows `{kind, ours, guess, better,
# result}` and `history_only`)
# 71: the win estimate is null under 10 rated games for either team (the 2026 hold-out shows no
# gain there); `ready` stays, always true when the estimate is present
# 70: API sync with the VALORANT app: `ready` on the win estimate (served from one rated game
# each), `played` and `evidence` on players, one window entry type with `also`
# 69: the dragon share test teaches its league line only from games that started before the
# scored event (the served `/reference` note changes)
# 68: `/history` and `/replay` (features `history`, `replay`: slice `series:<key>`), window entries
# carry `first`, `last` and `thin`, the matchup is stored for the last-N windows (both teams'
# latest N games), `Windowed` patch
# 67: new `/flags` and `/protect` (features `flags`, `protect`), `/habits` loses `specials`, a ban
# `Share` carries `series_count`, `/players` players carry `traits` (13 measures, a test each),
# `/objectives` `control_wards` is purchases per minute, map layers use a grid of their own
# (wards 10, kills and deaths 5), the dragon share test runs across events
# 66: `/economy` `players[].evidence` follows the ungated cs_15 line test (repeats, was untested)
# 65: main merged in: the one-game rule, the remainder rules, `Share.hidden`, the `suppressed` and
# `window_nesting` tables, the map cell minimum and the `below_privacy_floor` error are gone
# (licence 4(b)); every last-N and every filter value is served; the player pool's thin mark is
# the shared 8
# 64: `/matchup` `strength` and `/habits` `after_win`/`after_loss` are `Claimed` blocks (`evidence`,
# `test`: `win_gate`, `after_win_red`); `/maps/wards` names its test `maps_wards`; the win-gate
# evaluation rows are gone (`win_gate` is a test note); `EvalKind.win_gate` removed
# 63: the win-draft Brier test carries its scored-game and series counts
# 62: role economy rows with one game are withheld like player rows
# 61: rating forecasts at the same timestamp use only results from earlier timestamps
# 60: the champion-shrink test scores both sides from the history before their game
# 59: `/reference` chance and team-game rates hide samples from a single game
# 58: a test note over players counts its hit in `players` (new `Unit.players`), not `teams`.
# 57: no hard-coded research numbers: `/reference` loses `league_facts` and the `forecast` and
# `streak_baseline` tests; ledger loses `comfort_left[].band`, `streak_ended[].baseline`,
# `new_on_stage[].league`; matchup `empty_pools[].band` gone; `gd15`, `dragon_share`, `vision`,
# `wards_cleared` carry `evidence` and `test`; `Suggestion.league` is `elsewhere`; `scope`
# echoes `player`, `role`, `champion`; `team_recent.share` rounded to 2 decimals
# 56: answers held as shared objects, no output change (memory)
# 55: a combo record the cell pass left one game short is hidden again (two 2025 league windows)
# 54: filters list sides, slices, players, champions, roles as {value, played}; players and
# economy answers cut to rows by player, role, champion
# 53: `/habits` `champions[]` carry `shrunk` and are ordered by it; reference test
# `champion_shrink`
# 52: `/objectives` `control_wards` is a `Claimed` block (`evidence` estimated, `test`
# `macro_control_wards`) with `placed` (x/n wards past the halfway line)
# 51: habits `champions[]` come furthest from the league first (was most games first)
# 50: reference tests are typed (`statistic`, `value`, `low`, `high`, `hit`, `league`, ...), no
# `values` or `rates` bags; `EvalRow` extends `EvalBase`
# 49: matchup and sheet `our_bans`, `their_bans` are `Suggestion` rows
# 48: the habits answer is stored as feature `habits` (was `draft_habits`)
# 47: `/fearless` is `fearless` in `/habits`; the sheet has no `priority_by_role` or
# `fearless_tracker`
# 46: `/jungle` is `jungle` in `/objectives`
# 45: draft `Option` rows and `next_game` carry `evidence` beside `test`
# 44: the league baseline of a row is `league` (`league_picked`, `league_for_sides`, `others`)
# 43: the game count is `played` in scope, health, teams and filters
# 42: habits `champions[].ban_impact`, reference test `ban_impact`
# 41: `/fearless` adds `proven_bans`, test `proven_bans`
# 40: `/matchup` and `/draft/board` add `win` (pre-game win chance from rating and side), tests
# `win_estimate` and `win_draft`; app tables `team_rating`, `rating_fit`
# 39: `/champions/{champion}/lanes` is a `Claimed` block (`evidence`, `test` = `lane_flag`)
# 38: economy `outer_plates` (plates from outer turrets before 14:00), test `macro_outer_plates`
# 37: reference tests and evaluation rows lose the `comfort_left` test (it was close to a tautology:
# a player with no open pool champion must pick outside the pool); `left` stays a plain count
# 36: ledger `coverage` loses `short` (the count is `comfort_left[].left`); reference tests and
# evaluation rows carry the `comfort_left` test
# 35: ledger `comfort_left` carries `denied` and `instead`; reference tests and evaluation rows
# carry the `instead` test
# 34: reference tests and evaluation rows carry the next-game shortlist test (`next_game`)
# 33: reference evaluation rows carry the team's last-15-games list (`team`, `team_gain`)
# 32: draft lists: phase-1 bans add three counters (`team_draft` kind `against`, `team_versus`,
# `team_recent`)
# 31: one `scope` echo, plural single-word units, reference rows as EvalRow with the win gate,
# bans between two teams only in matchup (`our_bans`, `their_bans`), habits without
# slots, phases, pick order, blind picks, target bans and ban_phase1, league baselines without
# the team itself
# 30: head-to-head `word`, jungle `follow_up` and economy `plates` removed; jungle, fearless rows,
# specials, turrets, firsts carry `evidence` = history
# 29: one evidence marker (`evidence`, `test`) replaces the gate verdict, `off`, `estimated`
# 28: player pools by decayed score (half-life 20 games), ledger bands refit
# 28 on main: the one-game rule, the remainder rules and the map cell minimum are gone:
# no `Share.hidden`, no `suppressed` or `window_nesting` table, no `below_privacy_floor` error;
# every last-N and every filter value is served; the player pool's thin mark is the shared 8,
# not 10
# 27: collided event slugs keep their season
# 26: an answer stored as one zstd frame per row (`Packed`)
# 25: map answers per game phase (phases, minutes), answers echo their window
# 24: window_aliases (other keys for the same games), patches name their scopes, last-N cuts
# 23: patch ranges inside a season or event (filters `ranges`, window_nesting table); answers
# compared with nested windows only
# 22: jungle answers drop the start verdict (it never had later games to test it)
# 21: objectives and economy answers have blue and red slices
# 20: map cells count rows from the top of the image, layers carry their frame
# 19: matchup answers carry head_to_head (record, sides, picks of past meetings)
# 18: a cell that subtraction from its events, game or side slices would leave as one game is hidden
# 17: side and pick order starts carry their won record, the team's and the league's
# 16: meta window (latest patches until 10 games) in filters and every windowed answer
# 15: league-wide champion roles include rare champions and have no unused support count
# 14: sample counts, privacy floor and collision-safe export keys
# 13: one-game season, event and patch filter values dropped
# 12: draft slots and role votes follow their game sequence
# 11: one-game remainders across season and event answer windows suppressed
# 10: one-game blind lift withheld; exact matchup cutoff
# 9: gold curve splits suppressed together at each minute
# 8: health counts scouted teams; 7: filters and reference as answers rows, health from the
# manifest, zstd; 6: hidden rates, suppressed markers; 5: health without mode or dates
# 77: golden round 1: `pick_reply` (76), the per-answer diet (76), slim `/filters` and `/teams`
# 76: `pick_reply` counters: the team's picks after the enemy's last pick and after the previous
# draft action, in the team's latest event
# 75: merged with the league presence (`/api/champions/presence`, table `champion_presence`)
# 76: per-answer diet: habits champions lose lift, shrunk, picked_against, played_by, roles; players
# lose career, kept, stale, tags, pool; objectives lose firsts, blue_wins, late_game; economy loses
# the gold curve and closes_when_ahead; the ledger loses streak_ended; `Option` is x of n, no
# `sure`, no lane_edge reason; the win chance is `blue` and `red` percent
# 78: golden round 2: window object (M1), option reasons and roles (M2, M3), repeats and games 1-5
# (M5, M7), board win steps (M6), Fearless series state (M8), gold ladder and first takes (M9),
# pool marks, lines, protect and ban lines as records (M10), history steps and filters (M13)
# 79: golden S: filters leagues and markers (S1), answer kinds (S2), history early plan (S3),
# pool source (S4), vision before takes (S5), first epic by 9:00 and first clears (S6), lane
# rank (S7), bans on players and open picks (S8)
# 80: tower vision zone is a circle around the taken tower; since 2025-01-01 and page leagues
# by default (only page teams get answers); change markers
# 81: no tower row in vision before; the board's win chance counts the draft (tested weight)
# 82: proven bans and ban impact repeat, ward maps history (the tests on all sources)
# 83: no last-N windows
# 84: in-game detail features count games with detail only (GRID), not result-only Open Access
# 85: map layers divide by `team_games` (games with detail), not the window's `games`; the
# Atakhan zone of `vision_before` is both river pits; a ward map leaves
# out 2026-01 to 2026-06 and counts those games in `no_data_games`
# 86: a player trait's league mean leaves out every game of the team (a lead is zero-sum, so the
# opponents' rows had read as the team's own lead flipped); an accuracy row of a rate test carries
# `sample` and `sample_unit`
EXPORT_VERSION = 86

# `fresh_picks` and `champion_shrink` are reference-only: no served block carries them as `test`;
# they appear in `/api/reference` and in the text of `ChampionStat.shrunk`.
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
    CheckKey.win_draft: Evidence.repeats,  # the drafts' strength gap adds to rating and side
    CheckKey.proven_bans: Evidence.repeats,  # with Open Access games the share repeats
    CheckKey.ban_impact: Evidence.repeats,  # a small drop when banned, below 0 over series
    CheckKey.win_gate: Evidence.repeats,  # the clear edge word; close stays history
    CheckKey.after_win_red: Evidence.repeats,  # only red after a win; the rest stays history
    CheckKey.maps_wards: Evidence.history,  # inferred wards; the map's repeat holds 0 in 2026
    CheckKey.protect: Evidence.history,  # failed on the main leagues (-13.1 pts); a record
    CheckKey.ban_flags: Evidence.history,  # failed with protect on the main leagues; a record
    **{CheckKey(f"trait_{k}"): Evidence.repeats for k in TraitKey},
}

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
# plain list to beat is above it with a 95% interval over 0. The reference build refuses an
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

Z999 = 3.29  # 99.9%: the z of a pick's lift test
LIFT_GATE = 0.15  # a share this far above the league's (15 points) is a lift
