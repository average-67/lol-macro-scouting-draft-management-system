# Bump when an exported table or answer changes to reject incompatible databases.
# 28: the one-game rule, the remainder rules and the map cell minimum are gone (licence 4(b)):
# no `Rate.hidden`, no `suppressed` or `window_nesting` table, no `below_privacy_floor` error;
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
EXPORT_VERSION = 28

Z999 = 3.29  # 99.9%: the z of a pick's lift test
LIFT_GATE = 0.15  # a share this far above the league's (15 points) is a lift
