# Features

What the API serves, what it dropped and what it never built. Numbers are held out: a rule is set on earlier games (2025) and scored on later ones (2026). "Interval" is a 95% range from resampling whole series. Evidence codes are in [api-changes.md](api-changes.md): `repeats` (a held-out test passed), `history` (counted from the record, never a forecast), `estimated` (inferred, not read). The test key is the `tests[].key` in `/api/reference`; "-" means none.

## Served

| Endpoint, field | Coach question | Evidence | Held-out number | Test key |
| -- | -- | -- | -- | -- |
| `/draft/board`, `/preview` | Which bans and picks to list? | repeats | 2026 phase-1 ban list: 1692/2658 steps vs 1405/2658 for the league list and 1588/2658 before the phase-1 terms (how often other teams banned against the opponent, this team's earlier bans against it, its bans of the last games, Fearless bans used); phase-2 bans and picks unchanged ([evaluation.md](evaluation.md)) | - |
| `/players` pools | Which champions can this player play? | repeats | recall +15.6 points, precision +5.3 (games after 3+ this season) | - |
| `/draft/ledger` `next_game` | Which 10 champions per player are still likely for the next game? | repeats | 2026: 2014/2410 picks in the role's 10 vs 1748/2410 for the player's most-played open champions, +11.1 points [+8.5, +13.9]; assumes next game's lineup is the previous game's | `next_game` |
| `/draft/ledger` `comfort_left[].instead` | If a pool champion is banned or locked, what do they pick instead? | repeats | 2026: 2365/3792 picks in the 3 shown vs 2214/3792 for the league's 3 most picked open champions in the role, +4.0 points [+2.6, +5.2] | `instead` |
| `/draft/ledger` `comfort_left[].left`, `coverage` | How many open comfort picks does each player have? | history | a plain count of open pool champions with its league band; no test (the research ranking of the count against the flag, AUC 0.79 vs 0.70, is not reproduced here) | - |
| `/champions/{champion}/lanes` `stronger` | Which champion is stronger in lane at 15:00 than this one? | repeats | 2026: the flagged champion (250+ gold expected) led its lane at 15:00 in 138/210 meetings (66%; 95% range over series 59%-73%), 2025: 120/177; a coin is 50%; walk-forward, lane model refit before every scored game; the team-form baseline (118/216 in the research) is not recomputed | `lane_flag` |
| `/matchup` `win`, `/draft/board` `win` | What is each team's chance before the draft? | estimated | 2026, 393 games, walk-forward: Brier 0.2230 vs 0.2500 for 50% and 0.2486 for the side-only chance (gain over side-only +0.0118 to +0.0391 over series); favourites won 260/393; bands won 31/99 (under 30%), 32/127 (30-40), 70/167 (40-50), 97/167 (50-60), 95/127 (60-70), 68/99 (70+ ); draft terms (champion win rates) add -0.0010 to +0.0023 Brier, so `draft_adds` = history and no draft win % is served | `win_estimate`, `win_draft` |
| `/matchup` `strength` | How do the two records compare? | repeats | Brier 0.2274 vs 0.25 for a coin; favourites won 192/233 | `win_gate` |
| `/matchup` `head_to_head` (record, sides, picks) | What happened when they met? | history | no number: a record, not a forecast | - |
| `/matchup` `our_bans`, `their_bans` | Which bans did each aim at the other? | history | vs the team's season list: -2.7 points [-4.8, -0.8], 569/2869 vs 646/2869 | - |
| `/matchup` `side_by_game`, `empty_pools` | Which side and pick order does the opponent take per game, and whose pool can a ban empty? | history, repeats (pools) | pools: as `/players` pools | - |
| `/draft-habits` `champions`, `record`, `first_bans`, `first_picks` | Which champions to ban and which picks to expect? | history | no number: a record, not a forecast | - |
| `/sheet` | What to keep on the desk? | as the answers it puts together | no number of its own: players, draft-habits, fearless and matchup answers, nothing counted anew | - |
| `/draft-habits` `starts`, `after_loss`, `after_win` | Which side and pick order does it choose? | history | no repeat claimed | - |
| `/draft-habits` `champions[].ban_impact` | Does banning a player's champion lower their win rate? | history | per champion, the team's wins when it was in the lineup's pool and banned against them, beside when it was open (x/n each); league line: won 4556/8724 chances when banned against (52.2%), 25546/49382 when open (51.7%), +0.5 points [-0.3, +1.3] over series: no drop; not a forecast | `ban_impact` |
| `/draft-habits` `specials` | Which champions is it playing far more than the league this split? | history | within one event +0.020 [+0.010, +0.027] (40 team-champions); not carried to the next event | - |
| `/fearless` `champions` | How do its top champions go across games 1-5 of a series? | history | per-game split adds +0.0031 [-0.0004, +0.0078] within an event (2,105 games) | - |
| `/fearless` `proven_bans` | How much of its ban budget goes on the opponent's proven champions? | history | a plain count (bans on champions in the opponent lineup's decayed pool, x/n bans, against the league's); the share does not repeat: later half of each team's games, adjusted for earlier win share, +0.36 points [-1.30, +2.08] (1,664 team-games, 38/44 teams flagged) | `proven_bans` |
| `/economy` `gd15` | Are they ahead at 15:00? | repeats | +626 gold [+440, +834] | - |
| `/economy` `players` | Whose creep score stands out? | repeats when 0.5+ off the league, else history | r 0.43 over 387 player pairs | `macro_cs15` |
| `/economy` `outer_plates` | Do they take outer-turret plates early? | history | per game before 14:00, later half of each team's games against the league, adjusted for earlier win share: +0.06 plates [-0.01, +0.14] (1,664 team-games, 38/44 teams flagged, 368 series); the interval holds 0, so no forecast claim | `macro_outer_plates` |
| `/objectives` `dragon_share` | Who takes the dragons? | repeats | +5.33 [+3.81, +6.78] | - |
| `/objectives` `control_wards` | Do they ward the far half? | repeats | r 0.54 over 91 team pairs | `macro_control_wards` |
| `/objectives` `first_takes`, `first_turret`, `turrets`, `firsts` | Who gets first herald, grubs, dragon, first turret? | history | first dragon reverses in 2026: -0.0074 [-0.0135, -0.0014] | - |
| `/objectives` `jungle` start side | Which half does the jungler start on? | history | +1.94 points [-0.50, +4.40] | - |
| `/maps/kills`, `/maps/deaths` | Where do they win and lose fights? | history | deaths 3x3 cell +1.38 points [+0.22, +2.70] in 2026, partly team strength | - |
| `/maps/wards` | Where do they ward? | estimated | purchases repeat at +0.115 [+0.068, +0.160]; the inventory estimate +0.054 [0.000, +0.106]; inventory losses are missing from four early-2026 events | - |
| `/reference` `evaluation` (`win_gate`, `draft_lists`) | How often did the lists and the win gate hold? | repeats where the gain's interval is above 0 | per row, `gain` with `gain_low`, `gain_high` over the league list and `team_gain` over the team's own last 15 games: 2026 lists beat it by +4.8 to +23.8 points, every interval above 0 (phase-1 bans +11.9 [+9.7, +13.9], phase-1 picks +11.2 [+9.7, +12.9]) | `win_gate`, `draft_lists`, `draft_team_list` |
| `/reference` `forecast`, `streak_baseline` | How far off was the old forecast? | history | mean miss 0.64 over 2,000 player-games | `forecast`, `streak_baseline` |

## Removed

| Feature | When | Why | Numbers | Test |
| -- | -- | -- | -- | -- |
| `/matchup` `bans_aimed`, `/draft-habits` `target_bans` | 2026-12-14 | Duplicate: `/matchup` `our_bans` and `their_bans` own the bans between two teams; the bans every opponent aimed at a team are `champions[].banned_against` of its `/draft-habits`. | - | - |
| `/matchup` `preview.their_first_picks` | 2026-12-14 | Duplicate: the opponent's first picks are `first_picks` of its own `/draft-habits`. | - | - |
| `/matchup` `mirror_bans` | 2026-12-14 | Duplicate: `our_bans` and `their_bans` list the same bans per team. | - | - |
| `/matchup` `head_to_head.by_game_number` | 2026-12-14 | No coach question: two or three games a cell; `side_by_game` stays for the opponent. | - | - |
| `/draft-habits` `slots`, `phases` | 2026-12-14 | Duplicate for ban phase 1 and the first pick (`first_bans`, `first_picks`); no coach question for the other slots. | - | - |
| `/draft-habits` `pick_order`, `blind`, `blind_champions`, `ban_phase1` | 2026-12-14 | No coach question. | - | - |
| Head-to-head `word` | 2026-12-14 | It is the rating again: earlier meetings add nothing beyond rating and side. The record stays. | residual beyond rating 0.0000 over 344 games | research archive |
| Jungle first scuttle (`follow_up`) | 2026-12-14 | Does not repeat for a team or a jungler. | team -0.0070 [-0.0155, +0.0016]; jungler -0.0088 [-0.0171, -0.0001] | research archive |
| Jungle first lane visit | 2026-12-14 | Not served. The first test counted the end of the jungle clear, and with the boxes fixed nothing repeats. | team -0.0005 [-0.0022, +0.0013] | research archive |
| Turret plates by lane (`plates`, `plates_lost`) | 2026-12-14 | Null in every framing; the 2026 feeds name plates on every tier. The outer-turret plates before 14:00 are served as one history line, `/economy` `outer_plates`. | -0.0008 to +0.0001 | research archive |

## Not built

| Idea | Why not | Numbers | Test |
| -- | -- | -- | -- |
| Draft win % | A draft adds nothing to rating plus side. | gain over rating -0.0001 [-0.0003, +0.0000] | research archive |
| Comfort-left predictor | Worse than rating alone. | Brier 0.2230 vs 0.2193 (232 games) | research archive |
| Ban impact as a forecast | Wrong sign, and not visible even in the player's own lane. Served only as a history count per champion (`champions[].ban_impact`). | win +1.6 points [-0.1, +3.4]; lane gold +10 [-6, +25] | research archive |
| Jungle paths (first visit, first gank lane) | Nothing repeats in any unit once the camp boxes are fixed. | no measure passes the multiple-test correction | research archive |
