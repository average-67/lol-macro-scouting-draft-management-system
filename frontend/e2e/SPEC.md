# Draftbook spec matrix

Hackathon brief, Category 2, one row per point. A point is "done" only when a test in `spec.spec.ts` proves it. Run with `npm run e2e`.

| Spec point | Where in the app | Status | Test |
| -- | -- | -- | -- |
| Draft tendencies: opponent pick and ban patterns | Summary: "Which bans and picks repeat?", "What repeats in their draft" | done | judge question 1 (three tests) |
| Champion pools | Players: games and wins per champion | done (all games window) | champion pools: Players lists ... |
| Champion pools in the default window (patch 16.17) | Players | blocked by backend, in progress ("too few games") | fixme: Players in the default window |
| Patch data | Window field "Patch" (single patch) | partial | window filter: All games widens the sample |
| Exact patch ranges from-to | Window field | blocked by backend, in progress | fixme: Exact patch ranges |
| Recent games | Window field and Event/Season choices; no "last N games" list | partial | window filter: All games widens the sample |
| Opponent pick/ban against Cloud9 | Summary "What they ban against this opponent"; Head to head | done | judge question 1: slot-by-slot ...; opponent filter ... |
| Recommended C9-specific draft strategy | Head to head advice; Draft board recommendations | done | Head to head: advice in words ...; Draft board: ... recommendations with reasons |
| Draft board: modular, Fearless ready, pick/ban phases | Draft board: 20 steps, undo, start over | done | Draft board: the board shows 20 steps ...; each pick updates ... |
| Fearless: shrinking pools in game 3 and game 5 | Draft board game tabs: "N of 156 open", locked list, Best of 1/3/5 | done (game 2 played in test; games 3 to 5 by series length) | Draft board: Fearless pool shrinks ...; series length ... |
| Locked champions cannot be picked later | Draft board search and options | done | Draft board: Fearless pool shrinks ... |
| Macro: jungle pathing | Jungle | done | macro context: Jungle ... |
| Macro: early objective setups | Objectives (first turret, herald, dragon, grubs); Map (wards) | done | macro context: Objectives ...; Map ... |
| Counter-strategies ("how to win") | Draft board: Counter-plan in words, lane answers, comfort picks | done | counter-strategy: ...; Draft board e2e checks the Counter-plan |
| Live draft win-rate impact | Draft board says why there is none: the draft did not beat the season record (Accuracy page, 260/404 vs 257/404 games in 2026) | skipped on evidence, stated in the app | fixme: Live draft win-rate impact |
| Recommendations show reasons with x/n | Draft board top card and list | done | Draft board: ... recommendations with reasons and x/n games |
| Judge question 1: which tendencies repeat | Summary | done | judge question 1 |
| Judge question 2: Fearless game 3, 4, 5 shift | Summary: Fearless game 1 to 5 table | done | judge question 2 (two tests) |
| Filter: opponent, side, game in series, window | Summary and others | done | opponent filter; side filter; game-in-series filter; window filter |
| Filter: composition | no page | missing | fixme: Composition filter |
| Evidence: x/n on every number | every page | done | evidence: Summary sentences ...; plus pages.spec |
