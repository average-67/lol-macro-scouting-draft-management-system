# Draft lists: how often they held what teams did

Settings chosen on 2025, July to December, except two chosen on 2026 games: the list length (5 names) and the weight of how often a champion is picked or banned. The 2026 rows are therefore not fully held out for those two settings.

| Season | Test | Phase | Lists | Shown | Ours | League list |
| -- | -- | -- | -- | -- | -- | -- |
| 2025 | ban_in_list | 1 | all | 5 | 1712/2646 steps | 1505/2646 steps |
| 2025 | ban_in_list | 2 | all | 5 | 936/1759 steps | 591/1759 steps |
| 2025 | ban_names_gone | 1 | all | 5 | 10118/13230 names | 9564/13230 names |
| 2025 | ban_names_gone | 2 | all | 5 | 4266/8820 names | 3184/8820 names |
| 2025 | pick_first | 1 | all | 1 | 1108/2644 steps | 918/2644 steps |
| 2025 | pick_first | 2 | all | 1 | 542/1764 steps | 498/1764 steps |
| 2025 | pick_in_list | 1 | all | 5 | 2355/2644 steps | 2202/2644 steps |
| 2025 | pick_in_list | 1 | open | 5 | 348/430 steps | - |
| 2025 | pick_in_list | 1 | sure | 5 | 618/652 steps | - |
| 2025 | pick_in_list | 2 | all | 5 | 1402/1764 steps | 1332/1764 steps |
| 2025 | pick_in_list | 2 | open | 5 | 245/359 steps | - |
| 2025 | pick_in_list | 2 | sure | 5 | 289/341 steps | - |
| 2025 | role_first | 1 | all | 1 | 1310/2644 steps | - |
| 2025 | role_first | 2 | all | 1 | 1567/1764 steps | - |
| 2026 | ban_in_list | 1 | all | 5 | 1588/2658 steps | 1405/2658 steps |
| 2026 | ban_in_list | 2 | all | 5 | 841/1771 steps | 447/1771 steps |
| 2026 | ban_names_gone | 1 | all | 5 | 10169/13290 names | 9638/13290 names |
| 2026 | ban_names_gone | 2 | all | 5 | 3824/8860 names | 2526/8860 names |
| 2026 | pick_first | 1 | all | 1 | 1053/2658 steps | 785/2658 steps |
| 2026 | pick_first | 2 | all | 1 | 457/1772 steps | 380/1772 steps |
| 2026 | pick_in_list | 1 | all | 5 | 2272/2658 steps | 2147/2658 steps |
| 2026 | pick_in_list | 1 | open | 5 | 524/681 steps | - |
| 2026 | pick_in_list | 1 | sure | 5 | 501/539 steps | - |
| 2026 | pick_in_list | 2 | all | 5 | 1246/1772 steps | 1150/1772 steps |
| 2026 | pick_in_list | 2 | open | 5 | 567/892 steps | - |
| 2026 | pick_in_list | 2 | sure | 5 | 102/120 steps | - |
| 2026 | role_first | 1 | all | 1 | 1168/2658 steps | - |
| 2026 | role_first | 2 | all | 1 | 1550/1772 steps | - |

## Role accuracy: how well the inferred roles hold

GRID has no player roles. Each game's role comes from a rule over the first ten minutes (the rule), and the app uses the role a player's event games vote for (the vote). Neither is checked against a true label, because there is none. The two checks below are agreement with things the data does have, so a miss may be a real role swap or an off-meta pick, not only a wrong guess. The champion check is partly circular for the rule, since the usual role is itself made of rule roles, and the vote keeps a player's role by design, so its series agreement is high by construction.

Player-games with a rule role: 16895/16985 player-games. The rest are teams without five distinct players.

| Check | Rule | Vote |
| -- | -- | -- |
| Same player, same role as in the previous game of the series | 9551/9615 pairs of games | 9676/9694 pairs of games |
| The champion's most common role in all other games (at least 10 other games) | 15734/16686 player-games | 15836/16756 player-games |

The vote equals the rule of the same game in 16844/16895 player-games.
