# Features

What the API serves, what it dropped and what it never built. Numbers are held out: a rule is set on earlier games (2025) and scored on later ones (2026). "Interval" is a 95% range from resampling whole series. Evidence codes are in [api-changes.md](api-changes.md): `repeats` (a held-out test passed), `history` (counted from the record, never a forecast), `estimated` (inferred, not read). The test key is the `tests[].key` in `/api/reference`; "-" means none. Every number here is in [evaluation.md](evaluation.md) (written by `lol-draft evaluate`) or comes from the code; a feature with no number says so.

## Served

| Endpoint, field | Coach question | Evidence | Held-out number | Test key |
| -- | -- | -- | -- | -- |
| `/draft/board`, `/forecast` | Which bans and picks to list? | repeats | 2026 phase-1 ban list: 1693/2658 steps vs 1405/2658 for the league list (the lists add how often other teams banned against the opponent, this team's earlier bans against it, its bans of the last games, Fearless bans used); phase-2 bans and picks: [evaluation.md](evaluation.md) | `draft_lists` |
| `/players` pools | Which champions can this player play? | history | no number: a decayed count of the player's games (as of the data cut); its research recall and precision are not recomputed | - |
| `/draft/fearless` `next_game` | Which 10 champions per player are still likely for the next game? | repeats | 2026: 2014/2410 picks in the role's 10 vs 1748/2410 for the player's most-played open champions, +11.1 points [+8.5, +13.9]; assumes next game's lineup is the previous game's | `next_game` |
| `/draft/fearless` `comfort_left[].instead` | If a pool champion is banned or locked, what do they pick instead? | repeats | 2026: 2365/3792 picks in the 3 shown vs 2214/3792 for the league's 3 most picked open champions in the role, +4.0 points [+2.6, +5.2] | `instead` |
| `/draft/fearless` `comfort_left[].left`, `coverage` | How many open comfort picks does each player have? | history | a plain count of open pool champions; no test, no league number | - |
| `/champions/{champion}/lane-counters` `stronger` | Which champion is stronger in lane at 15:00 than this one? | repeats | 2026: the flagged champion (250+ gold expected) led its lane at 15:00 in 138/210 meetings (66%; 95% range over series 59%-73%); a coin is 50%; walk-forward, lane model refit before every scored game | `lane_flag` |
| `/matchup` `win`, `/draft/board` `win` | What is each team's chance before the draft? | estimated | 2026, 393 games, walk-forward: Brier 0.2230 vs 0.2486 for the side-only chance (gain +0.0256 [+0.0118, +0.0391] over series); favourites won 260/393; draft terms (champion win rates) add -0.0010 to +0.0023 Brier (0.2223 against 0.2230), so `draft_adds` = history and no draft win % is served; calibration bands are in the test | `win_estimate`, `win_draft` |
| `/matchup` `strength` | How do the two records compare? | the word only | no evidence claimed; the record-against-record-plus-draft hit counts are `win_gate` rows in `/reference` `evaluation`, computed at export, not by `evaluate` | `win_gate` |
| `/matchup` `head_to_head` (record, sides, picks) | What happened when they met? | history | no number: a record, not a forecast | - |
| `/matchup` `our_bans`, `their_bans` | Which bans did each aim at the other? | history | a plain count (x/n games against this opponent) beside the same team's bans against its other opponents (`elsewhere`); no test | - |
| `/matchup` `side_by_game`, `empty_pools` | Which side and pick order does the opponent take per game, and whose pool can a ban empty? | history, repeats (pools) | pools: as `/players` pools | - |
| `/habits` `champions`, `record`, `first_bans`, `first_picks` | Which champions to ban and which picks to expect? | history | no number: a record, not a forecast | - |
| `/sheet` | What to keep on the desk? | as the answers it puts together | no number of its own: players, draft-habits, fearless and matchup answers, nothing counted anew | - |
| `/habits` `starts`, `after_loss`, `after_win` | Which side and pick order does it choose? | history | no repeat claimed | - |
| `/habits` `champions[].ban_impact` | Does banning a player's champion lower their win rate? | history | per champion, the team's wins when it was in the lineup's pool and banned against them, beside when it was open (x/n each); league line: won 4556/8724 chances when banned against (52.2%), 25546/49382 when open (51.7%), +0.5 points [-0.3, +1.3] over series: no drop; not a forecast | `ban_impact` |
| `/habits` `specials` | Which champions is it playing far more than the league this split? | history | a plain count; no test | - |
| `/habits` `fearless.champions` | How do its top champions go across games 1-5 of a series? | history | a plain count per game number; no test | - |
| `/habits` `fearless.proven_bans` | How much of its ban budget goes on the opponent's proven champions? | history | a plain count (bans on champions in the opponent lineup's decayed pool, x/n bans, against the league's); the share does not repeat: later half of each team's games, adjusted for earlier win share, +0.36 points [-1.30, +2.08] (1,664 team-games, 38/44 teams flagged) | `proven_bans` |
| `/economy` `gd15` | Are they ahead at 15:00? | repeats | later half of each team's games, adjusted for earlier win share: +415 gold [+128, +711] (458 team-games, 10/44 teams flagged, 165 series) | `macro_gd15` |
| `/economy` `players` | Whose creep score stands out? | untested when 0.5+ off the league, else history | the gated claim flagged 1/328 players, 13 later player-games: too few to say; the ungated line repeats ([evaluation.md](evaluation.md), `cs_15_line`) | `macro_cs15` |
| `/economy` `outer_plates` | Do they take outer-turret plates early? | history | per game before 14:00, later half of each team's games against the league, adjusted for earlier win share: +0.06 plates [-0.01, +0.14] (1,664 team-games, 38/44 teams flagged, 368 series); the interval holds 0, so no forecast claim | `macro_outer_plates` |
| `/objectives` `dragon_share` | Who takes the dragons? | repeats | later half, adjusted for earlier win share: +2.72 points [+0.83, +4.69] (1,629 team-games, 37/44 teams flagged, 362 series) | `macro_dragon_share` |
| `/objectives` `control_wards` | Do they ward the far half? | estimated | read off item events, later half, adjusted for earlier win share: +1.34 points [+0.13, +2.58] (1,664 team-games, 38/44 teams flagged, 368 series) | `macro_control_wards` |
| `/objectives` `vision`, `wards_cleared` | Do they out-vision the league? | repeats | later half, adjusted for earlier win share: vision +0.06 score per minute [+0.00, +0.13], wards cleared +0.06 per minute [+0.04, +0.08] (1,664 team-games, 38/44 teams flagged) | `macro_vision`, `macro_wards_cleared` |
| `/objectives` `first_takes`, `first_turret`, `turrets`, `firsts` | Who gets first herald, grubs, dragon, first turret? | history | no repeat claimed; the repeat table in [evaluation.md](evaluation.md) (`first_turret`, `first_herald`, `first_dragon`, `first_grubs`) tests each: first dragon +1.73 points [-1.10, +4.63], first grubs -0.06 [-2.65, +2.46], no repeat shown | - |
| `/objectives` `jungle` start side | Which half does the jungler start on? | history | +1.94 points [-0.50, +4.40] | - |
| `/maps/kills`, `/maps/deaths` | Where do they win and lose fights? | history | no number: counts per cell, not recomputed by `evaluate` | - |
| `/maps/wards` | Where do they ward? | estimated | no number: an inventory estimate (the data has no ward events), not recomputed by `evaluate` | - |
| `/reference` `evaluation` (`win_gate`, `draft_lists`) | How often did the lists and the win gate hold? | repeats where the gain's interval is above 0 | per row, `gain` with `gain_low`, `gain_high` over the league list and `team_gain` over the team's own last 15 games: 2026 lists beat it by +4.8 to +23.8 points, every interval above 0 (phase-1 bans +11.9 [+9.7, +13.9], phase-1 picks +11.2 [+9.7, +12.9]) | `win_gate`, `draft_lists`, `draft_team_list` |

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

| Idea | Why not | Numbers | Test |
| -- | -- | -- | -- |
| Draft win % | A draft adds nothing to rating plus side. | the `win_draft` test: +0.0007 Brier [-0.0010, +0.0023] | `win_draft` |
| Comfort-left predictor | Worse than rating alone. | - | research archive, not recomputed |
| Ban impact as a forecast | Wrong sign, and not visible even in the player's own lane. Served only as a history count per champion (`champions[].ban_impact`). | the `ban_impact` test: +0.5 points [-0.3, +1.3] | `ban_impact` |
| Jungle paths (first visit, first gank lane) | Nothing repeats in any unit once the camp boxes are fixed. | - | research archive, not recomputed |
