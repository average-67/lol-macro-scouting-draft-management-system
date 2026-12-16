# Features

What the API serves, what it dropped and what it never built. Numbers are held out: a rule is set on earlier games (2025) and scored on later ones (2026). "Interval" is a 95% range from resampling whole series. Evidence codes are in [api-changes.md](api-changes.md): `repeats` (a held-out test passed), `history` (counted from the record, never a forecast), `estimated` (inferred, not read). The test key is the `tests[].key` in `/api/reference`; "-" means none. Every number here is in [evaluation.md](evaluation.md) (written by `lol-draft evaluate`) or comes from the code; a feature with no number says so.

## Served

| Endpoint, field | Coach question | Evidence | Held-out number | Test key |
| -- | -- | -- | -- | -- |
| `/draft/board`, `/forecast` | Which bans and picks to list? | repeats | 2026 phase-1 ban list: 1693/2658 steps vs 1405/2658 for the league list (the lists add how often other teams banned against the opponent, this team's earlier bans against it, its bans of the last games, Fearless bans used); phase-2 bans and picks: [evaluation.md](evaluation.md) | `draft_lists` |
| `/players` pools | Which champions can this player play? | history | a decayed count of the player's games (as of the data cut); research, 2026: recall 1990/3944 picks vs 1928/3944 for a plain most-played list, +1.6 points [-0.2, +3.4]; precision +0.8 [-0.4, +2.2]; not recomputed by `evaluate` | - |
| `/draft/fearless` `next_game` | Which 10 champions per player are still likely for the next game? | repeats | 2026: 2014/2410 picks in the role's 10 vs 1748/2410 for the player's most-played open champions, +11.1 points [+8.5, +13.9]; assumes next game's lineup is the previous game's | `next_game` |
| `/draft/fearless` `comfort_left[].instead` | If a pool champion is banned or locked, what do they pick instead? | repeats | 2026: 2365/3792 picks in the 3 shown vs 2214/3792 for the league's 3 most picked open champions in the role, +4.0 points [+2.6, +5.2] | `instead` |
| `/draft/fearless` `comfort_left[].left`, `coverage` | How many open comfort picks does each player have? | history | a plain count of open pool champions; no test, no league number | - |
| `/champions/{champion}/lane-counters` `stronger` | Which champion is stronger in lane at 15:00 than this one? | repeats | 2026: the flagged champion (250+ gold expected) led its lane at 15:00 in 138/210 meetings (66%; 95% range over series 59%-73%); a coin is 50%; walk-forward, lane model refit before every scored game | `lane_flag` |
| `/matchup` `win`, `/draft/board` `win` | What is each team's chance before the draft? | estimated | 2026, 393 games, walk-forward: Brier 0.2230 vs 0.2486 for the side-only chance (gain +0.0256 [+0.0118, +0.0391] over series); favourites won 260/393; draft terms (champion win rates) add -0.0010 to +0.0023 Brier (0.2223 against 0.2230), so `draft_adds` = history and no draft win % is served; calibration bands are in the test | `win_estimate`, `win_draft` |
| `/matchup` `strength` | How do the two records compare? | repeats for `clear_edge`, history for `close` | walk-forward over 2026, the clear-edge favourite won 113/155 games vs 79/155 for the blue side, +21.9 points [+12.5, +30.9] (69 series); `close` is a coin (research 89/156 vs 92/156) | `win_gate` |
| `/matchup` `head_to_head` (record, sides, picks) | What happened when they met? | history | no number: a record, not a forecast | - |
| `/matchup` `our_bans`, `their_bans` | Which bans did each aim at the other? | history | a plain count (x/n games against this opponent) beside the same team's bans against its other opponents (`elsewhere`); no test | - |
| `/matchup` `side_by_game`, `empty_pools` | Which side and pick order does the opponent take per game, and whose pool can a ban empty? | history, repeats (pools) | pools: as `/players` pools | - |
| `/habits` `champions`, `record`, `first_bans`, `first_picks` | Which champions to ban and which picks to expect? | history | a record, not a forecast; research, 2026: the team's top-3 first bans name its first ban in 271/755 games vs 287/755 for the league's top-3 (-2.1 points [-6.5, +2.1]), top-6 430/755 vs 418/755 (+1.6 [-3.3, +6.6]); first picks lose to the league's list, top-3 136/755 vs 175/755 (-5.2 [-8.6, -1.7]), top-6 246/755 vs 298/755 (-6.9 [-10.7, -2.8]) | - |
| `/sheet` | What to keep on the desk? | as the answers it puts together | no number of its own: players, draft-habits, fearless and matchup answers, nothing counted anew | - |
| `/habits` `after_win` `red` | Does a team that won game 1 keep taking red the next game? | repeats (`red` only) | 2026: the team's red rate in games after a win, shrunk 20 games to the league's, scores Brier +0.0272 [+0.0137, +0.0422] better than the league rate (205 team-games, 123 series); `red` after a loss does not repeat | `after_win_red` |
| `/habits` `starts`, `after_loss`, `after_win.first_pick` | Which side and pick order does it choose? | history | no repeat claimed; research: starts red rate +0.0038 Brier [-0.0043, +0.0127], after loss red -0.0034 [-0.0106, +0.0036], after win first pick -0.0037 [-0.0108, +0.0034], none passes | - |
| `/habits` `champions[].ban_impact` | Does banning a player's champion lower their win rate? | history | per champion, the team's wins when it was in the lineup's pool and banned against them, beside when it was open (x/n each); league line: won 4556/8724 chances when banned against (52.2%), 25546/49382 when open (51.7%), +0.5 points [-0.3, +1.3] over series: no drop; not a forecast | `ban_impact` |
| `/habits` `fearless.champions` | How do its top champions go across games 1-5 of a series? | history | a plain count per game number; research, 2026: the raw per-game-number rate as a forecast loses to the champion's overall rate (Brier -0.0512 [-0.0583, -0.0441]; shrunk to k=50 it gains only +0.0007) | - |
| `/habits` `fearless.proven_bans` | How much of its ban budget goes on the opponent's proven champions? | history | a plain count (bans on champions in the opponent lineup's decayed pool, x/n bans, against the league's); the share does not repeat: later half of each team's games, adjusted for earlier win share, +0.36 points [-1.30, +2.08] (1,664 team-games, 38/44 teams flagged) | `proven_bans` |
| `/economy` `gd15` | Are they ahead at 15:00? | repeats | later half of each team's games, adjusted for earlier win share: +415 gold [+128, +711] (458 team-games, 10/44 teams flagged, 165 series) | `macro_gd15` |
| `/economy` `players` | Whose creep score stands out? | repeats when 0.5+ off the league, else history | the marker follows the ungated line (the gated flag cannot be tested: 1/328 players, 13 later player-games): later half, adjusted for earlier win share, +0.10 CS at 15:00 [+0.08, +0.12] (7,108 player-games, 227/328 players flagged, 459 series; `cs_15_line` in [evaluation.md](evaluation.md)) | `macro_cs15` |
| `/economy` `outer_plates` | Do they take outer-turret plates early? | history | per game before 14:00, later half of each team's games against the league, adjusted for earlier win share: +0.06 plates [-0.01, +0.14] (1,664 team-games, 38/44 teams flagged, 368 series); the interval holds 0, so no forecast claim; it repeats only as a follower of win share (`history`, as in [evaluation.md](evaluation.md)) | `macro_outer_plates` |
| `/objectives` `dragon_share` | Who takes the dragons? | history | across events, net of the result, event-forward: gain -0.00005 [-0.0008, +0.0007] (813 team-games, 198 series, 38 teams); it holds only within one period, so no forecast claim | `macro_dragon_share` |
| `/objectives` `control_wards` | Do they buy Control Wards? | history | purchases per minute (item events, x/n games); later half, net of earlier win share: gain -0.0038 [-0.0194, +0.0116] (1,664 team-games, 38/44 teams); the ward-map spots stay an inventory estimate | `macro_control_wards` |
| `/objectives` `vision`, `wards_cleared` | Do they out-vision the league? | repeats | later half, adjusted for earlier win share: vision +0.06 score per minute [+0.00, +0.13], wards cleared +0.06 per minute [+0.04, +0.08] (1,664 team-games, 38/44 teams flagged) | `macro_vision`, `macro_wards_cleared` |
| `/objectives` `first_takes`, `first_turret`, `turrets`, `firsts` | Who gets first herald, grubs, dragon, first turret? | history | no repeat claimed; the repeat table in [evaluation.md](evaluation.md) (`first_turret`, `first_herald`, `first_dragon`, `first_grubs`) tests each: first dragon +1.73 points [-1.10, +4.63], first grubs -0.06 [-2.65, +2.46], no repeat shown | - |
| `/objectives` `jungle` start side | Which half does the jungler start on? | history | +1.94 points [-0.50, +4.40] | - |
| `/maps/kills`, `/maps/deaths` | Where do they win and lose fights? | history | counts per cell; research: the departure from the league map repeats only barely (mean r 0.035 [+0.008, +0.062] kills, 0.029 [+0.000, +0.057] deaths; 2025 replication r 0.009 and 0.010), a blended team map gains 0.021 and 0.016 nats per spot | - |
| `/maps/wards` | Where do they ward? | estimated | an inventory estimate (the data has no ward events); the departure of a team's map from the league's repeats across consecutive events: 2026 mean r 0.110 [+0.036, +0.182] over 44 team-transitions, 18 teams (2025: 0.115) | `maps_wards` |
| `/reference` `evaluation` (`win_gate`, `draft_lists`) | How often did the lists and the win gate hold? | repeats where the gain's interval is above 0 | per row, `gain` with `gain_low`, `gain_high` over the league list and `team_gain` over the team's own last 15 games: 2026 lists beat it by +4.8 to +23.8 points, every interval above 0 (phase-1 bans +11.9 [+9.7, +13.9], phase-1 picks +11.2 [+9.7, +12.9]) | `win_gate`, `draft_lists`, `draft_team_list` |
| `/teams/{team}/flags` | Which bans does it take in 3 games in 10? | repeats | ban lines with share 0.3 or more over 8+ games; 2026 held out: the flagged champion is banned again in the next event +0.0519 [+0.0285, +0.0774] over the league line (191/1103 bans, 184 series, 38 teams); pick lines are `history` | `ban_flags` |
| `/teams/{team}/protect` | Which of its picks do opponents ban? | repeats | top 3 picks of its last 30 games (3+ picks): opponents ban them in game 1 +0.0537 [+0.0335, +0.0738] over the league ban rate (168/1122 picks, 198 series) | `protect` |
| `/players` `traits` | Where does each lineup player stand in his role? | repeats | Spearman beyond win share, event to event: vision per minute 0.66 [0.53, 0.74] (171 pairs), wards cleared 0.59, damage share 0.46, cs per minute at 15 0.39, cs/xp/gold differences vs the lane opponent at 10, 15, 20 0.25 to 0.41; Benjamini-Hochberg across the 13; `gd15` stays team context | `trait_*` |
| `/players` `before` | What did a mover play before? | history | his champions with other teams, x/n games; no forecast | - |
| `/objectives` `late_game` | How does it group after 20:00? | history | share of snapshots grouped (x/n), a description | - |
| `/draft/fearless` `plan` | What is the plan card for the next game? | forecast lists repeats (`draft_lists`), goals and pressure history, cover repeats (`instead`) | Bo5 view over the tested ban and pick lists with locked picks taken out; early goals herald, grubs, dragon as x/n of the last 10 games; the pressure point (fewest open comfort picks, from game 3); stress rows: cover for the likeliest open pick with `instead` | `draft_lists`, `instead` |
| `/maps/wards`, `/maps/kills`, `/maps/deaths` | Finer spots | as before | ward map cell size 10, kill and death spots cell size 5 | `maps_wards` |
| `/reference` `fresh_picks` | Do series bring fresh picks later? | history | players with 20+ games: fresh picks in game 3 and later 619/3344 picks vs game 1 436/4545 (212 players); descriptive | `fresh_picks` |
| `/teams/{team}/history` | What did this team play, and what happened when two teams met? | history | no number: a record, not a forecast; `?opponent=` is the head-to-head, and its `record` equals `/matchup` `head_to_head.games` | - |
| `/teams/{team}/replay` | Would the board have named what this team took, step by step? | repeats | the draft lists' test: every step is the evaluation's own walk-forward step, and the replay's scored steps sum to `by_step` and to the `draft_lists` rows (`tests/integration/evaluate/test_replay.py`) | `draft_lists` |
| `/matchup` in `last-5`, `last-10`, `last-20` | What did the two teams do in their latest games? | as `/matchup` | the window holds the latest N games of both teams; windows under 10 games are marked `thin`: short windows lost to long ones in the 2026 sweeps (pools -3 to -33 points, ban lists best at 10 to 20) | - |

## Not built

- Series replay for games before July 2025: the settings were chosen on 2025 H2, so earlier games are not scored.
- One recency-weighting setting (C7, plain or decay20): it would double the stored habits answers; not built, no hold-out test run.
- Checkpoint forecasts for players: not built; trait lines and gd15 are context only.

## Removed

| Feature | When | Why | Numbers | Test |
| -- | -- | -- | -- | -- |
| `/matchup` `bans_aimed`, `/habits` `target_bans` | 2026-12-14 | Duplicate: `/matchup` `our_bans` and `their_bans` own the bans between two teams; the bans every opponent aimed at a team are `champions[].banned_against` of its `/habits`. | - | - |
| `/matchup` `preview.their_first_picks` | 2026-12-14 | Duplicate: the opponent's first picks are `first_picks` of its own `/habits`. | - | - |
| `/matchup` `mirror_bans` | 2026-12-14 | Duplicate: `our_bans` and `their_bans` list the same bans per team. | - | - |
| `/matchup` `head_to_head.by_game_number` | 2026-12-14 | No coach question: two or three games a cell; `side_by_game` stays for the opponent. | - | - |
| `/habits` `slots`, `phases` | 2026-12-14 | Duplicate for ban phase 1 and the first pick (`first_bans`, `first_picks`); no coach question for the other slots. | - | - |
| `/habits` `pick_order`, `blind`, `blind_champions`, `ban_phase1` | 2026-12-14 | No coach question. | - | - |
| Head-to-head `word` | 2026-12-14 | It is the rating again: earlier meetings add nothing beyond rating and side. The record stays. | - | research archive, not recomputed |
| Jungle first scuttle (`follow_up`) | 2026-12-14 | Does not repeat for a team or a jungler. | - | research archive, not recomputed |
| Jungle first lane visit | 2026-12-14 | Not served. The first test counted the end of the jungle clear, and with the boxes fixed nothing repeats. | - | research archive, not recomputed |
| Turret plates by lane (`plates`, `plates_lost`) | 2026-12-14 | Null in every framing; the 2026 feeds name plates on every tier. The outer-turret plates before 14:00 are served as one history line, `/economy` `outer_plates`. | - | research archive, not recomputed |

## Not built

Research notes of 2026-12-14 (held out on 2026 events, parameters set on 2025):

| Idea | Why not | Numbers | Test |
| -- | -- | -- | -- |
| Recent change marker (last 2 or 3 series against the event to date) | The event-to-date rate is enough: 2025 tuning put no weight on recent games for side after a loss, gd15 or dragon share; first-ban champions with the last 3 series blended in gain +0.0024 Brier [+0.0002, +0.0047] and fail the multiple-test correction, last 2 series +0.0013 [-0.0006, +0.0031] | 142 series | research archive, not recomputed |
| Pair reuse (a team's mid-jungle and bot-duo pairs) | A team repeats its own mid-jungle pair in 51/845 games; the league's most common pairs name the played pair more often than the team's own: mid-jungle top-5 51/845 vs 63/845 (-1.4 points [-3.5, +0.7]), top-10 84/845 vs 117/845 (-3.9 [-6.6, -1.4]); bot duo top-5 194/845 vs 239/845 (-5.3 [-8.6, -2.1]), top-10 262/845 vs 332/845 (-8.3 [-11.8, -4.8]). Do not build | 198 series | research archive, not recomputed |
| Team Fearless shift (a team's games 3-5 against game 1 beyond the league's) | Does not repeat: mean r 0.036 [-0.081, +0.166] over 17 team-transitions, 9 teams; a median of 3 to 3.5 games 3-5 per team-event. Skip | 9 teams | research archive, not recomputed |
| Head-to-head (`head_to_head`, `our_bans`, `their_bans`) as a forecast | Too few meetings to test: in 2026 the median pair met in 3 games (2 series), 100 pairs, 9 with 10+ games; all data: median 8 games (3 series), 197 pairs. Served as a plain record | - | research archive, not recomputed |
| League-wide Fearless shift by game number (a champion's games 3-5 minus game 1 presence) | Not built: it repeats league-wide (mean r 0.167 [+0.040, +0.312], 5 event pairs, 339 champion-pairs; 2025 r 0.280 over 7) but 5 held-out event pairs are too few units for a claim, and the shift needs a new answer field and a new test; a history line at most | 5 event pairs | research archive, not recomputed |

Earlier ideas:

| Idea | Why not | Numbers | Test |
| -- | -- | -- | -- |
| Draft win % | A draft adds nothing to rating plus side. | the `win_draft` test: +0.0007 Brier [-0.0010, +0.0023] | `win_draft` |
| Comfort-left predictor | Worse than rating alone. | - | research archive, not recomputed |
| Ban impact as a forecast | Wrong sign, and not visible even in the player's own lane. Served only as a history count per champion (`champions[].ban_impact`). | the `ban_impact` test: +0.5 points [-0.3, +1.3] | `ban_impact` |
| Jungle paths (first visit, first gank lane) | Nothing repeats in any unit once the camp boxes are fixed. | - | research archive, not recomputed |
