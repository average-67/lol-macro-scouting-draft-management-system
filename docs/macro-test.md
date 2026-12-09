# Macro numbers: which ones are worth showing

Date: 2026-12-04. Data: all 745 LoL feeds, 1,697 valid games, 3,394 team-games. Aggregates only.

## Question

Which macro numbers describe how a team plays, as opposed to how strong it is, and do any of them help with the draft?

## Method

- Unit: team × tournament, cells with 10+ games (players: player × tournament).
- **Gate** (research note 07, outside the repo): split-half reliability within a tournament (split by series, tournament mean removed, Spearman-Brown, 200 splits); k = games at which reliability reaches 0.5; next r = correlation of a team's value with its value in its next tournament in the same league (8+ games each); the shrunk value must beat the league mean at forecasting the next tournament. Pass: next r > 0.3, shrunk beats league, k ≤ 60.
- **Beyond strength**: the same next-tournament r after removing each team's win rate (linear fit across cells, tournament means removed). A number that only follows win rate adds nothing to the strength line.
- **Draft link**: each champion's average game length and gold lead at 15 when picked (other teams' games only); correlation of a team's picks with its macro numbers across 144 team-tournaments.

## Results

| Number | Gate (next r, pairs) | Beyond strength (r) | Verdict |
| -- | -- | -- | -- |
| Control-ward share in the enemy half | pass (0.52, 91) | 0.54 | **shown** |
| Player CS per minute at 15, by role | pass (0.43, 387 player pairs) | not tested | **shown** when 0.5+ off the role |
| Team CS per minute at 15 | pass (0.40, 85) | 0.40 | covered by the player line |
| Vision score per minute | pass (0.32, 91) | 0.32 | not shown: teams sit close to the league |
| Wards cleared per minute | pass (0.35, 91) | 0.30 | not shown: same |
| Game length in wins | pass (0.60, 50) | 0.24 | not shown: weak beyond strength |
| First tower time | pass (0.36, 90) | 0.24 | not shown |
| Plates before 14:00 | pass (0.33, 91) | 0.15 | strength |
| Gold lead at 15 | pass (0.32, 91) | 0.07 | strength |
| Dragon share | pass (0.33, 91) | 0.09 | strength |
| Baron share | pass (0.47, 87) | -0.07 | strength |
| Control wards placed per minute | fail (shrunk worse than league) | — | counts differ by tournament |
| Game length, all games / in losses | fail | — | — |
| Void grub share, herald share, first-drake time | fail | — | — |
| Lead conversion, comeback rate | too few cells (24 / 15) | — | league facts only: 648/776 (84%) won when 1,500+ ahead at 15 |

Draft link: every correlation between a team's macro numbers and the tempo or early gold of its picks is weak (|r| ≤ 0.26, 144 team-tournaments). Macro numbers describe the opponent; they do not predict its draft.

## Second round (2026-12-04): early game numbers from the feeds

Same gate, same 132 cells and 91 next-tournament pairs.

| Number | Gate (next r, pairs) | Beyond strength (r) | Verdict |
| -- | -- | -- | -- |
| Gold lead at 20:00 | pass (0.49, 91) | 0.19 | strength: shown as the gold curve, tagged |
| Late lean (lead at 25:00 minus at 15:00) | pass (0.46, 90) | 0.24 | not shown: weak beyond strength |
| Gold lead at 10:00 | fail (0.27, 91) | 0.11 | strength |
| Took the first epic monster | fail (0.15) | 0.16 | not shown |
| Invade (a player deep in the enemy half before 1:30) | fail (0.17) | 0.19 | not shown |
| Kills by 10:00 | fail (0.17) | 0.13 | not shown |
| First scuttle | fail (0.04) | 0.02 | not shown |
| First blood before 5:00 | fail (-0.05) | -0.15 | not shown |
| Own first scuttle on the top side | fail (-0.21) | -0.19 | not shown; likely a map-side effect |

The early-jungle numbers do not repeat even within a tournament (split-half reliability 0.17 or lower). League facts shown as context: first blood before 5:00 in 837/1,697 games (49%); a team invaded in 1,512/3,394 team-games (45%); the first-scuttle team took the first epic monster in 957/1,697 (56%); teams 1,500+ gold up at 10:00 won 312/392 (80%).

## Third round (2026-12-05): plates, lane gold, jungle focus, game flow

Same method and gate: 144 team x tournament cells with 8+ games, up to 91 next-tournament pairs. "Beyond" is the next r after removing each cell's win rate.

| Number | Pairs | Next r | Beyond | Verdict |
| -- | -- | -- | -- | -- |
| Plates taken per game | 91 | 0.38 | 0.30 | holds (borderline beyond strength) |
| Plates lost per game | 91 | 0.42 | 0.32 | holds |
| Plates lost in mid | 91 | 0.41 | 0.46 | holds |
| Plate share by lane; plates lost top or bot | 86-91 | -0.07 to 0.26 | about 0 | does not repeat |
| Lane gold difference at 10:00, top | 91 | 0.36 | 0.31 | holds |
| Lane gold difference at 15:00, top | 91 | 0.38 | 0.29 | holds |
| Lane gold difference, other roles | 91 | 0.16-0.30 | 0.10-0.31 | does not pass the gate |
| Jungler kill or assist before 6:00; its lane | 24-91 | -0.14 to 0.07 | below 0.03 | does not repeat |
| Deaths before 15:00 by role | 91 | 0.11-0.38 | 0.13-0.38 | does not pass (support too noisy within a tournament) |
| First dragon or grubs time | 77-83 | 0.10-0.23 | 0.06-0.22 | does not repeat |
| Objective answered within 90 s | 90 | 0.07 | 0.04 | does not repeat |
| Win rate under 28 vs over 34 minutes | 31 cells | 0.25 | -0.12 | follows strength |
| Closing (+1,500 at 15:00), comeback (-1,500) | 6-13 | - | - | too few pairs; follows strength |

League facts:

- Plates per team-game: 1.7 in 2025 (outer turrets, until 14:00) and 11.3 in 2026 (every turret, all game). The earlier note of 4.25 mixed the two seasons.
- A jungler kill or assist before 6:00 happens in 28% of team-games; the first one is bot 35%, top 24%, jungle or river 22%, mid 20%.
- Closing: 82% of teams 1,500+ gold up at 15:00 won (639/779).
- Deaths before 15:00 per game: support 0.77, top 0.69, jungle 0.63, mid 0.60, bot 0.50.

Plate labels differ between seasons ("top" in 2025, "top1" to "top3" in 2026, where plates stay all game), so plates are counted by lane over the whole game.

## Caveats

- Control-ward placement = a Control Ward leaving a player's inventory, at the player's position in that event. Wards lost per ward bought ranged 0.73-1.19 across four spot-checked series, so counts are not comparable across tournaments; the enemy-half share is a ratio and holds.
- The map is split halfway between the two teams' starting positions along x + y, because feeds report different map bounds.
- CS at 15 comes from the full game state nearest 15:00, within 2 minutes; 11% of player-games have none.
- No role field: roles are inferred from in-game behaviour.
- With 91 team pairs, r values around 0.2-0.3 are noisy.
