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
