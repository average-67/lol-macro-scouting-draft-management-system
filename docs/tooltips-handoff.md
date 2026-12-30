# Tooltips: handoff

Every tooltip of Lookout is being rebuilt on the branch `refactoor-tooltips`: pictures, icons and small charts in the app's own colours in place of plain text. The same work runs in the sibling app Vantage (`average-67/vantage`, branch of the same name), because about 280 frontend files are byte for byte the same in both repos. This file is for whoever goes on with it. It is updated with every push.

## State

- Wave 0, audit: done. The table is at the end of this file.
- Wave 1, foundation: done. One layer opens and draws every tooltip of the page: labels, cards, bars, the neutral colours, mouse, keyboard and touch. The shared parts all use it. The texts are still the old ones, on the new surface.
- Wave 2, picture cards, the other charts, the builders, the frame of the app: open.
- Wave 3, every page moved to the new cards, then the old code deleted: open.
- Wave 4, review in the running app by somebody new: open.

The branch starts from `main`. Before the work, on a clean checkout, the type-check, lint, format check, tests and build all passed, so there is no old failure to leave alone.

## What is left

- [ ] `components/shared/tip-chart.tsx` draws bars only. The cut bar, the line and the ring are missing.
- [ ] `lib/stats/tip-cards.ts`, the builders for the usual cards, is not written.
- [ ] `components/design/tip-infos.tsx` and `tip-charts.tsx` hold one sample each.
- [ ] Every row of the table below with the state "open".
- [ ] After that: delete the old helpers in `lib/stats/tip.ts` (`tip`, `gamesLine`, `againstLine`, `gapLine`, `pointsLine`, `shareTip`) and the branch for texts with line breaks in `components/shared/tip-body.tsx`.

## See it

1. Start the API in the repo root: `uv run lol-draft serve` (port 8100, needs a data file in `backend/data/`).
1. In `frontend/`: `npm ci`, then `npm run dev`.
1. Open `http://localhost:5173/design` and go to "Tooltips". It shows each type open in place and as something to point at, in the colours of the game and in the neutral ones. The switch at the top of that page shows few games and no games, and it has the switch for dark and light. The numbers there are made up; they are on that page only.

## How it works

| File in `frontend/src/` | What it does |
| -- | -- |
| `lib/stats/tip.ts` | The type `TipCard` and what follows from it: `tipText` (the card as plain lines), `tipWords` (what a screen reader hears), `rowsOf` |
| `lib/stats/tip-cards.ts` | Builders for the usual cards. Not written yet, see "What is left" |
| `lib/app/tips.ts` | `tipOn(tip)`: what a page spreads on an element to give it a tooltip |
| `components/shared/tip-layer.tsx` | The one bubble of the page: which tooltip, when, where. Mounted in `components/app/shell.tsx` |
| `components/shared/tip-body.tsx` | Draws a label or a card |
| `components/shared/tip-chart.tsx` | Draws the four small charts: bars, one cut bar, line, ring |
| `components/shared/hint.tsx` | `Tip` wraps one child. `Hint` is something else: a note that opens on a press and may hold a link |
| `components/map/map-tip.tsx` | The bubble on a map; it draws the same card |
| `styles/tips.css` | The neutral colours, the entrance, the draw-in |
| `styles/index.css` | All colours, fonts, corners and shadows; the set of this app is under `[data-game="lol"]` |

Pictures: `ChampionIcon`, `Spells`, `ItemIcon` and `Flag` in `components/shared/`, `TeamBadge` in `components/teams/`. Champions, spells and items come from Data Dragon (`lib/game/ddragon.ts`), flags from `frontend/public/flags`, team badges from the API.

## Add a tooltip

A label, one line of text:

```tsx
import { tipOn } from '@/lib/app/tips'

<button type="button" aria-label="Undo" {...tipOn({ title: 'Undo', keys: 'Ctrl Z' })}>
```

A card. It is plain data, so the page says what it knows and nothing about how it looks:

```tsx
<li
  tabIndex={0}
  {...tipOn({
    title: 'Ahri',
    sub: 'Mid, picked',
    picture: <ChampionIcon name="Ahri" size={36} />,
    value: '39%',
    count: '12/31 games',
    chart: { kind: ChartKind.bars, bars: [{ part: 39, line: 28 }] },
    rows: [{ league: true, name: 'League', value: '28%', note: '1,204 games' }],
  })}
>
```

An element that needs its own `ref` passes it as the second argument, `tipOn(tip, ref)`. The thing pointed at must be able to take the keyboard focus when the card says more than the page prints.

Which type:

- **Label**, one line: icon buttons and short hints. Pass a string.
- **Info**: something with an identity (champion, item, player). Picture, name, two to four values.
- **Chart**: a number with a history or a breakdown. The value and one small chart.

The rules for the words and the look are in `docs/design.md` under "Tooltips". The short form: the title says what is counted, the number comes first and its count behind it, every number has its sample, a card uses the colours of the thing pointed at, and it does not draw the same picture again.

## Decisions

- **No chart library.** There was none, and the owner chose small HTML and SVG charts of our own over adding Recharts. They need no download and take the tokens as they are.
- **No shadcn tooltip or chart part to build on.** `components/ui/` holds hand-written parts in the shadcn shape, but neither of these two. The look of the shadcn chart tooltip is rebuilt with our tokens.
- **One layer for the page, not a component for each tooltip.** A page has up to 250 of them. `tipOn` keeps the card in a `WeakMap`; nothing is drawn until a bubble opens. Radix Tooltip is gone, because it does not open on touch.
- **`data-tip` stays** as the plain text of the card. The browser tests and the check "a percent needs its sample" read it. Only `tipOn` writes it.
- **The bubble can be pointed at.** It stays open while the pointer rests on it (WCAG 2.2, 1.4.13), so somebody with a magnifier can read it. Nothing in it can be clicked.
- **Touch**: a tap opens a tooltip on things that do nothing else. On links and buttons a tap does its job, and holding for 350 ms opens the tooltip.
- **Neutral colours** (`data-tip-theme="neutral"`) are for the frame of the app: sidebar, header, filters, the report editor. Each repo has only the colours of its own game, so the demo shows that game and neutral. For the other game, open the sibling app.
- **A share keeps its bar with the league line in the card**, also over a row that has such a bar. The owner approved it in the table. Everywhere else a card does not draw the picture again that the pointer is on: it shows what stands behind it.
- **The league is a line, never a second bar.** That is the rule of `docs/design.md`; the first plan said two bars in a few places.
- **Few cases** are faded and say "Fewer than 8" by themselves, and no gap to the league is claimed for them.

Rows of the table below that changed their type after the owner's OK, after five fresh readers had checked the plan against the code:

- A few charts would only have drawn the same picture again: the strip over the ten last results and the lines in gap charts. They are a label or rows now.
- Wherever the plan said two bars, one for the team and one for the league, it is one bar with the league line. Leads with a sign and clock times have rows only.
- A ring has two to four parts. With more parts it is one cut bar.
- Notes behind a title or a word stay popovers that open on a press; only their surface is new.
- Lists of champions (open, gone, locked) are strips of icons, because up to 40 champions are locked by game 5.
- `players/trait-list.tsx` and `shared/level-times.tsx` are small cards, because the row already draws the bar.

## Known problems

- A small thing with a tooltip inside a card that is one big link does not open it by tap on a phone: the browser gives the tap to the link. What matters there has to be on the card's own tooltip or on the page.
- The bubble on a map cannot be pointed at, and the marks of a map take no keyboard focus. The same numbers are in the list beside the map.
- An open tooltip follows a change of its text. If only its picture changes, it keeps the old picture until it opens again.
- Popovers that open out of the frame (the display menu, the lists of the filters) sit outside the neutral container, so a chart in a tooltip there would take the game's colours. Today they hold labels only.
- Touch was checked with the touch mode of Chrome, not on a real phone, and the words for screen readers in the page, not with a real screen reader.

## Popover candidates

A tooltip holds nothing to click. These spots want a link or a button and stay `Hint` popovers:

Not listed yet: comes with wave 2.

## Better with new data

These would need a new request or a new picture, so they are not built:

Nothing so far.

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

The app needs no gitignored env file, so there is no `.worktreeinclude`. Agents worked in `.claude/worktrees/`, which git ignores.

## The table: every tooltip before the work

Line numbers are those of the branch point on `main` (7674e98c). Paths are under `frontend/src/`.

### Shared parts, the same file in both apps

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/app/display-menu.tsx:76` | Name of the look option | name, icon | Label | open |
| `components/app/theme-toggle.tsx:10` | "Switch to light theme" | theme | Label | open |
| `components/app/winter/figures.tsx:70` | Name of what the snowman wears | name | Label | open |
| `components/dash/last-matches.tsx:59` | "6/10 series" | wins, series, order of the last results | Label: the ten results already stand under it | open |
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
| `components/shared/columns.tsx:85, 92` | Step text from the page | parts with value and colour | Passes on the card of a step: its parts as a ring or a cut bar | open |
| `components/shared/date-text.tsx:9` | Full date | date | Label | open |
| `components/shared/gap-chart.tsx:126` | Step text from the page | all steps with gaps | Passes on the card of a step: the amounts behind the gap | open |
| `components/shared/gap-list.tsx:68` | Value, gap to the league, sample | value, league, icon | Rows: own, league, gap; a bar only for amounts | open |
| `components/shared/heat-cell.tsx:33, 43` | Row and column, cases | share | Chart: one bar | open |
| `components/shared/hero.tsx:144` | Text of a headline number | share or value, league, sample | Chart when it is a share, else Info without a picture | open |
| `components/shared/hero.tsx:286, 290` | "12/20 rounds" | share | Label | open |
| `components/shared/holds-up.tsx:41` | Test result in words | result, ours, guess, sample | Chart: our score beside a guess, one line of words | open |
| `components/shared/icon-shares.tsx:29` | Name, cases, league | icon, share, league | Info: icon, share, league | open |
| `components/shared/layout.tsx:19` | What a block says and how it counts | lead and sub texts | Note that opens on a press, new surface. Some texts hold links, so it stays a popover | open |
| `components/shared/league.tsx:15` | "League" | none | Label | open |
| `components/shared/legend.tsx:29` | What the mark means | name, colour | Label with its colour mark | open |
| `components/shared/photo-tile.tsx:77, 86` | Text from the page | picture, share | Info: rows only, the tile already shows the picture | open |
| `components/shared/photo-tile.tsx:56` | "12/20" | share | Label | open |
| `components/shared/pick-tiles.tsx:60` | Text from the page | picture, share | Info: rows only | open |
| `components/shared/player-flag.tsx:33` | Country name | flag | Label with the flag | open |
| `components/shared/plots.tsx:67` | Text from the page (Plot) | values with colours, picture | Chart: bars, one row for each value | open |
| `components/shared/plots.tsx:153, 351` | Name, two shares or a part of a whole (Mirror, SplitRing) | shares, colours | Chart: two bars; a ring for SplitRing | open |
| `components/shared/plots.tsx:289, 297` | Share, league (Ring) | share, league | Chart: bar against the league | open |
| `components/shared/row.tsx:168, 187` | Passes on the text of a row | from the page | Carrier, no text of its own | open |
| `components/shared/share.tsx:10` | "12/20 rounds" behind a percent | share | Label | open |
| `components/shared/share.tsx:70` | "12/20 rounds" | share | Label | open |
| `components/shared/stack.tsx:25` | Text of a part | all parts, colours | Passes on the card of a part: a ring or a cut bar, this part marked | open |
| `components/shared/stat.tsx:110` | Share, cases, league, hint | share, league | Chart: bar against the league | open |
| `components/shared/time-dots.tsx:99` | Time of a dot | seconds, league | Info: rows with clock times | open |
| `components/teams/team-counts.tsx:10` | "24 maps, 10 series" | counts | Label | open |
| `components/map/map-tip.tsx:29` | Frame of the bubble on a map | from the page | Carrier, no text of its own: gets the look of the new card | open |

### Only in Lookout

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/accuracy/where-we-miss.tsx:65` | Steps by end | shares, colours | Chart: ring or cut bar of the ends | open |
| `components/accuracy/where-we-miss.tsx:71` | "12/20" | share | Label | open |
| `components/champions/champion-card.tsx:65` | "When they met: ahead in ..." | share | Label | open |
| `components/champions/champion-card.tsx:98, 179` | Mean of n games; picked with | champion icon, share | Info: champion icon, share | open |
| `components/champions/champion-card.tsx:188` | Ultimates a game | ultimate icon, mean, games | Info: spell icon, 2 values | open |
| `components/champions/champions-body.tsx:65` | Champion, picks by role | champion icon, shares by role | Info: icon, share; Chart: ring of the roles when there are two or more | open |
| `components/dash/widgets.tsx:111, 192` | Champion: picked, won, banned; gold lead | champion icon, shares, league | Info: icon, 3 values; for gold a row with the gap | open |
| `components/dash/widgets.tsx:145` | Player, main champion, won | champion art, two shares | Info: champion icon, 2 values | open |
| `components/draft/champion-grid.tsx:22` | Role name, "Show every role" | role icon | Label | open |
| `components/draft/champion-tile.tsx:22` | Champion, why it is gone | champion icon | Info: champion icon, state | open |
| `components/draft/draft-calls.tsx:71` | Champion, game, taken when open, league | 5 games, share, league | Chart: line over games 1 to 5 | open |
| `components/draft/game-grid.tsx:49, 112` | Champion, share, new in this game | champion icon, share | Info: champion icon, share | open |
| `components/draft/game-tabs.tsx:20` | Champions open, locked list | counts, champion icons | Info: open count, a strip of the locked ones | open |
| `components/draft/lane-map.tsx:35` | Champion, role | champion icon | Info: champion icon, role | open |
| `components/draft/ledger.tsx:56, 123` | Comfort picks left; lane answer | champion icons, gold, share | Info: strips of the open and the gone; gold and meetings | open |
| `components/draft/lock-bar.tsx:38, 51` | Why this champion; what comes later | reasons, shares | Info: champion icon, up to 4 reasons | open |
| `components/draft/next-game.tsx:61` | Champion, "banned" | champion icon | Info: champion icon, state | open |
| `components/draft/phase-timeline.tsx:32` | Phase, step, turn | team side, step | Info without a picture, side mark | open |
| `components/draft/room-controls.tsx:14, 27, 37` | Our list plays for them; undo; start over | none | Label | open |
| `components/draft/seats.tsx:75, 83, 102` | Comfort pick; picked at step | champion icons | Info: champion icon, a strip of what is left | open |
| `components/draft/series-card.tsx:29` | Lane, expected gold, met | two champion icons, gold, share | Info: both icons, 2 values | open |
| `components/draft/series-card.tsx:75` | What the team with the choice takes | text | Note that opens on a press, new surface | open |
| `components/draft/suggestions.tsx:42` | Why this champion | champion icon, reasons | Info: champion icon, up to 4 reasons | open |
| `components/draft/team-top.tsx:24` | Ban, step, champion | champion icon, step | Info: champion icon, step | open |
| `components/draft/win-chance.tsx:38` | Step, chance, gap to the start | chance at every step | Chart: line of the chance, this step marked | open |
| `components/economy/economy-body.tsx:62, 73, 84, 108, 167, 193` | Gold by minute; lanes; creeps; plates; wards | own, league, minutes | Chart: line over the minutes; bar with the league line for amounts; rows for gold leads | open |
| `components/history/meeting-card.tsx:55` | Game, side, first pick | result, side | Info without a picture, side mark | open |
| `components/items/first-item-strip.tsx:26` | First item time, league, by 12:00 | clock, league, share | Chart: by 12:00 as a bar; the times as rows | open |
| `components/items/items-answer.tsx:152` | Games counted | share | Label | open |
| `components/items/items-body.tsx:84` | First two items, share | item icons, share | Info: both item icons, share | open |
| `components/items/items-body.tsx:95` | Why rune counts are a minimum | text | Note that opens on a press, new surface | open |
| `components/map/vision-areas.tsx:170` | Place, wards a game, league | own, league | Chart: bar with the league line | open |
| `components/map/vision-body.tsx:78` | Share of wards by area | share, league | Chart: bar against the league | open |
| `components/map/vision-time.tsx:47` | Minute, wards a game | all minutes | Chart: line over the minutes | open |
| `components/match/parts.tsx:75` | First objectives, theirs or not | 3 to 5 objectives with marks | Info: objective marks | open |
| `components/matchup/matchup-answer.tsx:82` | Chance on blue and red, games | two chances | Chart: blue and red bars | open |
| `components/matchup/matchup-blocks.tsx:41` | Why this ban | champion icon, reasons | Info: champion icon, reasons | open |
| `components/matchup/player-pools.tsx:20` | Player, comfort open, games each | champion icons, games | Info: a row for each champion with its icon | open |
| `components/matchup/side-by-game.tsx:35` | Game, two shares | two shares | Chart: two bars | open |
| `components/objectives/early-goals.tsx:66` | Game, opponent, first objectives | badge, marks | Info: badge, objective marks | open |
| `components/objectives/first-inhibitor.tsx:39, 82` | Share, time, league; lanes took and lost | shares, clocks | Chart: bar with the league line; the times as rows | open |
| `components/objectives/firsts.tsx:30` | Taken first, league | share, league, clock | Chart: bar against the league | open |
| `components/objectives/jungle-body.tsx:83, 159` | Start side, league by side; first camp time | share, league, champion icon, clock | Chart: bars for start; Info: champion icon, time | open |
| `components/objectives/jungle-body.tsx:113` | "Median of n games" | games | Label | open |
| `components/objectives/objectives-body.tsx:55, 76` | Objective time, macro numbers, league | clock or value, league | Rows for clock times; a bar with the league line for amounts | open |
| `components/objectives/timeline.tsx:40` | Turret time, league | clock, league, games | Info: 3 values | open |
| `components/objectives/turret-map.tsx:44` | Turret taken or lost, time | share, league, clock | Chart: bar against the league, time as a row | open |
| `components/players/player-card.tsx:67, 147` | Player on champion: picked, won, when open | champion icon, 3 shares | Info: champion icon, 3 values | open |
| `components/players/player-card.tsx:125` | How often he took his main when open | share | Label | open |
| `components/players/player-card.tsx:171` | Why the player is known for it | text | Note that opens on a press, new surface | open |
| `components/players/player-card.tsx:205` | "Picked when open: ..." | none | Label | open |
| `components/players/players-body.tsx:42` | Player, played, top champion | champion icon, share | Info: champion icon, 2 values | open |
| `components/players/trait-list.tsx:59` | Trait, gap to the role, rank | value, rank, field | Info: value, rank, gap; the row already draws the bar | open |
| `components/shared/champion-icon.tsx:37` | Champion name, banned or locked | champion icon | Info: champion icon, name, state | open |
| `components/shared/champion-icon.tsx:139` | "Q: Name" | spell icon, key | Info: spell icon, key, name | open |
| `components/shared/item-icon.tsx:15, 70` | Item, share, what it counts | item icon, share | Info: item icon, share | open |
| `components/shared/lane-leaders.tsx:87` | "Meetings where the asked champion was behind at 15:00" | none | Label | open |
| `components/shared/level-times.tsx:44` | Level time, league, games | clock, league | Info: time, games, gap; the cell prints the rest | open |
| `components/shared/why-text.tsx:80` | Champion, reasons with cases | reasons, shares | Info: champion icon, up to 4 reasons | open |
| `components/start/champion-share.tsx:35` | Champion, share, league | champion icon, share, league | Chart: bar against the league, icon on top | open |
| `components/start/repeats.tsx:21` | Champion, banned or picked, league | champion icon, share, league | Chart: bar against the league, icon on top | open |
| `hooks/use-head-art.ts:56` | Champion, record | picture, share | Info: picture, record | open |
| `components/map/map-explorer.tsx:159` | Wards or kills a game at a spot, league, games | own, league, games | Info without a picture: own and league rows | open |
