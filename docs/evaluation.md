# Draft lists: how often they held what teams did

Settings chosen on 2025, July to December, except two chosen on 2026 games: the list length (5 names) and the weight of how often a champion is picked or banned. The 2026 rows are therefore not fully held out for those two settings.

The span after each count is a 95% range from resampling whole series 2000 times (seed 0), because games of one series are not independent.

next_game_in_list scores the Fearless shortlist of the ledger: from game 2 of a series, each pick against the 10 shown for its role from the previous game's lineup; its second column is that player's 10 most-played champions still open.

instead_in_list scores the ledger's 3 `instead` picks: each pick by a player with a pool champion already locked, banned or picked at that step; its second column is the league's 3 most picked open champions in the role.

| Season | Test | Phase | Lists | Shown | Ours | League list | Team's last 15 games |
| -- | -- | -- | -- | -- | -- | -- | -- |
| 2025 | ban_in_list | 1 | all | 5 | 7646/12468 (60%-62%) | 6011/12468 | 5256/12468 |
| 2025 | ban_in_list | 2 | all | 5 | 3875/8307 (45%-48%) | 2136/8307 | 1941/8307 |
| 2025 | ban_names_gone | 1 | all | 5 | 42167/62340 (67%-69%) | 41763/62340 | 31950/62340 |
| 2025 | ban_names_gone | 2 | all | 5 | 18023/41560 (43%-44%) | 12273/41560 | 9972/41560 |
| 2025 | instead_in_list | - | all | 3 | 10562/16822 (62%-64%) | 9722/16822 | - |
| 2025 | next_game_in_list | - | all | 10 | 9876/11581 (85%-86%) | 8531/11581 | - |
| 2025 | pick_first | 1 | all | 1 | 4732/12419 (37%-39%) | 3558/12419 | 3274/12419 |
| 2025 | pick_first | 2 | all | 1 | 2274/8284 (26%-28%) | 1881/8284 | 1867/8284 |
| 2025 | pick_in_list | 1 | all | 5 | 10409/12419 (83%-85%) | 9401/12419 | 9176/12419 |
| 2025 | pick_in_list | 1 | open | 5 | 4089/5324 (76%-78%) | - | - |
| 2025 | pick_in_list | 1 | sure | 5 | 1057/1116 (93%-96%) | - | - |
| 2025 | pick_in_list | 2 | all | 5 | 6111/8284 (73%-75%) | 5669/8284 | 5541/8284 |
| 2025 | pick_in_list | 2 | open | 5 | 2312/3582 (63%-66%) | - | - |
| 2025 | pick_in_list | 2 | sure | 5 | 725/801 (88%-93%) | - | - |
| 2025 | role_first | 1 | all | 1 | 5689/12419 (45%-47%) | - | - |
| 2025 | role_first | 2 | all | 1 | 7310/8284 (88%-89%) | - | - |
| 2026 | ban_in_list | 1 | all | 5 | 23541/38574 (60%-62%) | 18624/38574 | 17124/38574 |
| 2026 | ban_in_list | 2 | all | 5 | 11041/25715 (42%-44%) | 5030/25715 | 5015/25715 |
| 2026 | ban_names_gone | 1 | all | 5 | 132914/192870 (68%-69%) | 129050/192870 | 104750/192870 |
| 2026 | ban_names_gone | 2 | all | 5 | 49119/128580 (38%-39%) | 27000/128580 | 23532/128580 |
| 2026 | instead_in_list | - | all | 3 | 29236/50094 (58%-59%) | 26719/50094 | - |
| 2026 | next_game_in_list | - | all | 10 | 28731/34898 (82%-83%) | 24433/34898 | - |
| 2026 | pick_first | 1 | all | 1 | 14513/38349 (37%-38%) | 10067/38349 | 9520/38349 |
| 2026 | pick_first | 2 | all | 1 | 6331/25564 (24%-25%) | 4813/25564 | 4908/25564 |
| 2026 | pick_in_list | 1 | all | 5 | 31917/38349 (83%-84%) | 29061/38349 | 27307/38349 |
| 2026 | pick_in_list | 1 | open | 5 | 13630/17709 (76%-78%) | - | - |
| 2026 | pick_in_list | 1 | sure | 5 | 2906/3131 (92%-94%) | - | - |
| 2026 | pick_in_list | 2 | all | 5 | 17524/25564 (68%-69%) | 15581/25564 | 15327/25564 |
| 2026 | pick_in_list | 2 | open | 5 | 10963/17096 (63%-65%) | - | - |
| 2026 | pick_in_list | 2 | sure | 5 | 608/702 (84%-89%) | - | - |
| 2026 | role_first | 1 | all | 1 | 16551/38349 (43%-44%) | - | - |
| 2026 | role_first | 2 | all | 1 | 22389/25564 (87%-88%) | - | - |

## Hits per patch

All-lists rows, steps hit out of steps scored, patch by patch (oldest first), and the pooled result of all patches.

| Patch | ban_in_list 1 | ban_in_list 2 | pick_first 1 | pick_first 2 | pick_in_list 1 | pick_in_list 2 | role_first 1 | role_first 2 |
| -- | -- | -- | -- | -- | -- | -- | -- | -- |
| 15.13 | 480/930 | 273/620 | 330/921 | 139/614 | 752/921 | 443/614 | 432/921 | 537/614 |
| 15.14 | 1334/2226 | 704/1484 | 810/2222 | 388/1484 | 1806/2222 | 1085/1484 | 1014/2222 | 1298/1484 |
| 15.15 | 1463/2364 | 703/1573 | 888/2358 | 460/1572 | 1994/2358 | 1192/1572 | 1162/2358 | 1378/1572 |
| 15.16 | 1498/2328 | 716/1550 | 877/2326 | 440/1552 | 1956/2326 | 1162/1552 | 1094/2326 | 1383/1552 |
| 15.17 | 1336/2070 | 630/1380 | 819/2045 | 369/1364 | 1743/2045 | 987/1364 | 841/2045 | 1207/1364 |
| 15.18 | 229/384 | 134/256 | 146/384 | 62/256 | 326/384 | 184/256 | 176/384 | 228/256 |
| 15.19 | 574/1014 | 314/676 | 369/1014 | 195/676 | 837/1014 | 492/676 | 443/1014 | 604/676 |
| 15.20 | 546/834 | 301/556 | 365/831 | 150/554 | 723/831 | 402/554 | 394/831 | 486/554 |
| 15.23 | 186/318 | 100/212 | 128/318 | 71/212 | 272/318 | 164/212 | 133/318 | 189/212 |
| 16.1 | 859/1746 | 452/1164 | 559/1731 | 273/1154 | 1381/1731 | 818/1154 | 728/1731 | 1015/1154 |
| 16.2 | 1395/2286 | 628/1524 | 852/2274 | 362/1516 | 1889/2274 | 1060/1516 | 1028/2274 | 1336/1516 |
| 16.3 | 1430/2490 | 725/1660 | 880/2469 | 422/1646 | 2010/2469 | 1143/1646 | 1052/2469 | 1428/1646 |
| 16.4 | 859/1350 | 383/900 | 493/1341 | 230/894 | 1097/1341 | 632/894 | 572/1341 | 792/894 |
| 16.5 | 801/1302 | 355/868 | 483/1299 | 231/866 | 1104/1299 | 630/866 | 618/1299 | 769/866 |
| 16.6 | 727/1272 | 385/848 | 491/1269 | 196/846 | 1085/1269 | 588/846 | 433/1269 | 751/846 |
| 16.7 | 1658/2712 | 828/1807 | 1090/2694 | 448/1796 | 2314/2694 | 1229/1796 | 1081/2694 | 1581/1796 |
| 16.8 | 1590/2430 | 706/1620 | 970/2415 | 426/1610 | 2088/2415 | 1150/1610 | 1025/2415 | 1413/1610 |
| 16.9 | 1599/2430 | 672/1620 | 935/2409 | 381/1606 | 2029/2409 | 1070/1606 | 1100/2409 | 1414/1606 |
| 16.10 | 2078/3102 | 867/2068 | 1184/3069 | 512/2046 | 2576/3069 | 1375/2046 | 1350/3069 | 1787/2046 |
| 16.11 | 870/1230 | 380/820 | 502/1230 | 235/820 | 1042/1230 | 580/820 | 516/1230 | 715/820 |
| 16.13 | 926/1722 | 444/1148 | 600/1719 | 239/1146 | 1390/1719 | 727/1146 | 710/1719 | 1001/1146 |
| 16.14 | 1399/2628 | 743/1752 | 846/2628 | 398/1752 | 2090/2628 | 1124/1752 | 1095/2628 | 1516/1752 |
| 16.15 | 2020/3432 | 929/2288 | 1190/3390 | 544/2258 | 2733/3390 | 1524/2258 | 1495/3390 | 1968/2258 |
| 16.16 | 1764/2850 | 838/1900 | 1079/2847 | 466/1898 | 2320/2847 | 1273/1898 | 1238/2847 | 1650/1898 |
| 16.17 | 2158/3312 | 985/2208 | 1349/3300 | 565/2200 | 2775/3300 | 1518/2200 | 1452/3300 | 1934/2200 |
| 16.18 | 889/1422 | 462/948 | 638/1422 | 249/948 | 1255/1422 | 686/948 | 661/1422 | 823/948 |
| 16.20 | 439/744 | 233/496 | 323/735 | 135/490 | 644/735 | 347/490 | 359/735 | 436/490 |
| 16.22 | 77/108 | 24/72 | 49/108 | 19/72 | 95/108 | 50/72 | 38/108 | 60/72 |
| All | 31184/51036 | 14914/34018 | 19245/50768 | 8605/33848 | 42326/50768 | 23635/33848 | 22240/50768 | 29699/33848 |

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
| proven_bans | fearless.proven_bans, team against league | 246/365 teams | 11412 teamgames | 3181 | +1.06 points of share | +0.46 to +1.69 | +0.92 | +0.23 to +1.63 | repeats beyond win share |
| cs_15 | economy.players off (CS at 15:00, 0.5 or more off the role) | 1/328 players | 13 playergames | 8 | +0.28 CS at 15:00 | -0.28 to +0.84 | -0.06 | -0.62 to +0.50 | too few games to say |
| cs_15_line | economy.players line, no gate | 227/328 players | 7108 playergames | 459 | +0.08 CS at 15:00 | +0.06 to +0.10 | +0.10 | +0.08 to +0.12 | repeats beyond win share |

## Served tests

Recomputed on every run from the rule the API serves; the counts are `x/n`.

| Test | Evidence | Numbers | Counts |
| -- | -- | -- | -- |
| lane_flag | repeats | share 0.6667 [0.5933, 0.7346] | hit 142/213 |
| macro_gd15 | repeats | gain 415.22 [127.952, 711.084] | hit 10/44, games 458, clusters 165 |
| macro_control_wards | history | gain -0.0038 [-0.0194, 0.0116] | hit 38/44, games 1664, clusters 368 |
| macro_vision | repeats | gain 0.062 [0.0014, 0.1286] | hit 38/44, games 1664, clusters 368 |
| macro_wards_cleared | repeats | gain 0.0607 [0.0405, 0.082] | hit 38/44, games 1664, clusters 368 |
| macro_outer_plates | history | gain 0.0634 [-0.0076, 0.138] | hit 38/44, games 1664, clusters 368 |
| proven_bans | repeats | gain 0.0092 [0.0023, 0.0163] | hit 246/365, games 11412, clusters 3181 |
| macro_cs15 | repeats | gain 0.0973 [0.0755, 0.1196] | hit 227/328, games 7108, clusters 459 |
| win_estimate | estimated | brier_gain 0.0264 [0.0222, 0.0306] | hit 3619/5601 |
| win_draft | repeats | brier_gain 0.0014 [0.0004, 0.0024] | games 5601, clusters 2434 |
| ban_impact | repeats | gain -0.0068 [-0.0096, -0.0039] | hit 32761/63165, league 197103/375121 |
| champion_shrink | estimated | brier_gain 0.00183 [0.00174, 0.00192] | games 726754, clusters 2432 |
| win_gate | repeats | gain 0.1527 [0.1246, 0.1821] | hit 1545/2187, league 1211/2187, games 2187, clusters 1092 |
| after_win_red | repeats | brier_gain 0.01034 [0.0075, 0.0135] | games 2722, clusters 1709 |
| maps_wards | history | correlation 0.0791 [-0.0257, 0.2011] | pairs 31, teams 17 |
| macro_dragon_share | history | gain -5.9e-05 [-0.000801, 0.000697] | games 813, clusters 198, teams 37 |
| fresh_picks | history | - | hit 3563/21335, league 3319/34668, players 1361 |
| protect | history | gain 0.0698 [0.0645, 0.0751] | hit 2417/15663, games 15663, clusters 2817 |
| ban_flags | history | gain 0.0365 [0.0291, 0.0445] | hit 2050/12969, games 12969, clusters 2169, teams 243 |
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

Player-games with a rule role: 16895/121135 playergames. The rest are teams without five distinct players.

| Check | Rule | Vote |
| -- | -- | -- |
| Same player, same role as in the previous game of the series | 9551/9615 pairs of games | 64270/64350 pairs of games |
| The champion's most common role in all other games (at least 10 other games) | 15734/16686 playergames | 113091/120492 playergames |

The vote equals the rule of the same game in 16844/16895 playergames.
