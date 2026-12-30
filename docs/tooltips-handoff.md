# Tooltips: handoff

Every tooltip of Lookout is being rebuilt on the branch `refactoor-tooltips`: pictures, icons and small charts in the app's own colours in place of plain text. The same work runs in the sibling app Vantage (`average-67/vantage`, branch of the same name), because about 280 frontend files are byte for byte the same in both repos. This file is for whoever goes on with it. It is updated with every push.

## State

- Wave 0, audit: done. The table is at the end of this file.
- Wave 1, foundation: done. One layer opens and draws every tooltip of the page: labels, cards, the neutral colours, mouse, keyboard and touch.
- Wave 2: done. Cards with pictures, the charts (bars, one cut bar, line, ring), the builders in `lib/stats/tip-cards.ts`, the shared parts, the pictures at the top of a page, the maps and the frame of the app.
- After wave 2 the owner looked at the first cards and set four rules (see "The four rules"). The shared code follows them. An open tooltip glides from mark to mark inside a tile, as in the shadcn example "Tooltip - Advanced".
- Wave 3, the texts of the pages: in work. The table says for each place whether it is done. A place that is open still shows its old text, but already without brackets, without the gap in words and with the trophy.
- The page `/design` is being brought up to date at the same time.
- Wave 4, review in the running app by somebody new: open.

The branch starts from `main`. Before the work, on a clean checkout, the type-check, lint, format check, tests and build all passed, so there is no old failure to leave alone.

## What is left

- [ ] Every row of the table below with the state "open": the pages still pass strings with line breaks as `data-tip`. Move each one to a card with a builder.
- [ ] `/design`: samples that look older than the same part on a page, and parts that are missing there.
- [ ] After that, delete what only the old texts need: `tip`, `fewNote`, `gamesLine`, `againstLine`, `gapLine`, `pointsLine` and `shareTip` in `lib/stats/tip.ts`, `clockLine` in `lib/text/format.ts`, `sampleLine` in `lib/stats/count.ts`, the branch for strings in `components/shared/tip-body.tsx`, and the string branch in `components/shared/hero.tsx`.
- [ ] A test that no page writes `data-tip=` itself and that no tooltip holds a bracket or a gap in words.
- [ ] The browser tests (`npm run e2e`) have not run on this branch yet.

## See it

1. Start the API in the repo root: `uv run lol-draft serve` (port 8100, needs a data file in `backend/data/`).
2. In `frontend/`: `npm ci`, then `npm run dev`.
3. Open `http://localhost:5173/design` and go to "Tooltips". It shows each type open in place and as something to point at, in the colours of the game and in the neutral ones. The switch at the top of that page shows few games and no games, and it has the switch for dark and light. The numbers there are made up; they are on that page only.

## How it works

| File in `frontend/src/` | What it does |
| -- | -- |
| `lib/stats/tip.ts` | The type `TipCard` and what follows from it: `tipText` (the card as plain lines), `tipWords` (what a screen reader hears), `rowsOf` |
| `lib/stats/tip-cards.ts` | Builders for the usual cards: `shareCard`, `pairCard`, `valueCard`, `partsCard`, `sumCard`, `seriesCard`, `countTip`; for a row of a card: `shareRow` |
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

A share with the league, from a builder. That is most of them:

```tsx
import { tipOn } from '@/lib/app/tips'
import { shareCard } from '@/lib/stats/tip-cards'

<li tabIndex={0} {...tipOn(shareCard('Full buy', buy.won, { unit: 'games', league: buy.league_won }))}>
```

A card of your own. It is plain data, so the page says what it knows and nothing about how it looks:

```tsx
<li
  tabIndex={0}
  {...tipOn({
    title: 'Ahri',
    sub: 'Mid, picked',
    picture: <ChampionIcon name="Ahri" size={36} />,
    value: '39%',
    league: { value: '28%', count: '1,204 games' },
    count: '12/31 games',
    rows: [
      { name: 'Blue side', look: 'bg-rift-blue', value: '54%', note: '7/13 games' },
      { name: 'Red side', look: 'bg-rift-red', value: '28%', note: '5/18 games' },
    ],
  })}
>
```

- Hand over the full card. The layer takes out what the place itself prints and draws (`onlyNew` in `lib/app/tip-target.ts`). It knows a drawn share by the attribute `data-bar`: `ShareBar`, `Ring` and their like have it, a drawing of your own needs `data-bar=""`.
- An element that needs its own `ref` passes it as the second argument, `tipOn(tip, ref)`.
- The thing pointed at must be able to take the keyboard focus when the card says more than the page prints.

Which type:

- **Label**, one line: icon buttons and short hints. Pass a string.
- **Info**: something with an identity (champion, item, player). Picture, name, two to four values.
- **Chart**: a number with a history or a breakdown. The value and one small chart.

The rules for the words and the look are in `docs/design.md` under "Tooltips". The short form: the title says what is counted, the number comes first and its count under it, every number has its sample, and a card uses the colours of the thing pointed at.

## The four rules

The owner set them after looking at the first new cards on the real pages. They win over the table at the end of this file.

1. **A tooltip says what the page does not say.** It never draws again what is drawn under the pointer, and never only repeats the name and the number that stand there. A chart in a card is always a second picture: the parts behind the number, the run behind one step. Where the page knows nothing more, the tooltip is a small label with the samples, "40/47 games", or "2/13 series, 🏆 151 series" where the page prints both percents. Where nothing is left, nothing opens.
2. **No brackets** in a tooltip.
3. **The league is the trophy with its percent right beside the percent of the team**, "85% 🏆 71%". Never the word, never a row of its own. Another side ("the role", another region) stands there by its short name.
4. **No gap in words.** No "14 points more than the league", no "0:32 faster", no "pts". The two numbers say it.

## Decisions

- **No chart library.** There was none, and the owner chose small HTML and SVG charts of our own over adding Recharts. They need no download and take the tokens as they are.
- **No shadcn tooltip or chart part to build on.** `components/ui/` holds hand-written parts in the shadcn shape, but neither of these two. The look of the shadcn chart tooltip is rebuilt with our tokens.
- **One layer for the page, not a component for each tooltip.** A page has up to 250 of them. `tipOn` keeps the card in a `WeakMap`; nothing is drawn until a bubble opens. Radix Tooltip is gone, because it does not open on touch.
- **`data-tip` stays** as the plain text of the card. The browser tests and the check "a percent needs its sample" read it. Only `tipOn` writes it.
- **The bubble can be pointed at.** It stays open while the pointer rests on it (WCAG 2.2, 1.4.13), so somebody with a magnifier can read it. Nothing in it can be clicked.
- **Touch**: a tap opens a tooltip on things that do nothing else. On links and buttons a tap does its job, and holding for 350 ms opens the tooltip.
- **Neutral colours** (`data-tip-theme="neutral"`) are for the frame of the app: sidebar, header, filters, the report editor. Each repo has only the colours of its own game, so the demo shows that game and neutral. For the other game, open the sibling app.
- **The page hands over the full card, the layer takes out what is there already.** So a shared part needs no switch for "the page prints this", and `data-tip` keeps the whole text for tests and screen readers. The first plan kept the bar in the card, also over a row with the same bar; the owner took that back (rule 1).
- **The head of a card is two short lines.** Title on the left and number on the right, then the samples: the one of the team on the left, the one of the league with its trophy on the right. The first head piled everything up on the right and left the space under the title empty; the owner called it strange. For the same reason the note of a row stands right after its number: "63% 🏆 70%, 76/120 rounds".
- **The league is a line, never a second bar.** That is the rule of `docs/design.md`; the first plan said two bars in a few places.
- **Few cases** are faded and say "Fewer than 8" by themselves.

Rows of the table below that changed their type after the owner's OK:

- The four rules changed most rows that say "bar against the league": the page draws that bar already, so the tooltip is the sample as a label, or a second picture that the page does not have.
- Wherever the plan said two bars, one for the team and one for the league, it is one bar with the league line. Leads with a sign and clock times have numbers only.
- A ring has two to four parts. With more parts it is one cut bar.
- Notes behind a title or a word stay popovers that open on a press; only their surface is new.
- Six labels of the report editor are small cards of two lines, because a label holds one line.
- Lists of champions (open, gone, locked) are strips of icons, because up to 40 champions are locked by game 5.
- `players/trait-list.tsx` and `shared/level-times.tsx` are small cards, because the row already draws the bar.


## Known problems

- A small thing with a tooltip inside a card that is one big link does not open it by tap on a phone: the browser gives the tap to the link. What matters there has to be on the card's own tooltip or on the page.
- The bubble on a map cannot be pointed at, and the marks of a map take no keyboard focus. The same numbers are in the list beside the map.
- An open tooltip follows a change of its text. If only its picture changes, it keeps the old picture until it opens again.
- An icon with its own name tooltip inside something bigger that has a tooltip wins when the pointer is on it. `quiet` (its name is already said) or `bare` (no tooltip) on the icon stops that.
- Touch was checked with the touch mode of Chrome, not on a real phone, and the words for screen readers in the page, not with a real screen reader.

## Popover candidates

A tooltip holds nothing to click. These spots want a link or a button and stay `Hint` popovers:

- `components/shared/layout.tsx`, `TitleTip`: the note behind the title of a block. No text there holds a link today.

## Better with new data

These would need a new request or a new picture, so they are not built:

- `components/dash/last-matches.tsx`: the card of a past match could show the score of each game; the history answer has it (`HistorySeries.games`), the card does not use it yet.
- `components/page-head/team-kpis.tsx`: the numbers at the top of a page have no league number to stand beside them, because the answer does not carry one.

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
| `components/app/display-menu.tsx:76` | Name of the look option | name, icon | Label | done |
| `components/app/theme-toggle.tsx:10` | "Switch to light theme" | theme | Label | done |
| `components/app/winter/figures.tsx:70` | Name of what the snowman wears | name | Label | done |
| `components/dash/last-matches.tsx:59` | "6/10 series" | wins, series, order of the last results | Label: the ten results already stand under it | done |
| `components/dash/last-matches.tsx:100` | Opponent, "Won: 2:1" | opponent, badge, score, day | Info: team badge, score | done |
| `components/filters/select.tsx:75` | Why a filter is off, or its hint | text | Label | done |
| `components/page-head/head-art.tsx:49` | Map or champion with its record | picture, wins, share | Info: picture, record | done |
| `components/page-head/head-kpis.tsx:24` | Share, cases, gap to the league | share, league | Chart: bar against the league | done |
| `components/report/board.tsx:282` | "x: the count on the tile it was copied from" | badge | Label | done |
| `components/report/kept.tsx:63` | "Data text: ..." | text | Label | done |
| `components/report/kept.tsx:152` | "Drag to move or copy it, press to move it one place earlier" | none | Label | done |
| `components/report/map-drop.tsx:81` | "Drag it, or use the arrow keys; Delete removes it" | none | Label | done |
| `components/report/panel-parts.tsx:130, 141` | "Undo (Ctrl+Z)", "Redo (Ctrl+Shift+Z)" | none | Label with a key mark | done |
| `components/report/panel.tsx:65` | Name of the entry | name | Label | done |
| `components/report/section-frame.tsx:74, 88, 99, 110` | Drag, copy, back to the data, delete | title | Label | done |
| `components/report/sheet-theme.tsx:47` | Name of the accent | name, colour | Label with a colour dot | done |
| `components/shared/bars.tsx:170, 269` | Name, cases, gap to the league (or two teams) | share, league, icon | Chart: bar against the league; two bars for PairBars | done |
| `components/shared/bento.tsx:211, 221` | "Whole row", "Smaller", "Drag to move" | none | Label | done |
| `components/shared/call-cards.tsx:156` | "12/20 rounds" | share, league | Chart: bar against the league | done |
| `components/shared/columns.tsx:85, 92` | Step text from the page | parts with value and colour | Passes on the card of a step: its parts as a ring or a cut bar | done |
| `components/shared/date-text.tsx:9` | Full date | date | Label | done |
| `components/shared/gap-chart.tsx:126` | Step text from the page | all steps with gaps | Passes on the card of a step: the amounts behind the gap | done |
| `components/shared/gap-list.tsx:68` | Value, gap to the league, sample | value, league, icon | Rows: own, league, gap; a bar only for amounts | done |
| `components/shared/heat-cell.tsx:33, 43` | Row and column, cases | share | Chart: one bar | done |
| `components/shared/hero.tsx:144` | Text of a headline number | share or value, league, sample | Chart when it is a share, else Info without a picture | done |
| `components/shared/hero.tsx:286, 290` | "12/20 rounds" | share | Label | done |
| `components/shared/holds-up.tsx:41` | Test result in words | result, ours, guess, sample | Chart: our score beside a guess, one line of words | done |
| `components/shared/icon-shares.tsx:29` | Name, cases, league | icon, share, league | Info: icon, share, league | done |
| `components/shared/layout.tsx:19` | What a block says and how it counts | lead and sub texts | Note that opens on a press, new surface. Some texts hold links, so it stays a popover | done |
| `components/shared/league.tsx:15` | "League" | none | Label | done |
| `components/shared/legend.tsx:29` | What the mark means | name, colour | Label with its colour mark | done |
| `components/shared/photo-tile.tsx:77, 86` | Text from the page | picture, share | Info: rows only, the tile already shows the picture | done |
| `components/shared/photo-tile.tsx:56` | "12/20" | share | Label | done |
| `components/shared/pick-tiles.tsx:60` | Text from the page | picture, share | Info: rows only | done |
| `components/shared/player-flag.tsx:33` | Country name | flag | Label with the flag | done |
| `components/shared/plots.tsx:67` | Text from the page (Plot) | values with colours, picture | Chart: bars, one row for each value | done |
| `components/shared/plots.tsx:153, 351` | Name, two shares or a part of a whole (Mirror, SplitRing) | shares, colours | Chart: two bars; a ring for SplitRing | done |
| `components/shared/plots.tsx:289, 297` | Share, league (Ring) | share, league | Chart: bar against the league | done |
| `components/shared/row.tsx:168, 187` | Passes on the text of a row | from the page | Carrier, no text of its own | done |
| `components/shared/share.tsx:10` | "12/20 rounds" behind a percent | share | Label | done |
| `components/shared/share.tsx:70` | "12/20 rounds" | share | Label | done |
| `components/shared/stack.tsx:25` | Text of a part | all parts, colours | Passes on the card of a part: a ring or a cut bar, this part marked | done |
| `components/shared/stat.tsx:110` | Share, cases, league, hint | share, league | Chart: bar against the league | done |
| `components/shared/time-dots.tsx:99` | Time of a dot | seconds, league | Info: rows with clock times | done |
| `components/teams/team-counts.tsx:10` | "24 maps, 10 series" | counts | Label | done |
| `components/map/map-tip.tsx:29` | Frame of the bubble on a map | from the page | Carrier, no text of its own: gets the look of the new card | done |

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
| `components/shared/champion-icon.tsx:37` | Champion name, banned or locked | champion icon | Info: champion icon, name, state | done |
| `components/shared/champion-icon.tsx:139` | "Q: Name" | spell icon, key | Info: spell icon, key, name | done |
| `components/shared/item-icon.tsx:15, 70` | Item, share, what it counts | item icon, share | Info: item icon, share | done |
| `components/shared/lane-leaders.tsx:87` | "Meetings where the asked champion was behind at 15:00" | none | Label | open |
| `components/shared/level-times.tsx:44` | Level time, league, games | clock, league | Info: time, games, gap; the cell prints the rest | open |
| `components/shared/why-text.tsx:80` | Champion, reasons with cases | reasons, shares | Info: champion icon, up to 4 reasons | open |
| `components/start/champion-share.tsx:35` | Champion, share, league | champion icon, share, league | Chart: bar against the league, icon on top | open |
| `components/start/repeats.tsx:21` | Champion, banned or picked, league | champion icon, share, league | Chart: bar against the league, icon on top | open |
| `hooks/use-head-art.ts:56` | Champion, record | picture, share | Info: picture, record | done |
| `components/map/map-explorer.tsx:159` | Wards or kills a game at a spot, league, games | own, league, games | Info without a picture: own and league rows | done |
