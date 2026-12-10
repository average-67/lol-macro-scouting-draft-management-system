---
name: draft-evaluation
description: Re-score the draft lists walk-forward after any change to backend/src/lol_draft/services/draft/scoring.py and decide whether to keep it. Use when a drafter weight, window or signal changes.
---

# Draft evaluation

1. Run `uv run lol-draft evaluate`. It rebuilds the counts game by game in date order and writes `docs/evaluation.md`.
1. Settings are chosen on 2025, July to December. Read the 2026 rows only as the test; never tune on them.
1. Keep a change only if it raises the 2025 H2 hit rate and does not lower 2026 by more than 1 point in any row.
1. Where a league list is reported, compare it with the drafter in the same row: the drafter must stay above it.
1. Report the before and after rows as percentages with their counts, e.g. `83% (2198/2658 steps)`.
1. Run `uv run pytest backend -q` and `uv run prek run --all-files` before committing.

GRID data stays local: never paste rows, IDs or feed content into a prompt, commit or pull request. Aggregated rates are fine.
