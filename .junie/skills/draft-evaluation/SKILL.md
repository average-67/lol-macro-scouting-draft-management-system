---
name: draft-evaluation
description: Re-score the draft lists on later games after any change to backend/src/lol_draft/services/draft/ and decide whether to keep it. Use when a weight, a window or an input of the lists changes.
---

# Draft evaluation

1. Run `uv run lol-draft evaluate`. It plays the seasons day by day, writes `docs/evaluation.md` and saves the result in the database.
1. Choose settings on July to December 2025. The rows of 2026 are the test; never tune on them.
1. Keep a change only if it raises the hit rate of 2025 and does not lower any row of 2026 by more than 1 point.
1. The drafter must stay above the league's list in the same row.
1. Report the rows before and after as percentages with their counts, such as `83% (2198/2658 steps)`.

GRID data stays on this computer: never paste feed content or IDs into a prompt, a commit or a pull request. Results and statistics are fine.
