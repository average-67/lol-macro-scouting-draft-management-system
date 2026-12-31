# Tooltips: handoff

Every tooltip of Lookout was rebuilt on the branch `refactoor-tooltips`: pictures, icons and small charts in the app's own colours in place of plain text. The same work was done in the sibling app Vantage (`average-67/vantage`, branch of the same name), because about 300 source and test files of the frontend are byte for byte the same in both repos. This file is for whoever goes on with it. It is updated with every push.

## State

- Wave 0, audit: done. The table is at the end of this file.
- Wave 1, foundation: done. One layer opens and draws every tooltip of the page: labels, cards, the neutral colours, mouse, keyboard and touch.
- Wave 2: done. Cards with pictures, the charts (bars, one cut bar, line, ring), the builders in `lib/stats/tip-cards.ts`, the shared parts, the pictures at the top of a page, the maps and the frame of the app.
- Wave 3, the texts of the pages: done for every row of the table. The old helpers for texts with line breaks are deleted, and `tests/design-kit.test.ts` fails when a page writes `data-tip` or a native `title` itself.
- While the pages were in work the owner looked at them and set six rules (see "The six rules"). All pages follow them.
- `/design` shows every shared part as the pages draw it now, with the tooltips next to it.
- After the pages came more wishes of the owner, all built: one look for the two teams of the left bar and for the cards of `/teams`, a light along the edge of those cards and of every tile, Head to head and the match report without the button "The other team is not in the data", and no text in a tooltip larger than its title.
- Wave 4, review in the running app: done, in four rounds, by agents that wrote none of this. They looked at the facts of every card, at the pages as a coach, as a designer and as the next developer, at the code, at other teams and other states of the pages, at mouse, finger, keyboard and the words for a screen reader, and at the fixes themselves. What they found is fixed or stands under "Known problems".
- The owner asked for the pull request into `main` on 2026-12-31. Both apps go in together, because they share the files.
- `main` is merged in up to #176. Type-check, lint, format check, unit tests and build pass.
- Browser tests (`npm run e2e`), run once at the end on the finished build: 29 of 44 pass, 15 fail. The same 15 fail on `main` with the same data, so none is new; see "Known problems". After the last wishes the tests of the pages they changed (`teams`, `matchup`, `report`, `start`) ran again on the new build: 13 of 15 pass, and the two that fail are among the 15.

The branch starts from `main`. Before the work, on a clean checkout, the type-check, lint, format check, tests and build all passed, so there is no old failure to leave alone.

## What is left

- [ ] A person who reads the code. The reviews were done by agents; besides the owner nobody has read it yet.
- [ ] A real phone: tap, hold for 350 ms, scroll with a tooltip open (`lib/app/tip-events.ts`, `touch`). Only the touch mode of Chrome was used.
- [ ] A real screen reader (`lib/app/tip-events.ts`, `describer`; the words come from `tipWords` in `lib/stats/tip.ts`). Only the words in the page and the accessibility tree of Chrome were read.
- [ ] The list "Popover candidates": decide which of them get a link. The list says what each of them needs.
- [ ] The list "Better with new data": each point says what it needs.
- [ ] The texts of pages under "Known problems" that were wrong before this work: `components/economy/economy-body.tsx`.

## See it

1. Have a data file: `backend/data/app.duckdb`. It is not in git. "Run it" in README.md says how `ingest` and `export` make it from the GRID files.
1. Start the API in the repo root: `uv run lol-draft serve` (port 8100).
1. In `frontend/`: `npm ci`, then `npm run dev`. The dev server gets its data from port 8100 (`server.proxy` in `frontend/vite.config.ts`).
1. Open `http://localhost:5173/design` and go to "Tooltips". It shows each type open in place and as something to point at, in the colours of the game and in the neutral ones. The switch at the top of that page shows few games and no games, and it has the switch for dark and light. The numbers there are made up; they are on that page only.

## How it works

| File in `frontend/src/` | What it does |
| -- | -- |
| `lib/stats/tip.ts` | The type `TipCard` and what follows from it: `tipText` (the card as plain lines), `tipWords` (what a screen reader hears), `rowsOf` |
| `lib/stats/tip-cards.ts` | Builders for the usual cards: `shareCard`, `pairCard`, `valueCard`, `partsCard`, `sumCard`, `seriesCard`, `countTip`; for a row of a card `shareRow`, and `rowOf` to turn a card into a row; for a cell with two numbers `cellCard`, which takes the card of each half (`HalfTips`) |
| `lib/app/tips.ts` | `tipOn(tip)`: what a page spreads on an element to give it a tooltip |
| `components/shared/tip-layer.tsx` | The one bubble of the page: which tooltip, when, where. Mounted in `components/app/shell.tsx` |
| `lib/app/tip-target.ts` | Which element answers the pointer, and `onlyNew`: what stands at the place is left out of the card |
| `lib/app/tip-events.ts` | When it opens and closes: mouse, keyboard, touch, scrolling |
| `components/shared/tip-body.tsx` | Draws a label or a card |
| `components/shared/tip-chart.tsx` | Draws the four small charts: bars, one cut bar, line, ring |
| `components/shared/hint.tsx` | `Tip` wraps one child. `Hint` is something else: the longer note behind a title or a word. It is a popover and opens under the mouse, on focus and on a tap |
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

<li tabIndex={0} {...tipOn(shareCard('Won', combo.won, { unit: 'games', league: combo.league_won }))}>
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
- A row with several bars or numbers: give each of them its own `tipOn`, and the row a card with `parts`, so one stop of the keyboard gets them all. `PairBars` in `components/shared/bars.tsx` does that, and `Plot` takes `barTips` and `noteTip`.
- An element that needs its own `ref` passes it as the second argument, `tipOn(tip, ref)`.
- The thing pointed at must be able to take the keyboard focus when the card says more than the page prints.

Which type:

- **Label**, one line: icon buttons and short hints. Pass a string.
- **Info**: something with an identity (champion, item, player). Picture, name, two to four values.
- **Chart**: a number with a history or a breakdown. The value and one small chart.

The rules for the words and the look are in `docs/design.md` under "Tooltips". The short form: the title on the left says what is counted, the number stands on the right of the same line, its sample under it, every number has a sample, and a card uses the colours of the thing pointed at.

## The six rules

The owner set them while looking at the new cards on the real pages. They win over the table at the end of this file.

- **Rule 1. A tooltip says what the page does not say.** It never draws again what is drawn under the pointer, and never only repeats the name and the number that stand there. A chart in a card is always a second picture: the parts behind the number, the run behind one step. Where the page knows nothing more, the tooltip is a small label with the samples, "40/47 games", or "2/13 series, 🏆 151 series" where the page prints both percents. Where nothing is left, nothing opens.
- **Rule 2. No brackets** in a tooltip.
- **Rule 3. The league is the trophy with its percent right beside the percent of the team**, "85% 🏆 71%". Never the word, never a row of its own. Another side ("the role", another region) stands there by its short name.
- **Rule 4. No gap in words.** No "14 points more than the league", no "0:32 faster", no "pts". The two numbers say it.
- **Rule 5. A calm head.** The title on the left and the number on the right of one line, the samples on the line under it. In a row the sample of the team stands behind both percents: "63% 🏆 70% 76/120 rounds". Nothing is larger than the title, which is 14 px (`text-body`), and `tests/design-kit.test.ts` checks that.
- **Rule 6. One tooltip, one thing.** It speaks for the thing under the pointer. On the game icon with "142" it says "Games", not "142 games, 53 series". Every bar of a plot, every name and every percent has its own. A card may add one thing more, the parts behind this number or one comparison, and only what the widget does not print.

## Decisions

- **No chart library.** There was none, and the owner chose small HTML and SVG charts of our own over adding Recharts. They need no download and take the tokens as they are.
- **No shadcn tooltip or chart part to build on.** `components/ui/` holds hand-written parts in the shadcn shape, but neither of these two. The look of the shadcn chart tooltip is rebuilt with our tokens.
- **One layer for the page, not a component for each tooltip.** A page has up to about 450 of them. `tipOn` keeps the card in a `WeakMap`; nothing is drawn until a bubble opens. Radix Tooltip is gone, because it does not open on touch.
- **`data-tip` stays** as the plain text of the card. The browser tests and the check "a percent needs its sample" read it. Only `tipOn` writes it.
- **The bubble can be pointed at.** It stays open while the pointer rests on it (WCAG 2.2, 1.4.13), so somebody with a magnifier can read it. Nothing in it can be clicked.
- **Touch**: a tap opens a tooltip on things that do nothing else. On links and buttons a tap does its job, and holding for 350 ms opens the tooltip.
- **Neutral colours** (`data-tip-theme="neutral"`) are for the frame of the app: sidebar, header, filters, the report editor. Each repo has only the colours of its own game, so the demo shows that game and neutral. For the other game, open the sibling app.
- **The page hands over the full card, the layer takes out what is there already.** So a shared part needs no switch for "the page prints this", and `data-tip` keeps the whole text for tests and screen readers. The first plan kept the bar in the card, also over a row with the same bar; the owner took that back (rule 1).
- **A row is one stop for the keyboard.** The pointer gets the small tooltip of the part it is on. Somebody with a keyboard would need five stops in one row for that, so the card of the row carries them as `parts`, and only the keyboard reads those.
- **A cell with two numbers, "3 × 5", has two tooltips.** Each half says whose number it is (`HalfTips`), and `cellCard` puts both into the card of the cell for the keyboard. The left half of the cell belongs to the left number and the right half to the right one, so a finger does not have to hit the digits; for that the cell needs the class `relative` (`Counts` in `components/shared/pair-counts.tsx`).
- **Escape closes one thing at a time**: an open tooltip first, then a place pinned on a map. An open dialog, a menu or a drag takes the key before that place does. Pressing a button with Enter or Space closes its tooltip, the same as a click.
- **A link or a button over a whole row does not hide the parts.** The layer looks under it (`underPointer` in `lib/app/tip-target.ts`), so a bar or a flag in such a row still answers the pointer and the finger. Where nothing under it has a tooltip, as on the call cards of Start, the link opens its own.
- **The league is a line, never a second bar.** That is the rule of `docs/design.md`; the first plan said two bars in a few places.
- **A row has its own field for the league** (`league` in `TipRow`), so the sample behind it is always the one of the team. A row that knows only the league shows its percent with the trophy in the place of the number.
- **A label stands near the mouse.** On a wide row or a high column the bubble opens where the pointer is, not in the middle of the thing (`near` in `lib/app/tip-place.ts`).
- **A date opens a tooltip only when there was news on that day**, a new patch or a new five. The day itself is on the page.
- **A flag names its country only.** The region follows from it.
- **Few cases** are faded and say "Fewer than 8" by themselves.
- **For the keyboard a card stands over the thing or under it, and beside it where a low window has no room for either** (`placeTip` in `lib/app/tip-place.ts`). Where it would still cover a large thing, it stands at the part of it that has the focus. A note stands beside its title, over it in a window under 1024 px, and a long one scrolls.
- **The two teams of the left bar are one part** (`components/app/side-team.tsx`): the same card and the same hover, only the size differs. The cross on the right says that a click chooses another team. It shows under the mouse, on focus and always on a touch screen. The opponent keeps its colours on pages that do not use it. The cards of `/teams` answer like the rows of "Last matches", and a light follows the pointer along their edge like on a widget (`lib/app/edge-light.ts`). Every tile has that light, a link or not. The owner wanted no arrows on any of these cards.
- **Head to head and the match report without an opponent show the list of teams and nothing else.** The button "The other team is not in the data" and its sentence are gone; the owner wanted them out. A report that somebody edited for such an opponent is still in their browser (`report-draft:lol:<team>:none:<window>`), but no page opens it any more.
- **"Past meetings" is one card in both apps** (`components/history/meeting-card.tsx`, the same file): the date, the score, a square for each game and a picture. What differs is in `components/history/meeting-parts.tsx`: the picture (the first champion they picked) and the tooltip of a square.

Rows of the table below that changed their type after the owner's OK:

- The six rules changed most rows that say "bar against the league": the page draws that bar already, so the tooltip is the sample as a label.
- A row that says "Info" with a picture has no picture where the same one stands under the pointer. A name of an icon is a label, without its icon.
- A row with "4 values" or "5 values" is now one value with its sample. The other values are neighbours on the page, and each has its own tooltip.
- Wherever the plan said two bars, one for the team and one for the league, it is one bar with the league line. Leads with a sign and clock times have numbers only.
- A ring has two to four parts. With more parts it is one cut bar. One page draws it: a champion played in several roles on Champions.
- Notes behind a title or a word stay popovers (`Hint`), because they are longer than a tooltip. They open under the mouse, on focus and on a tap; their surface is new.
- Six labels of the report editor are small cards of two lines, because a label holds one line.
- `components/teams/team-counts.tsx`: "Maps" and "Series" on the two icons. How often two teams have met is the tooltip of the tile on the page that chooses the opponent.
- Lists of champions (open, gone) are strips of icons. The strip of the locked champions left the tabs of the draft: the page shows them under it.
- `players/trait-list.tsx` is a small card, because the row already draws the bar. `shared/level-times.tsx` is the sample alone, because the row prints everything else.
- `shared/why-text.tsx` gives every reason that the place does not print, one row each. The league is one of the reasons and not a percent beside the one of the team: it counts the bans of both teams in a game, the team only its own.
- `matchup/side-by-game.tsx` and the "A × B" cells of the draft: each half has its own tooltip.

## Known problems

- On a card or a row that is one link, a tap follows the link. Holding for 350 ms opens the tooltip of the part under the finger (`touch` in `lib/app/tip-events.ts`). Nobody tells a visitor that, so what matters has to stand on the page.
- The bubble on a map cannot be pointed at (`components/map/map-tip.tsx`). The spots of the maps take no keyboard focus; the lists beside the map have the same places.
- On a tall picture tile the card stands about 70 px above the mouse, and on the way to it the mouse crosses other parts of the tile, whose tooltip then takes its place (`REACH` in `lib/app/tip-place.ts`). On graphs, rows and icons the way straight up leads onto the card.
- An open tooltip follows a change of its text (`watch` in `lib/app/tip-events.ts`). If only its picture changes, it keeps the old picture until it opens again.
- An icon inside something bigger that has a tooltip opens its own name when the pointer is on it. The bigger tooltip wins only when it, or the text beside the icon, says that name already (`innermost` in `lib/app/tip-target.ts`; the card of an icon has `quiet: true` for that). `bare` on `ChampionIcon` and `quiet` on `ItemIcon` leave the icon without a tooltip. `quiet` on `ChampionIcon` is something else: it draws the champion as locked.
- `docs/design.md` lists the shared parts of both apps. `Mirror`, `SplitRing` and `Columns` are drawn by the sibling app only, so `/design` of this app leaves them out as samples (`components/design/game-lists.ts`). `Columns` still stands in the sample "Tooltip, advanced".
- The words of the two icons on a team card, "Games" and "Series", open under the mouse and under a finger that holds, not by keyboard: the card is one link and so one stop. A screen reader hears both counts with their words.
- Two notes (`Hint`) can be open at once, one by the focus and one under the mouse. It is the same on `main`.
- Touch was checked with the touch mode of Chrome, not on a real phone, and the words for screen readers in the page, not with a real screen reader.
- Which half of a cell with two numbers answers the pointer was checked in a browser only. The unit tests run in jsdom, which has no layout.
- In a very low window (640 by 400) a card can cover the thing that has the focus, where no side of it has room: the button of a champion on Draft. Escape closes it.
- Fifteen browser tests fail here and on `main`. Nine are the check "a percent needs its sample" (`e2e/smoke.ts`): in the full run it found 27 percents, on `main` 39, and none that `main` did not have. Five tests, three of `e2e/draft.spec.ts` and one each of `e2e/accuracy.spec.ts` and `e2e/forecast.spec.ts`, wait for a count written as "1 of 20"; the pages write "1/20" now. One test of `e2e/champions.spec.ts` looks for a picture with a name in the button of a champion, and there is none. What these tests check after that point is not covered.
- `components/shared/lane-leaders.tsx` has no sample on `/design`: it asks the API for its list by itself.
- No page draws `components/start/champion-share.tsx`, here or on `main`, and `components/shared/heat-cell.tsx` is drawn by the sibling app only. Both have the new tooltips all the same.

Texts on the pages that look wrong and were so before this work. They are not tooltips, so they are as they were:

- `farmGaps` in `components/economy/economy-body.tsx`: the row of the creeps says 142 games, its mean is over the games that have the number, 114.
- The word of a `Hint` (`components/players/player-card.tsx`, `components/draft/series-card.tsx`) has no sign that there is a note behind it.

## Popover candidates

A tooltip holds nothing to click. These spots want a link or a button and stay `Hint` popovers:

Notes today (`Hint` in `components/shared/hint.tsx`). A link can go into their text, but first `onBlur` there has to let the focus move into the note: today the note closes as soon as its word loses the focus. No text holds a link yet.

- `components/shared/layout.tsx`, `TitleTip`: the note behind the title of a block.
- `components/draft/series-card.tsx`, `components/items/items-body.tsx` and `components/players/player-card.tsx`: what the team with the choice takes, why the rune counts are a minimum, why a player is known for something.

Plain tooltips today (`tipOn`). The thing itself would become a link:

- `components/history/meeting-card.tsx`: the square of a game could open that game on the match page. The card around it already opens the match.

## Better with new data

What a tooltip could also say. Most of it needs a new request, a new picture or a new field in an answer, so it is not built:

- `components/dash/last-matches.tsx`: the card of a past match could show who won each game. This one needs nothing new: the page has it already (`HistorySeries.games`). It is a choice about how much that card should hold.
- `components/page-head/team-kpis.tsx`: at the top of a page only "Won on blue" has the league beside it, because the answer carries no other league number.
- Objectives, `components/objectives/first-inhibitor.tsx` and `components/objectives/jungle-body.tsx`: how often the league takes the first inhibitor, and the start of the jungle by side for this team.
- Economy, `components/economy/economy-body.tsx`: the gold lead by minute for each lane.
- Champions, `components/champions/champions-body.tsx`: who beats a champion in lane, on its tile. The API has it (`useLaneCounters`, behind "Who beats it in lane?" on the same page), but the tiles would need one request for each champion.
- Draft, `components/draft/win-chance.tsx`: what was picked at each step of the chance to win.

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

A push runs the frontend tests, and the Python tests only when something in `backend/`, `contract/` or the Python lock files changed (`prek.toml`). Before this branch it ran them every time; the CI still does.

The app needs no gitignored env file, so there is no `.worktreeinclude`. Agents worked in `.claude/worktrees/`, which git ignores.

## The table: every tooltip before the work

Line numbers are those of the branch point on `main` (7674e98c). Paths are under `frontend/src/`.

### Shared parts, the same file in both apps

| Where | Text before | Data there | Type | State |
| -- | -- | -- | -- | -- |
| `components/app/display-menu.tsx:76` | Name of the look option | name, icon | Label | done |
| `components/app/sidebar-context.tsx:104` | "Change the opponent: NRG", or "Choose the next opponent" | name of the opponent | Label | done |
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
| `components/shared/layout.tsx:19` | What a block says and how it counts | lead and sub texts | Note, new surface. Too long for a tooltip, so it stays a popover | done |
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
| `components/accuracy/where-we-miss.tsx:65` | Steps by end | shares, colours | Chart: ring or cut bar of the ends | done |
| `components/accuracy/where-we-miss.tsx:71` | "12/20" | share | Label | done |
| `components/champions/champion-card.tsx:65` | "When they met: ahead in ..." | share | Label | done |
| `components/champions/champion-card.tsx:98, 179` | Mean of n games; picked with | champion icon, share | Info: champion icon, share | done |
| `components/champions/champion-card.tsx:188` | Ultimates a game | ultimate icon, mean, games | Info: spell icon, 2 values | done |
| `components/champions/champions-body.tsx:65` | Champion, picks by role | champion icon, shares by role | Info: icon, share; Chart: ring of the roles when there are two or more | done |
| `components/dash/widgets.tsx:111, 192` | Champion: picked, won, banned; gold lead | champion icon, shares, league | Info: icon, 3 values; for gold a row with the gap | done |
| `components/dash/widgets.tsx:145` | Player, main champion, won | champion art, two shares | Info: champion icon, 2 values | done |
| `components/draft/champion-grid.tsx:22` | Role name, "Show every role" | role icon | Label | done |
| `components/draft/champion-tile.tsx:22` | Champion, why it is gone | champion icon | Info: champion icon, state | done |
| `components/draft/draft-calls.tsx:71` | Champion, game, taken when open, league | 5 games, share, league | Chart: line over games 1 to 5 | done |
| `components/draft/game-grid.tsx:49, 112` | Champion, share, new in this game | champion icon, share | Info: champion icon, share | done |
| `components/draft/game-tabs.tsx:20` | Champions open, locked list | counts, champion icons | Info: open count, a strip of the locked ones | done |
| `components/draft/lane-map.tsx:35` | Champion, role | champion icon | Info: champion icon, role | done |
| `components/draft/ledger.tsx:56, 123` | Comfort picks left; lane answer | champion icons, gold, share | Info: strips of the open and the gone; gold and meetings | done |
| `components/draft/lock-bar.tsx:38, 51` | Why this champion; what comes later | reasons, shares | Info: champion icon, up to 4 reasons | done |
| `components/draft/next-game.tsx:61` | Champion, "banned" | champion icon | Info: champion icon, state | done |
| `components/draft/phase-timeline.tsx:32` | Phase, step, turn | team side, step | Info without a picture, side mark | done |
| `components/draft/room-controls.tsx:14, 27, 37` | Our list plays for them; undo; start over | none | Label | done |
| `components/draft/seats.tsx:75, 83, 102` | Comfort pick; picked at step | champion icons | Info: champion icon, a strip of what is left | done |
| `components/draft/series-card.tsx:29` | Lane, expected gold, met | two champion icons, gold, share | Info: both icons, 2 values | done |
| `components/draft/series-card.tsx:75` | What the team with the choice takes | text | Note, new surface | done |
| `components/draft/suggestions.tsx:42` | Why this champion | champion icon, reasons | Info: champion icon, up to 4 reasons | done |
| `components/draft/team-top.tsx:24` | Ban, step, champion | champion icon, step | Info: champion icon, step | done |
| `components/draft/win-chance.tsx:38` | Step, chance, gap to the start | chance at every step | Chart: line of the chance, this step marked | done |
| `components/economy/economy-body.tsx:62, 73, 84, 108, 167, 193` | Gold by minute; lanes; creeps; plates; wards | own, league, minutes | Chart: line over the minutes; bar with the league line for amounts; rows for gold leads | done |
| `components/history/meeting-card.tsx:55` | Game, side, first pick | result, side | Info without a picture, side mark | done |
| `components/items/first-item-strip.tsx:26` | First item time, league, by 12:00 | clock, league, share | Chart: by 12:00 as a bar; the times as rows | done |
| `components/items/items-answer.tsx:152` | Games counted | share | Label | done |
| `components/items/items-body.tsx:84` | First two items, share | item icons, share | Info: both item icons, share | done |
| `components/items/items-body.tsx:95` | Why rune counts are a minimum | text | Note, new surface | done |
| `components/map/vision-areas.tsx:170` | Place, wards a game, league | own, league | Chart: bar with the league line | done |
| `components/map/vision-body.tsx:78` | Share of wards by area | share, league | Chart: bar against the league | done |
| `components/map/vision-time.tsx:47` | Minute, wards a game | all minutes | Chart: line over the minutes | done |
| `components/match/parts.tsx:75` | First objectives, theirs or not | 3 to 5 objectives with marks | Info: objective marks | done |
| `components/matchup/matchup-answer.tsx:82` | Chance on blue and red, games | two chances | Chart: blue and red bars | done |
| `components/matchup/matchup-blocks.tsx:41` | Why this ban | champion icon, reasons | Info: champion icon, reasons | done |
| `components/matchup/player-pools.tsx:20` | Player, comfort open, games each | champion icons, games | Info: a row for each champion with its icon | done |
| `components/matchup/side-by-game.tsx:35` | Game, two shares | two shares | Chart: two bars | done |
| `components/objectives/early-goals.tsx:66` | Game, opponent, first objectives | badge, marks | Info: badge, objective marks | done |
| `components/objectives/first-inhibitor.tsx:39, 82` | Share, time, league; lanes took and lost | shares, clocks | Chart: bar with the league line; the times as rows | done |
| `components/objectives/firsts.tsx:30` | Taken first, league | share, league, clock | Chart: bar against the league | done |
| `components/objectives/jungle-body.tsx:83, 159` | Start side, league by side; first camp time | share, league, champion icon, clock | Chart: bars for start; Info: champion icon, time | done |
| `components/objectives/jungle-body.tsx:113` | "Median of n games" | games | Label | done |
| `components/objectives/objectives-body.tsx:55, 76` | Objective time, macro numbers, league | clock or value, league | Rows for clock times; a bar with the league line for amounts | done |
| `components/objectives/timeline.tsx:40` | Turret time, league | clock, league, games | Info: 3 values | done |
| `components/objectives/turret-map.tsx:44` | Turret taken or lost, time | share, league, clock | Chart: bar against the league, time as a row | done |
| `components/players/player-card.tsx:67, 147` | Player on champion: picked, won, when open | champion icon, 3 shares | Info: champion icon, 3 values | done |
| `components/players/player-card.tsx:125` | How often he took his main when open | share | Label | done |
| `components/players/player-card.tsx:171` | Why the player is known for it | text | Note, new surface | done |
| `components/players/player-card.tsx:205` | "Picked when open: ..." | none | Label | done |
| `components/players/players-body.tsx:42` | Player, played, top champion | champion icon, share | Info: champion icon, 2 values | done |
| `components/players/trait-list.tsx:59` | Trait, gap to the role, rank | value, rank, field | Info: value, rank, gap; the row already draws the bar | done |
| `components/shared/champion-icon.tsx:37` | Champion name, banned or locked | champion icon | Info: champion icon, name, state | done |
| `components/shared/champion-icon.tsx:139` | "Q: Name" | spell icon, key | Info: spell icon, key, name | done |
| `components/shared/item-icon.tsx:15, 70` | Item, share, what it counts | item icon, share | Info: item icon, share | done |
| `components/shared/lane-leaders.tsx:87` | "Meetings where the asked champion was behind at 15:00" | none | Label | done |
| `components/shared/level-times.tsx:44` | Level time, league, games | clock, league | Info: time, games, gap; the cell prints the rest | done |
| `components/shared/why-text.tsx:80` | Champion, reasons with cases | reasons, shares | Info: champion icon, up to 4 reasons | done |
| `components/start/champion-share.tsx:35` | Champion, share, league | champion icon, share, league | Chart: bar against the league, icon on top | done |
| `components/start/repeats.tsx:21` | Champion, banned or picked, league | champion icon, share, league | Chart: bar against the league, icon on top | done |
| `hooks/use-head-art.ts:56` | Champion, record | picture, share | Info: picture, record | done |
| `components/map/map-explorer.tsx:159` | Wards or kills a game at a spot, league, games | own, league, games | Info without a picture: own and league rows | done |
