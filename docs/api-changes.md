# API changes: team logos and countries

| Where | Old | New |
| -- | -- | -- |
| `/api/teams` `TeamEntry` | none | `country`, `region`, `colour`, `ink` (Liquipedia, CC BY-SA 3.0), `logo`, `logo_dark` (paths under `/logos`, null without a file) |
| `GET /api/countries` | none | `CountriesOut`: `source`, `fetched`, `players` (handle -> country code; Russia and Belarus left out) |
| `GET /logos/<file>` | none | the host's logo folder (`LOL_DRAFT_LOGOS`), outside git |

# API changes: history, replay, window dates, last-N matchups (EXPORT_VERSION 68)

| Where | Old | New |
| -- | -- | -- |
| `GET /api/teams/{team}/history` | none | series newest first with date, opponent, score and games (side, result, picks and bans of both teams); `?opponent=`, `?champion=`, `?patch=`, `?window=` (default `all`); `record` and `series_record` count the listed games; `evidence` history |
| `GET /api/teams/{team}/replay` | none | `?series=<key>`: the team's steps of one series, the board's five names against what it took, a running `Rate`; without `series`, the index; evidence from the `draft_lists` test |
| series key | none | `date-team-team` (first game's date, both slugs alphabetical, `-2` on a repeat the same day); never a GRID ID |
| window entries (`seasons`, `events`, `windows`, `unavailable`, `meta`) | `value`, `played`, `kind` | add `first`, `last` (dates) and `thin` (under 10 games) |
| `/matchup`, `/sheet`, `?opponent=` in `last-5`, `last-10`, `last-20` | 422 `invalid_opponent` reason `last_window` | 200: the latest N games of both teams; `last_window` removed from `OpponentReason`; `/filters` lists `opponents` for a last-N window |
| `scope` | `window`, `played`, `side`, `game_number`, `opponent`, `player`, `role`, `champion` | adds `patch` (null except in history) |
| answers table | slices `game:`, `side:`, `phase:` | adds `series:<key>` (replay) |
| `lol-draft mcp` | none | stdio MCP server, one tool per read endpoint over a running `serve` |

Evaluation cache version 23: the evaluation also keeps every scored draft step for the replay (never part of `/reference`).

# API changes: privacy-only data rules dropped (EXPORT_VERSION 65)

| Where | Old | New |
| -- | -- | -- |
| every `Rate` | `hidden` flag, game samples | `hidden` removed; a one-game record is served with the thin mark |
| one-game rule, remainders, `suppressed` table, `below_privacy_floor`, map `MIN_CELL`, held-back last-N windows | applied at export | removed; groups are served at any size, statistical floors stay (`MIN_COUNT`, `MIN_MEAN`, `MIN_RANGE_GAMES`, `THIN_GAMES` 8) |
| `/matchup` `strength` | null under 2 games | null only when the teams never met |
| count fields named `games` in catalog and windows | `games` | `played` |
| leak scan | one-game, remainder and per-game checks | forbidden columns, IDs and UUIDs, grid 20; `Evidence` exemption for served rows |

Merged from main at version 28 into the feature branch at 65. Evaluation cache version 20.

# API changes: three held-out passes served as evidence (EXPORT_VERSION 64)

| Where | Old | New |
| -- | -- | -- |
| `/matchup`, `/sheet` `strength` | `Out`: no evidence | `Claimed`: `evidence` is `repeats` for `clear_edge`, `history` for `close` and `none`; `test` is `win_gate` |
| `/habits`, `/sheet` `after_win`, `after_loss` (`SideChoice`) | `Out`: no evidence | `Claimed`: `evidence` is for `red` alone: `repeats` after a win (`test` `after_win_red`), `history` after a loss; `first_pick` and the `combos` stay `history` |
| `/maps/wards` | `evidence` estimated, `test` null | `test` is `maps_wards` (evidence stays `estimated`) |
| `/reference` `tests[]` | `win_gate` computed at export from the evaluation rows | `win_gate` is recomputed by `lol-draft evaluate` (walk-forward, favourite against blue side); new keys `after_win_red` (Brier gain over the league rate) and `maps_wards` (correlation of a team's ward-map departure across consecutive events, in `value` with `pairs` and `teams`) |
| `/reference` `evaluation[]` | held `win_gate` rows | no `win_gate` rows; `EvalKind.win_gate` removed |
| `TestStatistic.correlation` | rank correlation | correlation |

The export refuses an evaluation whose three tests say other evidence than the answers do. Evaluation cache version 19.

# API changes: per-player test hits counted in players (EXPORT_VERSION 58)

| Where | Old | New |
| -- | -- | -- |
| `/reference` `tests[].hit.unit` for player claims (`macro_cs15`) | `teams` | `players` (new `Unit.players`) |

# API changes: no hard-coded research numbers, evidence per claim (EXPORT_VERSION 57)

| Where | Old | New |
| -- | -- | -- |
| `/reference` `league_facts`, `LeagueFact`, `FactCode` | nine league facts measured once | removed: none is recomputed by `lol-draft evaluate` |
| `/reference` `tests[]` keys `forecast`, `streak_baseline` | constants (mean miss 0.64 over 2000; 584/728 against 490/728) | removed |
| `/reference` `tests[]` keys `macro_cs15`, `macro_gd15`, `macro_dragon_share`, `macro_vision`, `macro_wards_cleared` | `macro_cs15` was a constant (r 0.43, 387 pairs) | new or recomputed: the repeat rows of `evaluate`, judged like `macro_control_wards`; `draft_team_list` is read from the rows' `team_gain` |
| `/economy` `players[].evidence` | `repeats` when 0.5+ off the league | what `macro_cs15` found: `untested` (the gated claim has too few later games), else `history` |
| `/economy` `gd15`, `/objectives` `dragon_share`, `vision`, `wards_cleared` | `MacroLine` | `TestedLine`: the same fields plus `evidence`, `test` (`macro_gd15`, `macro_dragon_share`, `macro_vision`, `macro_wards_cleared`) |
| `/draft/fearless` `comfort_left[].band`, `streak_ended[].baseline`, `new_on_stage[].league`; `/matchup` `empty_pools[].band` | league counts typed in the code | removed |
| `/matchup`, `/sheet` `our_bans[]`, `their_bans[]` `league` | the team's own bans against its other opponents, named `league` | `elsewhere` (same count); `league` means every other team everywhere else |
| `scope` | `window`, `played`, `side`, `game_number`, `opponent` | adds `player`, `role`, `champion` (null unless the cut was sent; `/players`, `/economy`) |
| `PoolChampion.pool` (`/players`, `/matchup` `empty_pools[].pool`; the field is new on this branch) | described as of the player's earlier games | described as of the data cut, on any team, not the window's end |
| `SuggestionAction` | `ban`, `pick` | `ban` (`pick` was never served); `DraftKind` removed |
| `/matchup` description | ended "No win chance." | states `win` and `draft_adds` |

Export: a database whose evaluation lacks a served test, or says other evidence than the answers do, is refused with the test named. `team_recent.share` (app table, not served) is rounded to two decimals so the exact decayed share does not give a game's ban order.

# API changes: a cut page has no uncut number (EXPORT_VERSION 56)

| Where | Old | New |
| -- | -- | -- |
| `/players` with `player`, `role` or `champion` | `kept`, `event`, `stale` as the team's | `kept: null`, `event: null`, `stale: null` (`event` and `stale` are nullable) |
| `/economy` with `player` or `role` | `gd15`, `gold`, `closes_when_ahead`, `outer_plates` whole | all four `null` (nullable); `roles` and `players` are the cut rows |

Without a cut the fields are as before. Export: equal rates and names are one object while the answers are held, the answer rows are freed after the write, and DuckDB connections of the export workers, `export` and `evaluate` are capped at 1 GB; no stored answer changes.

# API changes: combo records settle again after the cell pass (EXPORT_VERSION 55)

No field changes. The export hides the `league_won` record of the combos in two 2025 league windows (`lck-split-2-2025`, `lta-south-split-1-2025`) whose parts left one game after the cell pass; the leak scan flagged them. Export log lines now show the peak memory per phase.

# API changes: filters in one shape, row cuts (EXPORT_VERSION 54)

| Where | Old | New |
| -- | -- | -- |
| `/filters` `sides` | `[{side, played}]` | `[{value, played}]`, listed only when objectives and economy answer for it too (so one list serves every route with `side`) |
| `/filters` `game_numbers` | `[{game_number, played}]` | `slices`: `[{value, played}]`, the games of the series (`game_number` on `/players`, `/habits`) |
| `/filters` `macro_sides` | `[{side, played}]` | removed; `sides` covers it |
| `/filters` | none | `players`, `champions`, `roles`: `[{value, played}]`, 2 or more games |
| `/players` | window, game_number, side | adds `player`, `role`, `champion`: only those rows (a player without the champion is left out; `kept`, `event`, `stale` stay the team's) |
| `/economy` | window, side | adds `player`, `role`: `roles` and `players` rows cut; `gd15`, `gold`, `closes_when_ahead`, `outer_plates` stay team-level and whole |

A value nobody played gives empty lists, never an error. One default window on every team route: the meta window of `/filters`, else the latest season (was already so; objectives, economy and maps do not differ).

Not added, and why: `side` on `/maps/{kind}` (a stored side slice triples the map answers, about 10 MB, and each needs its own privacy remainder; the layers are normalised to the team's view); `game_number` on objectives, economy and maps (no stored slices, no new ones); `opponent` outside `/matchup`, `/sheet`, `/forecast` (nothing stored per opponent); `player`/`champion` on maps (the spots do not carry the player). `phase` on `/maps/{kind}` stays (`laning`, `mid`, `late`).

# API changes: shrunk champion shares (EXPORT_VERSION 53)

| Where | Old | New |
| -- | -- | -- |
| `/habits` `champions[]` | `picked`, `league`, `lift`, ... | adds `shrunk`: the picked share pulled toward the league's share with 80 pseudo-games (an estimate, test `champion_shrink`); `picked` stays the count, `lift` stays |
| `/habits` `champions[]` order | furthest `lift` first | furthest `shrunk` minus the league's share first (a share over few games does not lead) |
| `/api/reference` `tests[]` | no key | `champion_shrink` (`statistic` `brier_gain`, `value`, `low`, `high`, `baseline` raw Brier, `score` shrunk Brier, `games` forecasts, `clusters` series, `season`); `evidence` `estimated` when the interval is above 0 |

Held out: k = 80 chosen on the 2025 games, scored on 2026 (walk-forward inside each season, a champion's pick in a team's next game): Brier 0.0692 raw against 0.0666 shrunk, gain +0.00256 [+0.00211, +0.00307] over 140 series. Not built: shrunk `Combo`, `SideChoice` and `first_bans` shares (the same rule was not scored on them).

# API changes: control wards are an estimate with a test (EXPORT_VERSION 52)

| Where | Old | New |
| -- | -- | -- |
| `/objectives` `control_wards` | `MacroLine` (`team`, `league`, `league_games`, `shrunk`, `games`, `trend`) | the same fields plus `evidence` (`estimated` when the repeat test passes, `history` when it does not) and `test` (`macro_control_wards`), and `placed`: x = control wards placed past the halfway line, n = control wards placed, unit `wards` |
| `/api/reference` `tests[]` `macro_control_wards` | fixed `values.r`, `values.pairs` | recomputed by `lol-draft evaluate` like the other served claims: `statistic` `gain`, `value`, `low`, `high`, `hit` (flagged teams), `games`, `clusters`; `evidence` `estimated` or `history` |
| `Unit` | none | `wards` |

The data has no ward events. A ward counts when a Control Ward leaves a player's inventory (the item events, reversals undone) and the half comes from where the player stood; wards bought and kept are not counted.

# API changes: habits furthest from the league first (EXPORT_VERSION 51)

| Where | Old | New |
| -- | -- | -- |
| `/habits` `champions[]` order | most games first (ties by name) | furthest from the league first: the size of `lift` (picked share minus `league` share), either way; ties keep most games, then name. A team scouting itself (Cloud9 as `team`) reads its biggest departures from the league on top. `specials[]` is unchanged (biggest positive lift first) |

# API changes: typed test notes, shared test row base (EXPORT_VERSION 50)

`/api/reference` `tests[]` (`TestNote`) has no `values{}` and `rates{}` bags: the fields are typed, the same names as in the VALORANT app where both have them (`key`, `evidence`, `statistic`, `value`, `low`, `high`, `baseline`, `hit`, `league`, `teams`). `statistic` (`TestStatistic`): `correlation`, `mean_miss`, `share`, `share_gain`, `gain`, `brier_gain`. `evaluation[]` (`EvalRow`) extends `EvalBase` (`kind`, `hit`, `league`, `gain`, `gain_low`, `gain_high`, `evidence`: the seven fields both apps share) with `key`, `season`, `phase`, `lists`, `shown`, `team`, `team_gain*`. No VALORANT-only field (`strength`, `maps`) is in the League's `TestNote`; the League's own (`pairs`, `games`, `clusters`, `season`, `score`, `bands`) are null where they do not apply.

| Test (`key`) | Old `values` / `rates` | New |
| -- | -- | -- |
| `macro_cs15`, `macro_control_wards` | `values.r`, `values.pairs` | `statistic` `correlation`, `value`, `pairs` |
| `forecast` | `values.mean_miss`, `player_games`, `season` | `statistic` `mean_miss`, `value`, `games`, `season` |
| `streak_baseline` | `rates.picked_or_banned`, `rates.expected` | `statistic` `share_gain`, `hit`, `league` |
| `draft_lists`, `draft_team_list` | none | none |
| `next_game`, `instead` | `rates.hit` | `statistic` `share_gain`, `value` (the gain), `low`, `high`, `hit`, `league`, `season` |
| `lane_flag` | `rates.led_<season>` (every season), `values.low`, `high` | `statistic` `share`, `value`, `low`, `high`, `baseline` (0.5), `hit` (latest season only), `season` |
| `win_estimate` | `values` (`season`, `brier`, `brier_coin`, `brier_side`, `gain_low`, `gain_high`), `rates.band_*`, `rates.favourite` | `statistic` `brier_gain`, `value` (baseline minus score), `low`, `high`, `baseline` (side-only Brier), `score`, `hit` (the favourite called right), `season`, `bands[]` (`band`, `rate`); `brier_coin` is the constant 0.25 and is not served |
| `win_draft` | `values` (`season`, `weight`, `k_champion`, `brier_rating`, `brier_with_draft`, `gain_low`, `gain_high`) | `statistic` `brier_gain`, `value`, `low`, `high`, `baseline` (rating alone), `score` (with the draft), `season`; `weight` and `k_champion` are not served |
| `ban_impact` | `values.gain`, `low`, `high`; `rates.banned`, `rates.open` | `statistic` `gain`, `value`, `low`, `high`, `hit` (banned arm), `league` (open arm) |
| `macro_outer_plates`, `proven_bans` | `values.games`, `series`, `effect`, `low`, `high`; `rates.flagged` | `statistic` `gain`, `value` (was `effect`), `low`, `high`, `hit` (flagged teams), `games`, `clusters` (was `series`: the scan refuses that key) |
| `win_gate` | none | none |

`Note` (`/api/reference` `notes[]`) is unchanged.

# API changes: one suggestion row (EXPORT_VERSION 49)

`Suggestion` (`schemas/common.py`) is the row of a ranked list: `subject`, `action`, `rate`, `league`, `side`, `why`, plus `evidence` and `test`. The VALORANT app uses the same text; it adds `map` (the League has none), and its `action` has two more values (`hold`, `cast`).

| Where | Old | New |
| -- | -- | -- |
| `/matchup` and `/sheet` `our_bans[]`, `their_bans[]` | `BanAgainst`: `champion`, `rate`, `league`, `evidence`, `test` | `Suggestion`: `subject` (was `champion`), `action` (`ban`), `rate`, `league`, `side` (null), `why` (`banned_against_opponent`), `evidence`, `test` |
| `SuggestionAction` | none | `ban`, `pick` |

Not moved to the row, and why: `/forecast` and `/draft/board` `Option` (a sum of several counted reasons: `why[]` has many counts, plus `role`, `sure` and `flex`; no single x/n to be its `rate`); `/draft/fearless` `next_game` and `comfort_left[].instead` (champion names ranked by a score, no count); `/habits` `first_bans[]`, `first_picks[]` (`ChampionCount` carries `previous` and `held` and has no league line); `/champions/{champion}/lane-counters` `stronger[]` (a gold edge, not a share). Their baseline field is `league` where they have one.

# API changes: plain endpoint names (EXPORT_VERSION 48)

| Old | New |
| -- | -- |
| `GET /api/teams/{team}/draft-habits` | `GET /api/teams/{team}/habits` (schema `DraftHabitsOut` is `HabitsOut`) |
| `GET /api/teams/{team}/preview` | `GET /api/teams/{team}/forecast` (schema `Preview` is `Forecast`) |
| `GET /api/champions/{champion}/lanes` | `GET /api/champions/{champion}/lane-counters` (schemas `LaneAnswers` and `LaneAnswer` are `LaneCounters` and `LaneCounter`) |
| `POST /api/draft/ledger` | `POST /api/draft/fearless` (schemas unchanged: `LedgerIn`, `Ledger`) |
| `GET /api/teams/{team}/fearless`, `GET /api/teams/{team}/jungle` | removed (see the two entries below) |

The `feature` param of a 404 `below_privacy_floor` is `habits` for the habits route. `/habits` takes no `opponent`: the bans against one opponent are in `/matchup`.

# API changes: `/fearless` is a block of the habits, the sheet is a bundle of rows (EXPORT_VERSION 47)

| Where | Old | New |
| -- | -- | -- |
| `GET /api/teams/{team}/fearless` | `{scope, proven_bans, champions[]}` | removed |
| `GET /api/teams/{team}/draft-habits` | no Fearless fields | `fearless` {`proven_bans`, `champions[]` (`BucketRow`: `champion`, `total`, `team[]`, `league[]`, `evidence`, `test`)}; null with `game_number` or `side` |
| `GET /api/teams/{team}/sheet` | `players`, `priority_by_role`, `first_bans`, `first_picks`, `our_bans`, `their_bans`, `fearless_tracker` | `players`, `first_bans`, `first_picks`, `our_bans`, `their_bans`: the same rows as `/players`, `/draft-habits` and `/matchup`, nothing else |

# API changes: `/jungle` is a block of `/objectives` (EXPORT_VERSION 46)

| Where | Old | New |
| -- | -- | -- |
| `GET /api/teams/{team}/jungle` | `{scope, split, league, team, evidence, test}` | removed |
| `GET /api/teams/{team}/objectives` | no jungle | `jungle` (`split`, `league` {`blue`, `red`}, `team`, `evidence`, `test`; same fields as the old answer, one claim); null with `side` (the jungler start is the whole window) and when no game has a known start |

# API changes: evidence on each row (EXPORT_VERSION 45)

| Where | Old | New |
| -- | -- | -- |
| `/draft/board` `options.options[]`, `/preview` `bans[]`, `first_picks[]` (`Option`) | no evidence, no test | `evidence` (`repeats`) and `test` (`draft_lists`) on each row |
| `/draft/ledger` `next_game` | `test` (a `CheckKey`) only | `evidence` (`repeats`) and `test` (`next_game`); `test` is a plain string like every other `test` |

`export` refuses an evaluation whose latest season does not repeat for `draft_lists`, `next_game` or `instead` (`DRAFT_LISTS` in `core/rules.py`). No block repeats the evidence of its rows.

# API changes: the league baseline is `league` (EXPORT_VERSION 44)

| Where | Old | New |
| -- | -- | -- |
| `/draft-habits` `champions[]`, `specials[]` | `league_picked` | `league` |
| `/objectives` `first_turret`, `first_takes[]` | `league_for_sides` | `league` |
| `/matchup` and `/sheet` `our_bans[]`, `their_bans[]` | `others` | `league` |

Kept: a row that measures two things names the second baseline for its quantity: `Combo.league_won` (beside `won`; `league` is the start share), `SideChoice.league_red`, `league_first_pick`, `Record.league_blue`, `Turret.league_clock`, `FirstTake.league_clock`, `MacroLine.league_games`. Renaming one to `league` would collide with the row's main baseline.

# API changes: one name for the game count (EXPORT_VERSION 43)

The count of games behind a row is `played` in both apps (the VALORANT app's `maps` is `played` there too). Rows with `Rate` fields named `games` (`/players`, `record`, `head_to_head`, a map layer's `games`, gold curve `games`) are unchanged: they are rates or lists of games, not the header count.

| Where | Old | New |
| -- | -- | -- |
| `scope.games` (every team answer, `/filters`) | `games` | `played` |
| `/api/health` | `games` | `played` |
| `/api/teams` `TeamEntry` | `games` | `played` |
| `/filters` `windows[]`, `seasons[]`, `events[]`, `unavailable[]`, `meta` | `games` | `played` |
| `/filters` `patches[]`, `opponents[]`, `sides[]`, `game_numbers[]`, `macro_sides[]` | `games` | `played` |

# API changes: ban impact, one history line (EXPORT_VERSION 42)

`GET /api/teams/{team}/draft-habits` `champions[]` adds `ban_impact` (`BanImpact`: `evidence` = history, `test` = `ban_impact`, `banned` and `open` as `Rate`, unit `games`; null when the champion was never in the team's pool in scope): the team's wins in games where the champion was in its lineup's decayed pool and the opponent banned it (`banned`), beside games where it was in the pool and banned by neither team and not locked (`open`). `/api/reference` `tests[]` adds `ban_impact`, the league line over all team-games (`rates.banned`, `rates.open`, unit `chances`; `values.gain`, `low`, `high`). The team's own bans and Fearless-locked champions are in neither arm. `CheckKey.ban_impact` is new.

# API changes: Fearless proven bans (EXPORT_VERSION 41)

`GET /api/teams/{team}/fearless` adds `proven_bans` (`ProvenBans`: `evidence` = history, `test` = `proven_bans`, `team` and `league` as `Rate`, unit `bans`): the bans on champions in the decayed pool (half-life 20 games, score 1.5) of the opponent's lineup of that game, from the games before it, out of all bans; `league` is every other team's. `/api/reference` `tests[]` adds `proven_bans` (`values`: effect, low, high, games, series; `rates.flagged`). `CheckKey.proven_bans` is new.

# API changes: the pre-game win chance (EXPORT_VERSION 40)

`GET /api/teams/{team}/matchup` adds `win` and `POST /api/draft/board` adds `win` (`WinEstimate`: `evidence` = estimated, `test` = `win_estimate`, `as_blue`, `as_red` = the first team's chance of winning a game on either side, `band_as_blue`, `band_as_red` = the band of each, `draft_adds` = evidence of test `win_draft` (history: picks add nothing, so the chance is the same after the draft), `records` = the games each rating was built from, `Rate`). Null until both teams have 10 rated games. The chance is Elo over game results plus a blue-side term; the scale and the side are fitted on earlier games only. `/api/reference` `tests[]` adds `win_estimate` (`rates`: `band_<low>_<high>` = how often a team in that band won, unit `teamgames`, and `favourite`; `values`: Brier against 0.25 and against the side-only chance) and `win_draft` (`values`: weight, Brier with and without the draft term, gain range). The app database adds `team_rating` and `rating_fit`. `CheckKey.win_estimate`, `win_draft` are new.

# API changes: the lane flag says stronger in lane (EXPORT_VERSION 39)

`GET /api/champions/{champion}/lanes`: `LaneAnswers.leaders` is renamed `stronger` (the champions expected to be stronger in lane at 15:00, by 250+ gold) and `LaneAnswers` is a `Claimed` block: `evidence` = repeats, `test` = `lane_flag`. `/api/reference` `tests[]` adds `lane_flag` (`rates`: `led_<season>` = meetings the flagged champion led its lane at 15:00 out of flagged meetings, unit `meetings`; `values`: `low`, `high` = 95% range of the latest season over series), recomputed by `lol-draft evaluate` walk-forward (the lane model refit on the games before each scored game).

# API changes: outer plates before 14:00 (EXPORT_VERSION 38)

`GET /api/teams/{team}/economy` adds `outer_plates` (`OuterPlates`: `evidence` = history, `test` = `macro_outer_plates`, `line` a `MacroLine`): the plates the team took from outer turrets (top1, mid1, bot1; 2025 feeds name them top, mid, bot) before 14:00, per game, with the league's mean and the shrunk team mean (20 pseudo-games). Inner-turret plates (tiers 2 and 3, present only in 2026 feeds, 11.3 plates per team-game against 1.7 in 2025) are not counted: the old count mixed the two scales. `/api/reference` `tests[]` adds `macro_outer_plates` (`values`: `effect`, `low`, `high`, `games`, `series`; `rates.flagged` = teams flagged out of teams tested, unit `teams`), recomputed by `lol-draft evaluate`; `Evaluation.tests` carries it. `Unit.teams`, `CheckKey.macro_outer_plates` are new.

# API changes: the comfort_left test is dropped (EXPORT_VERSION 37)

`/api/reference` `evaluation[]` loses the rows of `kind` `off_pool_when_short` and `tests[]` loses `comfort_left`; `CheckKey.comfort_left` and `EvalKind.off_pool_when_short` no longer exist. A player with no open pool champion must pick outside the pool, so the check could not fail. `comfort_left[].left` stays a plain count, `evidence` of it is not claimed.

# API changes: coverage without the flag (EXPORT_VERSION 36)

`POST /api/draft/ledger` `coverage{team}` (`Coverage`) loses `short` (the list of players with fewer matched slots than games left); `filled` and `total` stay. The count of open comfort picks per player is `comfort_left[].left`, with its league `band`. `/api/reference` `evaluation[]` adds rows of `kind` `off_pool_when_short` (`key` `comfort_left`, `phase` null, `shown` 1, `league` = every pick by a player of 10+ games) and `tests[]` adds `comfort_left`. `CheckKey` and `EvalKind` have the new values.

# API changes: picks instead (EXPORT_VERSION 35)

`POST /api/draft/ledger` `comfort_left[]` (`ComfortLeft`) adds `denied` (pool champions locked, banned or picked so far, sorted by name) and `instead` (the 3 open champions the player is likeliest to pick in his role, the same pick rate as `next_game`; empty when `denied` is empty). `champions` and `left` are unchanged: they leave out locked champions only. `/api/reference` `evaluation[]` adds rows of `kind` `instead_in_list` (`key` `instead`, `phase` null, `shown` 3, `league` = the league's 3 most picked open champions in the role) and `tests[]` adds `instead`. `CheckKey` and `EvalKind` have the new values.

# API changes: next-game shortlist (EXPORT_VERSION 34)

`POST /api/draft/ledger` adds `next_game` (`NextGame`): `test` (`next_game`, the key in `/api/reference` `tests[]` and `evaluation[]`, where the evidence and the held-out count live) and `teams`, team slug -> `NextPick[]` (`role`, `player`, `champions`: the 10 open champions the player is likeliest to pick in that role, likeliest first). Empty before game 1 and once the series ends. The lineup is the team's latest in the data, taken to be next game's; champions locked in completed games or picked in the game in progress are left out. `/api/reference` `evaluation[]` adds rows of `kind` `next_game_in_list` (`key` `next_game`, `phase` null, `shown` 10, `league` = the player's 10 most-played champions still open) and `tests[]` adds `next_game`. `CheckKey` and `EvalKind` have the new values.

# API changes: team's own list as a second baseline (EXPORT_VERSION 33)

`/api/reference` `evaluation[]` (`EvalRow`) adds `team` (the same test scored for a list of the team's own picks in the role or bans in the phase over its last 15 games, ties by the league list), `team_gain`, `team_gain_low`, `team_gain_high` (as `gain`); all null for `win_gate`. `tests[]` adds `draft_team_list`. `CheckKey` has the new value.

# API changes: phase-1 ban list terms (EXPORT_VERSION 32)

`/draft/board` and `/preview`: phase-1 ban options can carry two new `why` codes, `banned_against_opponent` (`rate`: games of the opponent's last 15 in which other teams banned the champion) and `team_banned_versus` (`rate`: games this season against this opponent in which the team banned it). `WhyCode` has the two values; no field changed. The app database has `team_versus` and `team_recent` and `team_draft` rows of kind `against`.

# API changes: one scope echo, aligned names and units, one owner per fact (EXPORT_VERSION 31)

Clean breaks; old fields are removed, not kept. The VALORANT app takes the same shapes.

| Where | Old | New |
| -- | -- | -- |
| every team answer, `/filters` | `window: {value, games}` (`WindowUsed`) | `scope: {window, games, side, game_number, opponent}` (`ScopeOut` in `schemas/scope.py`); `games` is the team's games in the window, the cuts do not reduce it; `side` and `game_number` are the cut sent, `opponent` the opponent of `/matchup` and `/sheet` |
| `Unit` values | `team-games`, `player-games`, `first heralds`, `dragon 3 takes`, `game-1 picks`, `game-5 picks`, `games when open`, `picks new on stage`, `dropped bans`, `soul takes`, `games won by the better record` | `teamgames`, `playergames`, `heralds`, `takes`, `picks`, `picks`, `chances`, `picks`, `drops`, `souls`; the last was unused and is gone |
| `ErrorCode` | already had `not_found`, `method_not_allowed`, `unauthorized`, `rate_limited` | no change |
| `/api/reference` `win_gate`, `GateRow` | one row per season | removed; `evaluation` holds one row per season with `kind` = `win_gate` (`hit` = record plus draft, `league` = the season record alone) |
| `/api/reference` `evaluation[]` (`EvalRow`) | `season, kind, phase, scope, shown, hit, league` | `key, kind, season, phase, lists, shown, hit, league, gain, gain_low, gain_high, evidence`; `scope` is now `lists`; `gain` = hit minus league share, its 95% interval resamples whole series; `evidence` = `repeats` when the interval is above 0; `shown` and `lists` null for `win_gate` |
| `/api/reference` `tests[]` | `win_gate`, `macro_cs15`, `macro_control_wards`, `forecast`, `streak_baseline` | adds `draft_lists` (the key of the draft-list rows) |
| `/matchup` bans | `preview.our_bans`, `preview.their_bans_on_us`, `preview.their_first_picks`, `mirror_bans`, `bans_aimed`; `/draft-habits?opponent=` `target_bans` | `our_bans` (the team's bans against the opponent), `their_bans` (the opponent's bans against the team), flat on `MatchupOut`; `TargetBan` is `BanAgainst`; the opponent's first picks are `first_picks` of its `/draft-habits`; `/draft-habits` takes no `opponent` |
| `/matchup` `head_to_head.by_game_number` | per game number over the meetings | removed; `side_by_game` (the opponent's) stays |
| `/sheet` | `bans_on_us` (the team's bans against the opponent: the name said the opposite), `priority_by_role: {role: [...]}` | `our_bans`, `their_bans` as in `/matchup`; `priority_by_role: [{role, champions}]`, one entry per role in role order |
| `/draft-habits` | `slots`, `phases`, `pick_order`, `blind`, `blind_champions`, `ban_phase1`, `target_bans` | removed ([features.md](features.md)); `first_bans`, `first_picks` are the only first-ban and first-pick lists |
| `Filters` (`/filters`) | `window: WindowUsed` | `scope: ScopeOut`; `opponents` lists the teams `matchup` and `sheet` answer for |

League baselines now exclude the team itself, one rule (`services/rows.py` `league_rows`): `/draft-habits` `champions[].league_picked` and `lift`, `record.league_blue`, `starts` and `after_loss`/`after_win` `league*`; `/fearless` `league`; `/objectives` and `/economy` comparison rows (`league`, `league_games`, `league_for_sides`, turret and first-take leagues; a side only the team played has no `league_for_sides`); `/jungle` `league`. A champion no other team picks has a larger `lift` (the team's own games no longer pull the league toward it); `specials` can list more champions. `/maps` `league` (one shared layer per league) and the league facts (`firsts`, `blue_wins`) still count every team of the cell.

`ObjectivesOut.league` (a league name) is now `competition`. `MacroLine.league` (a float mean with `league_games`) keeps its name: it has no counts to be a `Rate`.

# API changes: one evidence marker

Every block that says what kind of statement it makes now carries two flat fields:

- `evidence`: `repeats` (a held-out test passed), `history` (counted from the record, no test passed), `estimated` (inferred or shrunk) or `untested` (a test exists but could not run).
- `test`: key of the test behind it in `/api/reference` `tests[].key`; null when none was run.

Old fields are replaced, not kept. `Rate` is unchanged (`thin` stays on it).

| Where | Old | New |
| -- | -- | -- |
| `GateRow.verdict` (`/api/reference` `win_gate`) | `edge` / `nothing` / `untested` | `evidence`: `repeats` / `history` / `untested`; `test` = `win_gate` |
| `PlayerLine.off` (`/economy` `players`) | `off: bool` | `evidence`: `repeats` when the shrunk line is 0.5+ off the league, else `history`; `test` = `macro_cs15` |
| `MapOut.estimated` (`/maps/{kind}`) | `estimated: bool` | `evidence`: `estimated` for wards, `history` for kills and deaths; `test` null |
| `Combo.won` (`starts`, `combos`) | prose only | `Combo` has `evidence` = `history`, `test` null |
| `TargetBan` (`target_bans`, `our_bans`, `their_bans_on_us`, sheet `bans_on_us`) | prose only | each entry has `evidence` = `history`, `test` null |
| `LeagueFact` (`league_facts`) | prose only | `evidence` = `history`, `test` null |
| `HeadToHead` (`/matchup` `head_to_head`) | `word` only | `word` stays; adds `evidence` = `history`, `test` null |
| `/api/reference` notes `cs`, `control_wards`, `forecast`, `streak_baseline` | `notes[].code` | removed from `notes`; now `tests[]` `{key, evidence, values, rates}` with `key` = `macro_cs15`, `macro_control_wards`, `forecast`, `streak_baseline` |
| `/api/reference` `tests` | none | new: `win_gate` (evidence of the latest season's gate row) first, then the four above |

`GateVerdict` and the four moved `NoteCode` values no longer exist. `HeadToHead.word`, `BlueWins.verdict` (a side word) and `Player.thin` are unchanged.

# API changes: failed features removed, more blocks labelled (EXPORT_VERSION 30)

Why and the numbers: [features.md](features.md).

| Where | Old | New |
| -- | -- | -- |
| `HeadToHead.word` (`/matchup` `head_to_head`) | `word`: `team_ahead` / `opponent_ahead` / `no_clear_pattern` | removed; the record stays; `HeadToHeadWord` removed |
| `JungleOut.follow_up` (`/jungle`) | league start side to first scuttle | removed with `FollowUp`; `/jungle` keeps the start side |
| `EconomyOut.plates`, `plates_lost` (`/economy`) | turret plates per game by lane | removed with `Plates` and `PerGame` |
| `JungleOut`, `BucketRow` (`/fearless` `champions`), `ChampionRate` (`/draft-habits` `specials`), `Turret`, `FirstTake`, `FirstSide`, `FirstFact` (`/objectives`) | no marker | `evidence` = `history`, `test` null |

Jungle first lane visit was not served. The strength word and the `/maps` markers are unchanged.

# API changes: flags, protect, traits, plan card (EXPORT_VERSION 67)

| Where | Old | New |
| -- | -- | -- |
| `GET /api/teams/{team}/flags` | none | `Flag` rows (subject, why, rate, league, threshold, evidence, test) |
| `GET /api/teams/{team}/protect` | none | `Suggestion` rows, why `most_played`, `rate` x = opponent bans, `league` |
| `Rate` | `x`, `n`, `unit` | adds `series_count` (omitted when null), on ban rates; `unit` adds `snapshots` |
| `/habits` `specials`, `ChampionRate` | served | removed; flags replace them |
| `Player.traits`, `Player.before` | none | trait rows with league value, rank, played; a mover's earlier champions |
| `/objectives` `control_wards` | inventory losses | purchases per minute, `history`; `late_game` added |
| `/draft/fearless` `plan` | none | `{team: PlanCard}` with forecast, goals, pressure, stress |
| `/maps` cell size | 20 | wards 10, kills and deaths 5 |

# API changes: the win estimate is null under 10 rated games (EXPORT_VERSION 71)

| Where | Old | New |
| -- | -- | -- |
| `WinEstimate` (`/matchup` `win`, `/draft/board` `win`) | served from one rated game, `ready` false under 10 | null when either team has under 10 rated games; `ready` stays for the shape shared with the VALORANT app and is always true when the estimate is present. Why: the 2026 hold-out shows no Brier gain under 10 games (+0.004 [-0.021, +0.028], 46 games) and a gain from 10 (+0.026 [+0.012, +0.039], 393 games) |

# API changes: the same shapes as the VALORANT app (EXPORT_VERSION 70)

| Where | Old | New |
| -- | -- | -- |
| `WinEstimate` (`/matchup` `win`, `/draft/board` `win`) | null under 10 rated games | adds `ready` (both teams have 10+ games; false: a lead, not an estimate); null only when a team has no rated game or the estimate is not calibrated |
| `/players` `players[]`, `also_played[]` | `games: Rate`, no marker | `played: Rate`; `evidence` (`history`) and `test` (null): the pool is counted, no test stands behind it |
| `/filters` `windows`, `meta` | `ServedWindow` | `WindowEntry` (with `also`, empty when none); `windows` required |
| team against itself | 422 `invalid_opponent`, `reason` `same_team` | 422 `same_team`, params `team`; `OpponentReason` keeps `no_games_in_window` |
| `/matchup` `strength` schema | `Strength` | `SeasonStrength` (the VALORANT app's `HabitStrength` is a habit's strength enum: a different fact) |
| MCP `get_filters`, `get_flags`, `get_reference`, `WINDOW` | own wording | the same wording as the VALORANT app |
