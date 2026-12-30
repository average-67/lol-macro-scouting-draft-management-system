# Tooltips: handoff

Every tooltip of Lookout is being rebuilt on the branch `refactoor-tooltips`. The same work runs in the sibling app Vantage (`average-67/vantage`, branch of the same name), because the shared files are byte for byte the same in both repos. This file is for whoever goes on with it. It is updated with every push.

## State

- Wave 0, audit: done. The table is at the end of this file.
- Wave 1, foundation (one tooltip layer, the label, the demo): open.
- Wave 2, the picture cards and the chart cards: open.
- Wave 3, every old tooltip moved to the new cards: open.
- Wave 4, review in the running app: open.

The branch starts from `main`. Before the work, on a clean checkout: type-check, lint, format check, tests and build all pass. Nothing failed that we should leave alone.

## Where things are

| What | Where |
| -- | -- |
| The one bubble for the page | `frontend/src/components/shared/tip-layer.tsx`, mounted in `components/app/shell.tsx`; it reads `data-tip` |
| Notes that open on a press | `frontend/src/components/shared/hint.tsx` |
| Tooltip texts | `frontend/src/lib/stats/tip.ts`; all texts are in the components, there are no translation files |
| Bubbles on a map | `frontend/src/components/map/map-tip.tsx` |
| Colours, fonts, corners, shadows | `frontend/src/styles/index.css`; the set of this app is under `[data-game="lol"]`, the neutral base under `:root` |
| Sizes of marks and bars | `frontend/src/styles/widgets.css` |
| Pictures | champion, spell and item icons from Data Dragon (`frontend/src/lib/game/ddragon.ts`), `frontend/public/flags`; team badges come from the API |
| Picture parts | `ChampionIcon`, `SpellIcon` and `ItemIcon` in `components/shared/` |
| Demo page | `/design` on the dev server (`frontend/src/routes/design.tsx`, `components/design/`) |

There is no chart library, and the owner chose not to add one: the charts in the cards are small SVG and HTML drawings of our own. `components/ui/` had no shadcn tooltip or chart part, so the shadcn look is rebuilt with our own tokens.

## Commands

From `frontend/`:

| What | Command |
| -- | -- |
| Install | `npm ci` |
| Type-check and build | `npm run build` |
| Lint | `npm run lint` |
| Format check | `npm run format:check` |
| Tests | `npm test` |
| Dev server | `npm run dev` |
| Browser tests | `npm run e2e` (needs a running app; `E2E_BASE_URL` and `CHROME` say where) |

The app needs its API on port 8100 (`uv run lol-draft serve` in the repo root) and a data file in `backend/data/`. The app needs no gitignored env file, so there is no `.worktreeinclude`.

## Audit: every tooltip before the work

Line numbers are those of the branch point on `main`. The types:

- Label: one line of text.
- Info: a picture or icon, a name, two to four values.
- Chart: a value with one small bar, line, column or ring chart.

### Shared parts, the same file in both apps

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/app/display-menu.tsx:76` | Name of the look option | name, icon | Label | open |
| `components/app/theme-toggle.tsx:10` | "Switch to light theme" | theme | Label | open |
| `components/app/winter/figures.tsx:70` | Name of what the snowman wears | name | Label | open |
| `components/dash/last-matches.tsx:59` | "6/10 series" | wins, series, order of the last results | Chart: results as a small bar strip | open |
| `components/dash/last-matches.tsx:100` | Opponent, "Won: 2:1" | opponent, badge, score, day | Info: team badge, score | open |
| `components/filters/select.tsx:75` | Why a filter is off, or its hint | text | Label | open |
| `components/page-head/head-art.tsx:49` | Map or champion with its record | picture, wins, share | Info: picture, record | open |
| `components/page-head/head-kpis.tsx:24` | Share, cases, gap to the league | share, league | Chart: bar against the league | open |
| `components/report/board.tsx:282` | "x: the count on the tile it was copied from" | badge | Label | open |
| `components/report/kept.tsx:63` | "Data text: ..." | text | Label | open |
| `components/report/kept.tsx:152` | "Drag to move or copy it, press to move it one place earlier" | none | Label | open |
| `components/report/map-drop.tsx:81` | "Drag it, or use the arrow keys; Delete removes it" | none | Label | open |
| `components/report/panel-parts.tsx:130, 141` | "Undo (Ctrl+Z)", "Redo (Ctrl+Shift+Z)" | none | Label with a key mark | open |
| `components/report/panel.tsx:65` | Name of the entry | name | Label | open |
| `components/report/section-frame.tsx:74, 88, 99, 110` | Drag, copy, back to the data, delete | title | Label | open |
| `components/report/sheet-theme.tsx:47` | Name of the accent | name, colour | Label with a colour dot | open |
| `components/shared/bars.tsx:170, 269` | Name, cases, gap to the league (or two teams) | share, league, icon | Chart: bar against the league; two bars for PairBars | open |
| `components/shared/bento.tsx:211, 221` | "Whole row", "Smaller", "Drag to move" | none | Label | open |
| `components/shared/call-cards.tsx:156` | "12/20 rounds" | share, league | Chart: bar against the league | open |
| `components/shared/columns.tsx:85, 92` | Step text from the page | parts with value and colour | Chart: donut of the parts, value rows | open |
| `components/shared/date-text.tsx:9` | Full date | date | Label | open |
| `components/shared/gap-chart.tsx:126` | Step text from the page | all steps with gaps | Chart: line over all steps, this one marked | open |
| `components/shared/gap-list.tsx:68` | Value, gap to the league, sample | value, league, icon | Chart: two bars, own and league | open |
| `components/shared/heat-cell.tsx:33, 43` | Row and column, cases | share | Chart: one bar | open |
| `components/shared/hero.tsx:144` | Text of a headline number | share or value, league, sample | Chart when it is a share, else Info without a picture | open |
| `components/shared/hero.tsx:286, 290` | "12/20 rounds" | share | Label | open |
| `components/shared/holds-up.tsx:41` | Test result in words | result, ours, guess, sample | Chart: our score beside a guess, one line of words | open |
| `components/shared/icon-shares.tsx:29` | Name, cases, league | icon, share, league | Info: icon, share, league | open |
| `components/shared/layout.tsx:19` | What a block says and how it counts | lead and sub texts | Info without a picture. Has links in some texts: popover candidate, keeps opening on press | open |
| `components/shared/league.tsx:15` | "League" | none | Label | open |
| `components/shared/legend.tsx:29` | What the mark means | name, colour | Label with its colour mark | open |
| `components/shared/photo-tile.tsx:77, 86` | Text from the page | picture, share | Info: rows only, the tile already shows the picture | open |
| `components/shared/photo-tile.tsx:56` | "12/20" | share | Label | open |
| `components/shared/pick-tiles.tsx:60` | Text from the page | picture, share | Info: rows only | open |
| `components/shared/player-flag.tsx:33` | Country name | flag | Label with the flag | open |
| `components/shared/plots.tsx:67` | Text from the page (Plot) | values with colours, picture | Chart: bars, one row for each value | open |
| `components/shared/plots.tsx:153, 351` | Name, two shares or a part of a whole (Mirror, SplitRing) | shares, colours | Chart: two bars; donut for SplitRing | open |
| `components/shared/plots.tsx:289, 297` | Share, league (Ring) | share, league | Chart: bar against the league | open |
| `components/shared/row.tsx:168, 187` | Passes on the text of a row | from the page | Carrier, no text of its own | open |
| `components/shared/share.tsx:10` | "12/20 rounds" behind a percent | share | Label | open |
| `components/shared/share.tsx:70` | "12/20 rounds" | share | Label | open |
| `components/shared/stack.tsx:25` | Text of a part | all parts, colours | Chart: donut, this part marked | open |
| `components/shared/stat.tsx:110` | Share, cases, league, hint | share, league | Chart: bar against the league | open |
| `components/shared/time-dots.tsx:99` | Time of a dot | seconds, league | Info: rows with clock times | open |
| `components/teams/team-counts.tsx:10` | "24 maps, 10 series" | counts | Label | open |
| `components/map/map-tip.tsx:29` | Frame of the bubble on a map | from the page | Carrier, no text of its own: gets the look of the new card | open |

### Only in Lookout

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/accuracy/where-we-miss.tsx:65` | Steps by end | shares, colours | Chart: donut of the ends | open |
| `components/accuracy/where-we-miss.tsx:71` | "12/20" | share | Label | open |
| `components/champions/champion-card.tsx:65` | "When they met: ahead in ..." | share | Label | open |
| `components/champions/champion-card.tsx:98, 179` | Mean of n games; picked with | champion icon, share | Info: champion icon, share | open |
| `components/champions/champion-card.tsx:188` | Ultimates a game | ultimate icon, mean, games | Info: spell icon, 2 values | open |
| `components/champions/champions-body.tsx:65` | Champion, picks by role | champion icon, shares by role | Info: icon, share; Chart: donut of the roles for a flex pick | open |
| `components/dash/widgets.tsx:111, 192` | Champion: picked, won, banned; gold lead | champion icon, shares, league | Info: icon, 3 values; Chart: two bars for gold | open |
| `components/dash/widgets.tsx:145` | Player, main champion, won | champion art, two shares | Info: champion icon, 2 values | open |
| `components/draft/champion-grid.tsx:22` | Role name, "Show every role" | role icon | Label | open |
| `components/draft/champion-tile.tsx:22` | Champion, why it is gone | champion icon | Info: champion icon, state | open |
| `components/draft/draft-calls.tsx:71` | Champion, game, taken when open, league | 5 games, share, league | Chart: line over games 1 to 5 | open |
| `components/draft/game-grid.tsx:49, 112` | Champion, share, new in this game | champion icon, share | Info: champion icon, share | open |
| `components/draft/game-tabs.tsx:20` | Champions open, locked list | counts, champion icons | Info: open count, icons of the locked ones | open |
| `components/draft/lane-map.tsx:35` | Champion, role | champion icon | Info: champion icon, role | open |
| `components/draft/ledger.tsx:56, 123` | Comfort picks left; lane answer | champion icons, gold, share | Info: icons, open and gone; gold and meetings | open |
| `components/draft/lock-bar.tsx:38, 51` | Why this champion; what comes later | reasons, shares | Info: champion icon, up to 4 reasons | open |
| `components/draft/next-game.tsx:61` | Champion, "banned" | champion icon | Info: champion icon, state | open |
| `components/draft/phase-timeline.tsx:32` | Phase, step, turn | team side, step | Info without a picture, side mark | open |
| `components/draft/room-controls.tsx:14, 27, 37` | Our list plays for them; undo; start over | none | Label | open |
| `components/draft/seats.tsx:75, 83, 102` | Comfort pick; picked at step | champion icons | Info: champion icon, icons left | open |
| `components/draft/series-card.tsx:29` | Lane, expected gold, met | two champion icons, gold, share | Info: both icons, 2 values | open |
| `components/draft/series-card.tsx:75` | What the team with the choice takes | text | Label | open |
| `components/draft/suggestions.tsx:42` | Why this champion | champion icon, reasons | Info: champion icon, up to 4 reasons | open |
| `components/draft/team-top.tsx:24` | Ban, step, champion | champion icon, step | Info: champion icon, step | open |
| `components/draft/win-chance.tsx:38` | Step, chance, gap to the start | chance at every step | Chart: line of the chance, this step marked | open |
| `components/economy/economy-body.tsx:62, 73, 84, 108, 167, 193` | Gold by minute; lanes; creeps; plates; wards | own, league, minutes | Chart: line over the minutes; two bars for the rest | open |
| `components/history/meeting-card.tsx:55` | Game, side, first pick | result, side | Info without a picture, side mark | open |
| `components/items/first-item-strip.tsx:26` | First item time, league, by 12:00 | clock, league, share | Info: item times; bar for 12:00 | open |
| `components/items/items-answer.tsx:152` | Games counted | share | Label | open |
| `components/items/items-body.tsx:84` | First two items, share | item icons, share | Info: both item icons, share | open |
| `components/items/items-body.tsx:95` | Why rune counts are a minimum | text | Info without a picture | open |
| `components/map/vision-areas.tsx:170` | Place, wards a game, league | own, league | Chart: two bars | open |
| `components/map/vision-body.tsx:78` | Share of wards by area | share, league | Chart: bar against the league | open |
| `components/map/vision-time.tsx:47` | Minute, wards a game | all minutes | Chart: line over the minutes | open |
| `components/match/parts.tsx:75` | First objectives, theirs or not | 3 to 5 objectives with marks | Info: objective marks | open |
| `components/matchup/matchup-answer.tsx:82` | Chance on blue and red, games | two chances | Chart: blue and red bars | open |
| `components/matchup/matchup-blocks.tsx:41` | Why this ban | champion icon, reasons | Info: champion icon, reasons | open |
| `components/matchup/player-pools.tsx:20` | Player, comfort open, games each | champion icons, games | Info: icons, open count | open |
| `components/matchup/side-by-game.tsx:35` | Game, two shares | two shares | Chart: two bars | open |
| `components/objectives/early-goals.tsx:66` | Game, opponent, first objectives | badge, marks | Info: badge, objective marks | open |
| `components/objectives/first-inhibitor.tsx:39, 82` | Share, time, league; lanes took and lost | shares, clocks | Chart: two bars | open |
| `components/objectives/firsts.tsx:30` | Taken first, league | share, league, clock | Chart: bar against the league | open |
| `components/objectives/jungle-body.tsx:83, 159` | Start side, league by side; first camp time | share, league, champion icon, clock | Chart: bars for start; Info: champion icon, time | open |
| `components/objectives/jungle-body.tsx:113` | "Median of n games" | games | Label | open |
| `components/objectives/objectives-body.tsx:55, 76` | Objective time, macro numbers, league | clock or value, league | Chart: two bars, own and league | open |
| `components/objectives/timeline.tsx:40` | Turret time, league | clock, league, games | Info: 3 values | open |
| `components/objectives/turret-map.tsx:44` | Turret taken or lost, time | share, league, clock | Chart: bar against the league, time as a row | open |
| `components/players/player-card.tsx:67, 147` | Player on champion: picked, won, when open | champion icon, 3 shares | Info: champion icon, 3 values | open |
| `components/players/player-card.tsx:125` | How often he took his main when open | share | Label | open |
| `components/players/player-card.tsx:171` | Why the player is known for it | text | Info without a picture | open |
| `components/players/player-card.tsx:205` | "Picked when open: ..." | none | Label | open |
| `components/players/players-body.tsx:42` | Player, played, top champion | champion icon, share | Info: champion icon, 2 values | open |
| `components/players/trait-list.tsx:59` | Trait, gap to the role, rank | value, rank, field | Chart: place in the role as a bar | open |
| `components/shared/champion-icon.tsx:37` | Champion name, banned or locked | champion icon | Info: champion icon, name, state | open |
| `components/shared/champion-icon.tsx:139` | "Q: Name" | spell icon, key | Info: spell icon, key, name | open |
| `components/shared/item-icon.tsx:15, 70` | Item, share, what it counts | item icon, share | Info: item icon, share | open |
| `components/shared/lane-leaders.tsx:87` | "Meetings where the asked champion was behind at 15:00" | none | Label | open |
| `components/shared/level-times.tsx:44` | Level time, league, games | clock, league | Info: 3 values | open |
| `components/shared/why-text.tsx:80` | Champion, reasons with cases | reasons, shares | Info: champion icon, up to 4 reasons | open |
| `components/start/champion-share.tsx:35` | Champion, share, league | champion icon, share, league | Chart: bar against the league, icon on top | open |
| `components/start/repeats.tsx:21` | Champion, banned or picked, league | champion icon, share, league | Chart: bar against the league, icon on top | open |
| `hooks/use-head-art.ts:56` | Champion, record | picture, share | Info: picture, record | open |
| `components/map/map-explorer.tsx:159` | Wards or kills a game at a spot, league, games | own, league, games | Info without a picture: own and league rows | open |
