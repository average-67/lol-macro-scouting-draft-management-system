# Draft lists: how often they held what teams did

Settings chosen on 2025, July to December, except two chosen on 2026 games: the list length (5 names) and the weight of how often a champion is picked or banned. The 2026 rows are therefore not fully held out for those two settings.

The span after each count is a 95% range from resampling whole series 2000 times (seed 0), because games of one series are not independent.

next_game_in_list scores the Fearless shortlist of the ledger: from game 2 of a series, each pick against the 10 shown for its role from the previous game's lineup; its second column is that player's 10 most-played champions still open.

instead_in_list scores the ledger's 3 `instead` picks: each pick by a player with a pool champion already locked, banned or picked at that step; its second column is the league's 3 most picked open champions in the role.

| Season | Test | Phase | Lists | Shown | Ours | League list | Team's last 15 games |
| -- | -- | -- | -- | -- | -- | -- | -- |
| 2025 | ban_in_list | 1 | all | 5 | 1762/2646 steps (65%-68%) | 1505/2646 steps | 1413/2646 steps |
| 2025 | ban_in_list | 2 | all | 5 | 936/1759 steps (50%-56%) | 591/1759 steps | 555/1759 steps |
| 2025 | ban_names_gone | 1 | all | 5 | 9642/13230 names (71%-74%) | 9564/13230 names | 8242/13230 names |
| 2025 | ban_names_gone | 2 | all | 5 | 4266/8820 names (47%-50%) | 3184/8820 names | 2581/8820 names |
| 2025 | instead_in_list | - | all | 3 | 2720/3990 picks (67%-70%) | 2601/3990 picks | - |
| 2025 | next_game_in_list | - | all | 10 | 2571/2877 picks (88%-91%) | 2235/2877 picks | - |
| 2025 | pick_first | 1 | all | 1 | 1108/2644 steps (40%-44%) | 918/2644 steps | 770/2644 steps |
| 2025 | pick_first | 2 | all | 1 | 542/1764 steps (28%-33%) | 498/1764 steps | 425/1764 steps |
| 2025 | pick_in_list | 1 | all | 5 | 2355/2644 steps (88%-90%) | 2202/2644 steps | 2047/2644 steps |
| 2025 | pick_in_list | 1 | open | 5 | 348/430 steps (77%-85%) | - | - |
| 2025 | pick_in_list | 1 | sure | 5 | 618/652 steps (93%-96%) | - | - |
| 2025 | pick_in_list | 2 | all | 5 | 1402/1764 steps (77%-81%) | 1332/1764 steps | 1237/1764 steps |
| 2025 | pick_in_list | 2 | open | 5 | 245/359 steps (64%-73%) | - | - |
| 2025 | pick_in_list | 2 | sure | 5 | 289/341 steps (81%-88%) | - | - |
| 2025 | role_first | 1 | all | 1 | 1310/2644 steps (47%-52%) | - | - |
| 2025 | role_first | 2 | all | 1 | 1567/1764 steps (88%-90%) | - | - |
| 2026 | ban_in_list | 1 | all | 5 | 1693/2658 steps (61%-66%) | 1405/2658 steps | 1377/2658 steps |
| 2026 | ban_in_list | 2 | all | 5 | 841/1771 steps (45%-50%) | 447/1771 steps | 419/1771 steps |
| 2026 | ban_names_gone | 1 | all | 5 | 9973/13290 names (74%-76%) | 9638/13290 names | 8341/13290 names |
| 2026 | ban_names_gone | 2 | all | 5 | 3824/8860 names (42%-45%) | 2526/8860 names | 2067/8860 names |
| 2026 | instead_in_list | - | all | 3 | 2365/3792 picks (61%-64%) | 2214/3792 picks | - |
| 2026 | next_game_in_list | - | all | 10 | 2014/2410 picks (82%-85%) | 1748/2410 picks | - |
| 2026 | pick_first | 1 | all | 1 | 1053/2658 steps (38%-42%) | 785/2658 steps | 698/2658 steps |
| 2026 | pick_first | 2 | all | 1 | 457/1772 steps (24%-28%) | 380/1772 steps | 373/1772 steps |
| 2026 | pick_in_list | 1 | all | 5 | 2272/2658 steps (84%-87%) | 2147/2658 steps | 1974/2658 steps |
| 2026 | pick_in_list | 1 | open | 5 | 524/681 steps (74%-80%) | - | - |
| 2026 | pick_in_list | 1 | sure | 5 | 501/539 steps (91%-95%) | - | - |
| 2026 | pick_in_list | 2 | all | 5 | 1246/1772 steps (68%-72%) | 1150/1772 steps | 1112/1772 steps |
| 2026 | pick_in_list | 2 | open | 5 | 567/892 steps (61%-67%) | - | - |
| 2026 | pick_in_list | 2 | sure | 5 | 102/120 steps (79%-91%) | - | - |
| 2026 | role_first | 1 | all | 1 | 1168/2658 steps (42%-46%) | - | - |
| 2026 | role_first | 2 | all | 1 | 1550/1772 steps (86%-89%) | - | - |

## Hits per patch

All-lists rows, steps hit out of steps scored, patch by patch (oldest first), and the pooled result of all patches.

| Patch | ban_in_list 1 | ban_in_list 2 | pick_first 1 | pick_first 2 | pick_in_list 1 | pick_in_list 2 | role_first 1 | role_first 2 |
| -- | -- | -- | -- | -- | -- | -- | -- | -- |
| 15.14 | 221/384 | 133/256 | 145/383 | 64/256 | 331/383 | 195/256 | 203/383 | 226/256 |
| 15.15 | 465/672 | 250/445 | 273/672 | 155/448 | 598/672 | 369/448 | 357/672 | 390/448 |
| 15.16 | 425/612 | 230/406 | 271/612 | 137/408 | 560/612 | 341/408 | 316/612 | 364/408 |
| 15.17 | 523/780 | 260/520 | 341/779 | 151/520 | 693/779 | 399/520 | 333/779 | 469/520 |
| 15.18 | 128/198 | 63/132 | 78/198 | 35/132 | 173/198 | 98/132 | 101/198 | 118/132 |
| 16.1 | 33/108 | 35/72 | 34/108 | 24/72 | 90/108 | 56/72 | 53/108 | 64/72 |
| 16.2 | 167/318 | 93/212 | 127/318 | 62/212 | 275/318 | 152/212 | 161/318 | 188/212 |
| 16.3 | 240/378 | 116/252 | 179/378 | 70/252 | 322/378 | 185/252 | 164/378 | 214/252 |
| 16.4 | 81/126 | 34/84 | 58/126 | 22/84 | 112/126 | 57/84 | 49/126 | 70/84 |
| 16.6 | 61/96 | 35/64 | 39/96 | 18/64 | 81/96 | 49/64 | 35/96 | 54/64 |
| 16.7 | 219/324 | 107/215 | 129/324 | 60/216 | 287/324 | 146/216 | 125/324 | 188/216 |
| 16.8 | 198/270 | 104/180 | 100/270 | 49/180 | 237/270 | 136/180 | 107/270 | 162/180 |
| 16.9 | 210/300 | 87/200 | 119/300 | 42/200 | 267/300 | 142/200 | 140/300 | 175/200 |
| 16.10 | 205/294 | 99/196 | 117/294 | 51/196 | 238/294 | 126/196 | 134/294 | 174/196 |
| 16.11 | 75/114 | 32/76 | 44/114 | 16/76 | 95/114 | 49/76 | 55/114 | 66/76 |
| 16.14 | 4/12 | 5/8 | 0/12 | 0/8 | 8/12 | 6/8 | 5/12 | 7/8 |
| 16.15 | 17/36 | 7/24 | 9/36 | 2/24 | 25/36 | 12/24 | 12/36 | 20/24 |
| 16.16 | 4/12 | 3/8 | 2/12 | 1/8 | 9/12 | 4/8 | 7/12 | 7/8 |
| 16.17 | 179/270 | 84/180 | 96/270 | 40/180 | 226/270 | 126/180 | 121/270 | 161/180 |
| All | 3455/5304 | 1777/3530 | 2161/5302 | 999/3536 | 4627/5302 | 2648/3536 | 2478/5302 | 3117/3536 |

## What repeats: the macro claims

Each team's games (a player's, for CS) are put in time order: the first half is earlier, the rest later. The claim is read on the earlier half with the rule the app uses (the same service code: shrunk value against the league, the 500 gold and 0.5 CS gates), then checked on the later half. The effect is the mean of later value minus the league's later mean (same league, split and side, or role; the team's own games left out), signed by the claim's direction, so above 0 means the claim held. The adjusted column uses a league baseline from teams with the same earlier win share (five bands: under 30%, to 45%, to 55%, to 70%, over 70%), which holds out team strength only coarsely, because win share is itself a noisy measure of it: a claim that survives the adjustment may still carry some strength (a game in a band cell with no other team is left out of the adjusted column). The interval is 95%, from 2000 draws that resample whole series (seed 0). A claim repeats when its interval is above 0; under 100 later games of the flagged the table does not judge. Share rows are in points of share; the jungle share is read per team and season. Rows without a gate in their name flag every team that is above or below its league, so they test the number itself; the gated rows test the verdict the app words.

| Claim | The API states | Flagged | Later games | Series | Effect | 95% interval | Adjusted | 95% interval | Result |
| -- | -- | -- | -- | -: | -: | -- | -: | -- | -- |
| jungle_start_share | jungle.team share, no verdict | 54/72 team-seasons | 1631 teamgames | 328 | +1.94 points of share | -0.50 to +4.40 | +4.57 | +1.58 to +7.48 | no repeat shown |
| gd15 | economy.gd15 trend ahead, behind | 10/44 teams | 458 teamgames | 165 | +626.59 gold at 15:00 | +439.86 to +834.21 | +415.22 | +127.95 to +711.08 | repeats beyond win share |
| dragon_share | objectives.dragon_share, team against league | 37/44 teams | 1629 teamgames | 362 | +5.33 points of share | +3.81 to +6.78 | +2.72 | +0.83 to +4.69 | repeats beyond win share |
| control_wards | objectives.control_wards, purchases per minute, team against league | 38/44 teams | 1664 teamgames | 368 | +0.03 wards per minute | +0.02 to +0.05 | -0.00 | -0.02 to +0.01 | repeats, follows win share |
| vision | objectives.vision, team against league | 38/44 teams | 1664 teamgames | 368 | +0.13 score per minute | +0.08 to +0.18 | +0.06 | +0.00 to +0.13 | repeats beyond win share |
| wards_cleared | objectives.wards_cleared, team against league | 38/44 teams | 1664 teamgames | 368 | +0.07 wards per minute | +0.05 to +0.08 | +0.06 | +0.04 to +0.08 | repeats beyond win share |
| first_turret | objectives.first_turret took | 38/44 teams | 1664 teamgames | 368 | +6.09 points of share | +3.64 to +8.37 | +2.76 | -0.12 to +5.78 | repeats, follows win share |
| first_herald | objectives.first_takes herald | 37/44 teams | 1616 teamgames | 367 | +4.24 points of share | +1.38 to +7.11 | +3.80 | +0.41 to +7.09 | repeats beyond win share |
| first_dragon | objectives.first_takes dragon | 38/44 teams | 1664 teamgames | 368 | +1.73 points of share | -1.10 to +4.63 | +2.35 | -1.02 to +5.79 | no repeat shown |
| first_grubs | objectives.first_takes grubs | 38/44 teams | 1664 teamgames | 368 | -0.06 points of share | -2.65 to +2.46 | +1.72 | -1.47 to +4.90 | no repeat shown |
| outer_plates | economy.outer_plates, team against league | 38/44 teams | 1664 teamgames | 368 | +0.06 plates per game | +0.00 to +0.12 | +0.06 | -0.01 to +0.14 | repeats, follows win share |
| proven_bans | fearless.proven_bans, team against league | 38/44 teams | 1664 teamgames | 368 | +0.43 points of share | -0.99 to +1.87 | +0.36 | -1.30 to +2.08 | no repeat shown |
| cs_15 | economy.players off (CS at 15:00, 0.5 or more off the role) | 1/328 players | 13 playergames | 8 | +0.28 CS at 15:00 | -0.28 to +0.84 | -0.06 | -0.62 to +0.50 | too few games to say |
| cs_15_line | economy.players line, no gate | 227/328 players | 7108 playergames | 459 | +0.08 CS at 15:00 | +0.06 to +0.10 | +0.10 | +0.08 to +0.12 | repeats beyond win share |

## Served tests

Recomputed on every run from the rule the API serves; the counts are `x/n`.

| Test | Evidence | Numbers | Counts |
| -- | -- | -- | -- |
| lane_flag | repeats | share 0.6571 [0.5854, 0.7277] | hit 138/210 meetings |
| macro_gd15 | repeats | gain 415.22 [127.952, 711.084] | hit 10/44 teams, games 458, clusters 165 |
| macro_control_wards | history | gain -0.0038 [-0.0194, 0.0116] | hit 38/44 teams, games 1664, clusters 368 |
| macro_vision | repeats | gain 0.062 [0.0014, 0.1286] | hit 38/44 teams, games 1664, clusters 368 |
| macro_wards_cleared | repeats | gain 0.0607 [0.0405, 0.082] | hit 38/44 teams, games 1664, clusters 368 |
| macro_outer_plates | history | gain 0.0634 [-0.0076, 0.138] | hit 38/44 teams, games 1664, clusters 368 |
| proven_bans | history | gain 0.0036 [-0.013, 0.0208] | hit 38/44 teams, games 1664, clusters 368 |
| macro_cs15 | repeats | gain 0.0973 [0.0755, 0.1196] | hit 227/328 players, games 7108, clusters 459 |
| win_estimate | estimated | brier_gain 0.0256 [0.0118, 0.0391] | hit 260/393 games |
| win_draft | history | brier_gain 0.0007 [-0.001, 0.0023] | games 393, clusters 172 |
| ban_impact | history | gain 0.0049 [-0.0031, 0.0125] | hit 4556/8724 chances, league 25546/49382 chances |
| champion_shrink | estimated | brier_gain 0.00258 [0.00213, 0.00309] | games 40100, clusters 140 |
| win_gate | repeats | gain 0.2194 [0.125, 0.3087] | hit 113/155 games, league 79/155 games, games 155, clusters 69 |
| after_win_red | repeats | brier_gain 0.0272 [0.0137, 0.04217] | games 205, clusters 123 |
| maps_wards | estimated | correlation 0.1305 [0.0145, 0.2504] | pairs 44, teams 18 |
| macro_dragon_share | history | gain -5.9e-05 [-0.000801, 0.000697] | games 813, clusters 198, teams 37 |
| fresh_picks | history | - | hit 619/3344 picks, league 436/4545 picks, players 212 |
| protect | repeats | gain 0.0537 [0.0335, 0.0738] | hit 168/1122 picks, games 1122, clusters 198 |
| ban_flags | repeats | gain 0.0519 [0.0285, 0.0774] | hit 191/1103 bans, games 1103, clusters 184, teams 38 |
| trait_vision_per_min | repeats | correlation 0.6617 [0.5274, 0.7438] | pairs 171, players 94 |
| trait_wards_cleared_per_min | repeats | correlation 0.5905 [0.4346, 0.6939] | pairs 171, players 94 |
| trait_damage_share | repeats | correlation 0.4551 [0.2579, 0.5961] | pairs 171, players 94 |
| trait_cs_per_min_15 | repeats | correlation 0.3891 [0.1964, 0.5575] | pairs 137, players 82 |
| trait_cs_diff_10 | repeats | correlation 0.4085 [0.2177, 0.5741] | pairs 149, players 89 |
| trait_cs_diff_15 | repeats | correlation 0.2858 [0.112, 0.4424] | pairs 151, players 90 |
| trait_cs_diff_20 | repeats | correlation 0.3519 [0.1615, 0.4921] | pairs 169, players 93 |
| trait_xp_diff_10 | repeats | correlation 0.3044 [0.1559, 0.4328] | pairs 171, players 94 |
| trait_xp_diff_15 | repeats | correlation 0.2949 [0.1044, 0.4326] | pairs 171, players 94 |
| trait_xp_diff_20 | repeats | correlation 0.2833 [0.0965, 0.4238] | pairs 171, players 94 |
| trait_gold_diff_10 | repeats | correlation 0.279 [0.1012, 0.4201] | pairs 171, players 94 |
| trait_gold_diff_15 | repeats | correlation 0.2474 [0.0792, 0.3794] | pairs 171, players 94 |
| trait_gold_diff_20 | repeats | correlation 0.2522 [0.0879, 0.3924] | pairs 171, players 94 |

## Role accuracy: how well the inferred roles hold

GRID has no player roles. Each game's role comes from a rule over the first ten minutes (the rule), and the app uses the role a player's event games vote for (the vote). Neither is checked against a true label, because there is none. The two checks below are agreement with things the data does have, so a miss may be a real role swap or an off-meta pick, not only a wrong guess. The champion check is partly circular for the rule, since the usual role is itself made of rule roles, and the vote keeps a player's role by design, so its series agreement is high by construction.

Player-games with a rule role: 16895/16985 playergames. The rest are teams without five distinct players.

| Check | Rule | Vote |
| -- | -- | -- |
| Same player, same role as in the previous game of the series | 9551/9615 pairs of games | 9676/9694 pairs of games |
| The champion's most common role in all other games (at least 10 other games) | 15734/16686 playergames | 15836/16756 playergames |

The vote equals the rule of the same game in 16844/16895 playergames.
