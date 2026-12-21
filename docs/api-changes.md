# API changes (v2, Wave 0 steps 1 to 3)

For the frontend owner. Export version 74. Route by route, old field to new field. Every number is now a share `{count, total}`, a plain measure (value in its own unit, beside `games`) or a count. No answer carries `scope`, `evidence`, `test`, `unit`, `low`, `high`, `thin`, `hidden` or `series_count` any more. Grey a share when `total` is under 8.

## Numbers everywhere

| Old | New |
| -- | -- |
| `{x, n, unit, low, high, thin}` (`Rate`) | `{count, total}` (`Share`) |
| `rate.x`, `rate.n` | `rate.count`, `rate.total` |
| `evidence`, `test` on a block | gone. A held-up call is a flag in `/flags`; how sure it is is its row in `/accuracy` |
| `scope {window, played, side, game_number, opponent, player, role, champion, patch}` | `window` and `games` at the top (the team's games in the window; side, game number and opponent do not cut it) |
| `Player.thin`, `WindowEntry.thin` | gone, compute from `total` / `played` |

## Routes

| Route | Change |
| -- | -- |
| `GET /api/reference` | gone. Use `GET /api/accuracy` |
| `GET /api/accuracy` | new: `rows[{kind, ours{count,total}, guess{count,total}, better, result}]`, `history_only[]`. `result` is `holds_up`, `record_only` or `too_few_games`. `ours` and `guess` are null where no hit count exists (too few games, or a test that is not a hit count). Old `evaluation`, `by_step`, `tests`, `notes` are gone (method numbers stay in `docs/evaluation.md`) |
| `GET /api/teams/{team}/protect` | gone. Folded into `/flags` as kind `protect` |
| `GET /api/teams/{team}/flags` | new shape `flags[{kind, subject, count, total, league{count,total}\|null, value\|null, league_value\|null}]`. Kinds are accuracy kinds: `ban_line`, `protect`, `after_win_red`, `gd15`, `vision`, `wards_cleared`, `trait_*`. Count kinds (ban_line, protect, after_win_red) use `count/total/league`; measure kinds (gd15, vision, wards_cleared, trait\_\*) use `value`, `league_value` and `count/total` = games with the measure of the games. Old `why`, `rate`, `threshold`, `series_count` and pick lines are gone (pick lines were history; see `/habits`) |
| `POST /draft/board` | pick `options` (`StepOptions`) gain `after_pick[{champion, count, total}]` and `after_action[...]`: up to 5 names the team picked in its current event right after the enemy's last pick was the one now, and after the previous draft action was the one now, filled with the league's and the team's usual picks; `count` of `total` games of that spot. They sit beside `options`, never reordering it. Export version 76, table `pick_reply` |
| `/players` | `played`, `champions[].games`, `.won`, `traits[].played` are shares; `thin`, `evidence`, `test` gone |
| `/habits` | `games` gone (read `record.games.total`; `games` at the top is now the window's team games); `champions[]` and `first_bans`/`first_picks` lose `previous` and `held`; `after_win`/`after_loss`/`starts` lose `evidence` and `test` (the red-after-win call is the `after_win_red` flag) |
| `/objectives` | every `Rate` is a share; `blue_wins` loses `series_count` and `verdict`; `dragon_share`, `vision`, `wards_cleared` are plain `MacroLine`s |
| `/economy` | `gd15`, `outer_plates`, `players[]` lose `evidence` and `test`; `gd15` is a `MacroLine` |
| `/maps/{kind}` | loses `evidence` and `test`; `games` is the window's team games |
| `/matchup` | `strength`, `head_to_head`, `win` lose `evidence` and `test`; `win.draft_adds` gone; shares as above |
| `/sheet` | same as its parts |
| `/history` | `record`, `series_record`, `matches[].score` are shares; no `evidence`; `scope` gone (`window`, `games`) |
| `/replay` | `hit`, `running` are shares; no `evidence`, `test` |
| `/filters` | `scope` gone (`window`, `games` at the top); `windows[].thin` gone; its other fields are unchanged until the small `/filters` step |
| `POST /draft/board`, `/draft/fearless`, `GET /forecast`, `/champions/{c}/lane-counters` | every `rate`, `met`, `open`, `team`, `league` is a share; `Option`, `NextGame`, `StressRow`, `LaneCounters` lose `evidence` and `test` |

## Accuracy kinds

`ban_in_list`, `ban_names_gone`, `pick_in_list`, `pick_first`, `pick_reply`, `ban_shield`, `next_game_in_list`, `instead_in_list`, `win_gate`, `win_estimate`, `win_draft`, `ban_line`, `protect`, `after_win_red`, `gd15`, `cs15`, `vision`, `wards_cleared`, `dragon_share`, `outer_plates`, `control_wards`, `fresh_picks`, `maps_wards`, `lane_flag`, `ban_impact`, `proven_bans`, `player_pools`, `champion_habits`, `head_to_head`, `replay_next_action`, and the thirteen `trait_*`. `history_only` codes: `side_by_game`, `our_bans`, `their_bans`, `late_game`, `jungle_start`, `kill_maps`, `death_maps`, `match_history`, `last_games`, `first_takes`, `turrets`.

`ban_in_list`, `ban_names_gone`, `pick_in_list`, `pick_first`, `next_game_in_list`, `instead_in_list`, `win_gate`, `win_estimate`, `win_draft`, `ban_line`, `protect`, `after_win_red`, `gd15`, `cs15`, `vision`, `wards_cleared`, `dragon_share`, `outer_plates`, `control_wards`, `fresh_picks`, `maps_wards`, `lane_flag`, `ban_impact`, `proven_bans`, `player_pools`, `champion_habits`, `head_to_head`, `replay_next_action`, and the thirteen `trait_*`. `history_only` codes: `side_by_game`, `our_bans`, `their_bans`, `jungle_start`, `kill_maps`, `death_maps`, `match_history`, `last_games`, `first_takes`, `turrets`.

# Wave 0 step 4 (routes and filters)

| Route | Change |
| -- | -- |
| `GET /api/countries` | already gone (it became `GET /api/players` with the refactor); a team row and `/api/players` carry `country` |
| `GET /api/teams` | rows are `slug, name, games, country, region, colour, logo`. Gone: `tag`, `season`, `events`, `played` (now `games`), `ink`, `logo_dark`. `region` stays: the places rule of AGENTS.md |
| `GET /api/teams/{team}/replay` | now `GET /api/teams/{team}/replay/{series}`; the index (`?series` empty) is gone: list `/history` rows with `replay: true` |
| `GET /api/teams/{team}/filters` | `{window, games, seasons, events, patches, leagues, markers, opponents}`, each list `[{value, games}]`. `events[].value` is the event slug (what `window` takes), `patches[].value` the patch (`16.14`), `leagues[].value` the league name as in `/champions/presence?league=`, `markers[{kind patch/roster, date_key, value}]` the day of the first game after a patch change (value the patch) or a new player (value the name), `opponents[].value` the team slug (was `team`, `played`). Gone: `windows`, `meta`, `unavailable`, `also`, `sides`, `slices`, `players`, `champions`, `roles`, `kind`, `first`, `last`, `seasons`/`events` on a patch. Send a patch range as `window="patches-<first>-<last>"` over two listed patches; no window gives the default as before |
| `GET /api/teams/{team}/sheet` | stays, the planner source: `players`, `first_bans`, `first_picks`, `our_bans`, `their_bans`, and new `flags` (the `/flags` rows of the window) |
| every team route | a filter query parameter the route does not take is 422 `invalid_request` with params `field` and `reason: filter_not_applicable` (it was ignored). Game filters (`window`, `opponent`, `game_number`, `side`, `patch`, `phase`) narrow games, row filters (`player`, `role`, `champion`) narrow rows. `habits` has no `opponent`: read the opponent's bans in `/matchup` |

Export version is unchanged (stored answers keep their shape; the replay index row is no longer written).

## Not changed yet (later steps)

`/countries`, `/sheet` keep their routes; `/filters` keeps `windows`, `unavailable`, `meta`, `also`, `ranges`; `lift`, `shrunk`, `strength`, `band_as_*`, `ready`, `closes_when_ahead`, gold curves are still served. They go in the route and per-answer steps.

## Per-answer diet (Wave 0 step 5, export version 76)

Field by field against "which coach question does it answer". Same route names; fields below are gone or renamed.

| Route | Gone | Renamed or new |
| -- | -- | -- |
| `/habits` | `champions[]`: `lift`, `shrunk`, `picked_against`, `played_by`, `roles`; the order by `shrunk` | `champions[]` come most games first (ties by name), and only champions the team picked, banned or had banned against it; `ban_impact` rows kept, with `code: "no_clear_drop"` (a record: across the league, banning a pool champion showed no clear drop) |
| `/players` | `career`, `kept`, `stale`, `tags`, `champions[].pool` | `rookie` and `before` stay; `event` is still null with `player`, `role` or `champion` |
| `/matchup` | `win.band_as_blue`, `win.band_as_red`, `win.ready`; the word `clear_edge` | `win` is `{blue, red, records}`: `blue`, `red` are the chance in percent (integers, were `as_blue`, `as_red` as 0..1); `strength.word` is `edge`, `close` or `none`; `empty_pools[].pool[].pool` gone |
| `/draft/board`, `/forecast`, `/draft/fearless` | `Option.sure`; the `lane_edge` reason with `edge_gold` and `n` (the board's `lanes` carry lane gold); `streak_ended` | `Option` gains `count` and `total` (the rate of its first counted reason, so a row reads "x of n"); `win` as in `/matchup` |
| `/objectives` | `firsts`, `blue_wins`, `late_game`, `competition`, `season`; the `MacroLine` fields `shrunk`, `league_games` | `dragon_share` is `{dragons {count,total}, league {count,total}}`; `vision` is `{vision_per_min, league_vision_per_min, games}`; `wards_cleared` is `{wards_cleared_per_min, league_wards_cleared_per_min, games}`; `control_wards` is `{buys_per_min, league_buys_per_min, games, placed}` |
| `/economy` | `gold` (the gold curve), `closes_when_ahead`, `gd15.trend`, `shrunk`, `league_games`, `players[].line`, `players[].league` | `gd15` is `{gold_at_15, ahead_in {count,total}, games}`; `roles[].gd15` is `gold_diff_15`; `outer_plates` is `{plates_per_game, league_plates_per_game, games}`; `players[]` carry `cs_per_min_15`, `league_cs_per_min_15` |
| `/flags` | none | the `gd15` flag is still raised from the 10-game, 500-gold rule, computed from `gold_at_15` and `games` |

Not changed: the 13 player `traits` (each has an accuracy row), `Why.rate`, `lanes` on the board.

`lift`, `shrunk`, `strength`, `band_as_*`, `ready`, `closes_when_ahead`, gold curves are still served. They go in the per-answer step.

## Golden M9 (gold ladder, first-take clocks, Control Ward buys)

| Route | Change |
| -- | -- |
| `/economy` | new `ladder[{minute, gold_diff, league_gold_diff, games}]` (minutes 5 to 30 in steps of 5; `gold_diff` null under 2 games); `control_wards {buys_per_min, league_buys_per_min, games}` moved here from `/objectives` (`placed` is gone). Both are empty or null with `player` or `role` |
| `/objectives` | `control_wards` gone; `first_takes[]` gain `clock` and `league_clock` (median seconds when the team took it first, null under 2) |

Needs a re-ingest: the old build database has no `team_checkpoints` or `objective_takes`.

## Golden S3 and S6 (early plan, first epic by 9:00, jungle first clears)

| Route | Change |
| -- | -- |
| `/history` | each game gains `early[{first, before {count,total}, happened}]` for herald, dragon, grubs: the team's first-take rate over its last 10 games before this one in the window, and this game (a record; empty without a team row) |
| `/objectives` | new `first_epic_by_9 {took, league}` (games with a herald, grubs or dragon by 9:00, GRID games with objective times only) and `first_clears[{champion, games, median_s}]` (first scuttle or grub kill per jungle champion; null under 2 games). Both records: the research rows (X-V8 not held, ML-1747 an error test of a different rule) get no `/accuracy` row |

Needs a re-ingest for `first_clears` and `first_epic_by_9` (reads `objective_takes`).

## Golden S5 and S7 (vision before objectives, lane order)

| Route | Change |
| -- | -- |
| `/objectives` | new `vision_before[{objective, with_ward {count,total}, games_with_data, no_data_games}]` for dragon, baron, atakhan, grubs, tower: takes with a Control Ward placed by the team in the zone in the 90 s before. A record, no `/accuracy` row. Games of 2026-01 to 2026-06 are left out (`no_data_games`) |
| `/draft/board`, `/forecast`, `/draft/fearless` | `lanes[]` gain `rank` (1 = matchup with the largest `edge_gold` for the first team) |

`/players` traits already carry `rank` and `ranked` per role (incl. `gold_diff_15`); no change. Needs a re-ingest for `control_wards` and `objective_takes` rows.

## Golden: tower zone

| Endpoint | Change |
| -- | -- |
| `/objectives` | `vision_before` for `tower`: the zone is now a circle (radius 0.08 of the map view) around the exact tower taken, by lane and tier, not the whole lane. Same fields; counts shift down |

## Golden: pipeline speed and scope

- `GET /api/teams` lists only the teams with pages: those that played a game of `LOL_DRAFT_PAGE_LEAGUES` since `LOL_DRAFT_SINCE`, and every team that played Cloud9 in that time. Before, every team of the build was listed. Matchups are written for these teams on both sides.
- `LOL_DRAFT_SINCE` drops older games from every answer and from the evaluation; `LOL_DRAFT_QUICK=1` is the short preset. No field changed; `EXPORT_VERSION` is not bumped.
- Faster, same output: the evaluation builds each draft list order once a day, the repeat tests sort once, and the export weighs its tasks without making every key.

## Golden: no tower row in vision before

| Route | Change |
| -- | -- |
| `/objectives` | `vision_before` drops `tower`: with a circle around the exact tower taken, only 334 of 12,793 tower takes (2.6%) had a Control Ward near it in the 90 s before, so the row said nothing. Dragon, baron, atakhan and grubs stay. |

## Golden: draft term in win chance

| Route | Change |
| -- | -- |
| `/draft/board` | `win.steps[]` and `win` (`blue`, `red`) now move with the picks made so far: the rating-and-side chance with the gap of the two drafts' champion strengths added to its logit, weighted by the `win_draft` test's fitted weight (champion strength = win rate shrunk toward 50% with 67 games, from every game before the export). `win.draft_change` is `{games, used, gain}`: the test's games, whether the term is used (weight not 0) and its Brier gain over rating and side. `none_seen` is gone |
| `/accuracy`, `/reference` | `win_draft` is now `repeats` (gain +0.0014 [+0.0004, +0.0024] over 5,601 games of 2026); its test row carries `weight` |
| `/matchup` | `win` unchanged (before any pick) |

Needs a new evaluation (`EVALUATION_VERSION` 25) and an export (new app tables `champion_record`; `rating_fit` gains `weight`, `games`, `gain`; `EXPORT_VERSION` to bump).

## Export version 83: no last-N windows

`last-5`, `last-10` and `last-20` are gone. `WindowKind` loses `last`, `/filters` no longer lists them, and `window=last-10` answers like any unknown window (404 `window_not_found`). The export no longer reads or stores them.

## In-game detail counts GRID games only (export version 84)

- `/objectives`, `/economy` and `/maps/{kind}` count only games with in-game detail (GRID) in their shares, means and `games`; result-only Open Access games no longer sit in the denominators (before: a team with 160 detail games and 71 result-only games read "83/231" for the first herald, now "83/160"). `/players` `traits[].played`, the jungle start and the early goals of `/history` follow the same rule. Results, draft, picks and bans, history records, ratings and win chance keep every game.
- New 404 code `no_round_detail` (`params`: `team`, `window`, `feature`, and the cut that was asked): the team has games in the window and none with in-game detail. Raised by `/objectives`, `/economy` and `/maps/{kind}`. The client says: "No in-game detail in this window: these games come from result-only data. Pick an earlier window."
- Needs a re-export (`EXPORT_VERSION` 84) and a new evaluation: the detail tests (`gd15`, vision, wards cleared, control wards, plates, first takes, dragon share, traits, CS) score games with detail only; the `proven_bans` test keeps every game.
- `/objectives`, `/economy` and `/maps/{kind}` with no `window` answer for `all` (the games in scope), not the meta window; the other team routes keep the meta window. The pages pass `defaultWindow="all"` to the filters.

## Export version 85: map games and the Atakhan zone

| Route | Change |
| -- | -- |
| `/maps/{kind}` | new `team_games`: the team's games with in-game detail (GRID only), the count the layer divides by. `games` is now only the window's header count (all sources, as on every team answer); before, the export's own detail count was replaced by the header count, so the per-game rates and the "in N games" captions read too low when result-only games sat in the window (174 games against 142 with detail for Cloud9, all games) |
| `/objectives` | `vision_before` for `atakhan`: the zone is both river pits (baron and dragon), not the baron pit alone. Of 410 Atakhan takes with placement data, 176 had a Control Ward in the baron pit only, 89 in the dragon pit only and 21 in both; with the baron pit alone the share read 48.0% (197/410), with both 69.8% (286/410) |

Needs a re-export (`EXPORT_VERSION` 85).
