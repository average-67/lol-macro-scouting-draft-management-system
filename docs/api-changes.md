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

`ban_in_list`, `ban_names_gone`, `pick_in_list`, `pick_first`, `next_game_in_list`, `instead_in_list`, `win_gate`, `win_estimate`, `win_draft`, `ban_line`, `protect`, `after_win_red`, `gd15`, `cs15`, `vision`, `wards_cleared`, `dragon_share`, `outer_plates`, `control_wards`, `fresh_picks`, `maps_wards`, `lane_flag`, `ban_impact`, `proven_bans`, `player_pools`, `champion_habits`, `head_to_head`, `replay_next_action`, and the thirteen `trait_*`. `history_only` codes: `side_by_game`, `our_bans`, `their_bans`, `late_game`, `jungle_start`, `kill_maps`, `death_maps`, `match_history`, `last_games`, `first_takes`, `turrets`.

# Wave 0 step 4 (routes and filters)

| Route | Change |
| -- | -- |
| `GET /api/countries` | already gone (it became `GET /api/players` with the refactor); a team row and `/api/players` carry `country` |
| `GET /api/teams` | rows are `slug, name, games, country, region, colour, logo`. Gone: `tag`, `season`, `events`, `played` (now `games`), `ink`, `logo_dark`. `region` stays: the places rule of AGENTS.md |
| `GET /api/teams/{team}/replay` | now `GET /api/teams/{team}/replay/{series}`; the index (`?series` empty) is gone: list `/history` rows with `replay: true` |
| `GET /api/teams/{team}/filters` | `{window, games, seasons, events, patches, opponents}`, each list `[{value, games}]`. `events[].value` is the event slug (what `window` takes), `patches[].value` the patch (`16.14`), `opponents[].value` the team slug (was `team`, `played`). Gone: `windows`, `meta`, `unavailable`, `also`, `sides`, `slices`, `players`, `champions`, `roles`, `kind`, `first`, `last`, `seasons`/`events` on a patch. Send a patch range as `window="patches-<first>-<last>"` over two listed patches; no window gives the default as before |
| `GET /api/teams/{team}/sheet` | stays, the planner source: `players`, `first_bans`, `first_picks`, `our_bans`, `their_bans`, and new `flags` (the `/flags` rows of the window) |
| every team route | a filter query parameter the route does not take is 422 `invalid_request` with params `field` and `reason: filter_not_applicable` (it was ignored). Game filters (`window`, `opponent`, `game_number`, `side`, `patch`, `phase`) narrow games, row filters (`player`, `role`, `champion`) narrow rows. `habits` has no `opponent`: read the opponent's bans in `/matchup` |

Export version is unchanged (stored answers keep their shape; the replay index row is no longer written).

## Not changed yet (later steps)

`lift`, `shrunk`, `strength`, `band_as_*`, `ready`, `closes_when_ahead`, gold curves are still served. They go in the per-answer step.
