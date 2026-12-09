# The app database's shape and the counting rules (its privacy floor is core/floor.py).

# the app database's shape: bump when an exported table or answer changes, so a database exported
# by older code stops at start instead of answering wrong
# 9: gold curve splits suppressed together at each minute
# 8: health counts scouted teams; 7: filters and reference as answers rows, health from the
# manifest, zstd; 6: hidden rates, suppressed markers; 5: health without mode or dates
EXPORT_VERSION = 9

Z999 = 3.29  # 99.9%: the z of a pick's lift test
LIFT_GATE = 0.15  # a share this far above the league's (15 points) is a lift
