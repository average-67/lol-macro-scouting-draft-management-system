# Design system

The app's look in one place: every colour, font, size, space, corner, shadow and motion comes from a token in `frontend/src/styles/index.css` (motion in `motion.css`). The hidden page `/design` shows them, and under them every part the pages are built from, with sample numbers.

The VALORANT sister app shares this system: the same components, sizes, spaces and motion. The colours, the letter in the sign and the art are this app's own.

Direction: calm and analytical, cool and neutral, retro through pixel ornaments (dithered bands, pixel art), never through fonts. Dark and light are one app: the same parts, sizes and accent. Dark is black, light is a soft grey; only the colours change.

## The kit

`/design` is the one place to look before drawing anything (`routes/design.tsx`, `components/design/`): answers, cards, plots, tables, the pictures of the game, controls, states and tooltips, each with what it is for and what it needs. A switch on top shows every part full, with few games, with none, and loading.

- Pages use only these parts. `tests/design-kit.test.ts` fails when a page draws its own table or its own bar.
- One bar for every share: `ShareBar`, from zero, the league as a line, faded under 8. `BarList`, `PairBars`, `PhotoTile`, `IconShares` and `Stat` are built on it.
- A new part goes into the kit first, with its few-games and empty states. Each sample stands in one frame (`Spec` in `components/design/spec.tsx`): the question it answers, the name of the part and what it needs. `tests/design-kit.test.ts` fails when a page imports a shared part that `/design` does not show.

## Colour

One ladder of twelve greys (`--ink-1` to `--ink-12`), the same in both apps, and teal as the accent and champagne gold as the second colour. The light theme is a soft grey, never white, with near-black text and the accent darkened until it passes AA. One accent marks what matters: bars, buttons and the chosen thing. Beside it each subject has a tone, set by its mark (see Tones). Components use the role names below, never a hex value.

| Role (token) | Dark | Light | Use |
| -- | -- | -- | -- |
| `background` | `#000000` | `#d2d6db` | the page |
| `card` | `#0b0b0d` | `#e8ebee` | cards, the header |
| `raised` | `#151518` | `#dce0e5` | chips, popovers, inputs |
| `secondary` | `#0a323c` | `#cdd2d8` | the chosen part of a segment |
| `border` | `#1f1f23` | `#bfc5cc` | 1 px lines |
| `line-strong` | `#445466` | `#a3abb5` | hovered or strong lines |
| `foreground` | `#eef0f3` | `#11161c` | text |
| `muted-foreground` | `#b4bac2` | `#363f4a` | secondary text |
| `faint` | `#868e99` | `#4c5662` | labels, hints |
| `brand` | `#0be0cf` | `#006a76` | accent, selected |
| `accent-text` | `#0be0cf` | `#005660` | text in the accent colour |
| `gold` | `#dfc590` | `#63491a` | the second colour: contacts in the sign |
| `side-1` | `#0397ab` | `#005a82` | blue side |
| `side-2` | `#0be0cf` | `#006a76` | red side |
| `chart-1` | `#0be0cf` | `#007f8e` | first series |
| `chart-2` | `#dfc590` | `#735520` | second series |
| `chart-3` | `#2ee6c5` | `#086456` | third series |
| `chart-5` | `#7a8a9e` | `#4c5662` | the rest, the dots of the league |
| `positive` | `#5bd68a` | `#17583a` | win |
| `negative` | `#f59896` | `#8f2819` | loss |
| `track` | `#2a3644` | `#c4cad1` | the empty part of a bar |
| `ring` | `#dfc590` | `#7a5c24` | keyboard focus |
| `hard` | `#000000` | `#a3abb5` | the pixel shadow |

The chooser of a series and the draft stage (`.stage`) keep the dark values in both themes, as on a stage. Everything else follows the theme, pictures too: a picture fades into the colour of its tile.

Rules:

- A side colour never stands alone: the word "Blue" or "Red", or the tag of the team, is always beside it.
- Chart series go in order `chart-1` to `chart-5`, each with its name.
- A team badge without a logo takes the team's own colour, else one of `badge-1` to `badge-10`.
- Text aims at WCAG AA contrast (4.5:1, 3:1 for 18 px and up).

### Tones

A tile takes its tone from its mark (`lib/game/tones.ts`), so one subject has one colour on every page. The tone colours the mark, a faint wash in the tile's corner (`--wash`), a mark that stands in for a picture (`MarkArt`) and the ground behind a figure. Bars, dashes, rings, cells and numbers keep the colours of the data: a tone never says good or bad, and it never replaces a word. Every tone passes 4.5:1 on a tile in both themes.

| Tone | Dark | Light | Marks |
| -- | -- | -- | -- |
| gold | `#f0c95c` | `#7a5600` | gold, nexus |
| orange | `#ff9f4d` | `#a04208` | sword, dragon |
| pink | `#ff7ab8` | `#b0226b` | ban, support |
| violet | `#b195ff` | `#6a3fc4` | crown, herald, grubs, baron, top, mid, bot |
| blue | `#74aaff` | `#1f5fc0` | turret, inhibitor, potion |
| cyan | `#4fd8e8` | `#07677a` | ward |
| green | `#62db90` | `#1a6b3c` | level, camp, jungle |

Which plot for which question: see the table under Widgets and graphs. A gap to the league over the minutes is a `GapChart`, never two lines. Items and champion art turn a little under the pointer (`.turn` in `widgets.css`), and a soft light follows the pointer along a tile's edge. With reduced motion neither glides.

## Type

Page titles carry a retro drop shadow: 3 px down and right in `hard`, no blur.

Two fonts: JetBrains Mono for headings, labels and numbers (`font-heading`, `font-label`), Inter for sentences (`font-sans`). No Riot font.

| Token | Size | Use |
| -- | -- | -- |
| `text-caption`, `text-label` | 13 px | labels, the `x/n` sample size |
| `text-body` | 14 px | sentences |
| `text-section` | 16 px | titles of tiles inside a card |
| `text-lg` | 18 px | card titles |
| `text-kpi-sm` | 20 px | a number in a small tile, and every headline number under 8 cases |
| `text-kpi` | 28 px | one headline number |
| `text-page` | 35 px | the title of a page, on every page and width |
| `text-answer` | 44 px | the answer in a `Hero` |

The bigger the type, the tighter it is set: letter spacing is -4% on the page title, -2% on card titles, none on sentences.

Numbers are tabular. Every number shown to coaches carries its sample (`60% (12/20 games)`).

## Space, corners, borders

- Space on a 4 px grid: 4, 8, 12, 16, 24, 32 (Tailwind steps 1, 2, 3, 4, 6, 8). The space between blocks and inside cards is `--g`: 16 px on a phone, 24 px from 1024 px, 32 px from 1440 px. Tiles in one row end at the same height.
- Corners: 12 px on cards (`rounded-lg`), 8 px on chips, inputs and buttons (`rounded-md`, `rounded-chip`), 6 px (`rounded-sm`) and 4 px (`rounded-xs`) on small marks; round only for avatars, dots and bars.
- Borders 1 px, `border` colour.

## Elevation

Layers read as hardware tiles: a 1 px rim of light on top, a 2 px bevel at the bottom edge, a soft drop under.

| Token | Drop | Use |
| -- | -- | -- |
| `shadow-1` (`--shadow-hard`) | small | cards |
| `shadow-2` (`--shadow-float`) | medium | popovers, a lifted card |
| `shadow-3` | large | dialogs |

A clickable card (`.lift`) rises 2 px with `shadow-2` on hover and presses 1 px in on click.

Every button answers the press at once: it shrinks to 97% while held (a full-width row to 99%, the small test tile to 90%), and goes straight back. Nothing bounces; with reduced motion the change is instant.

## Hover and chosen

- Every control answers the pointer the same way: on hover its border turns `brand` and it fills with `accent-tint`; text goes to `foreground`. Chips, toggles, toolbar buttons, the test tiles, nav items (the icon tile's border turns `brand`) and the two teams of the sidebar (a `brand` ring, the name in `accent-text`) all follow it.
- A team on the team list and a row of Last matches answer alike: the name turns `accent-text`, the border `line-strong`, and the card rises 2 px.
- Chosen reads the same, held: `brand` border and `accent-tint` fill. The one primary action on a page (Print) is the solid `primary` button.
- A tile one picks from (`.press`: champions, players) uses the same two states.
- Every tile, link or not, answers the pointer at its edge, and so does a card of the team list: the border turns `line-strong` and a light in the colour of its mark follows the pointer and reaches the nearest edge on the screen (`lib/app/edge-light.ts`). Only a tile that opens a page also rises 2 px.
- A segment (`Seg`) is a track with the chosen part raised in `secondary`; its corners follow the track's (8 px outside, 6 px inside).
- Toolbars are 32 px high: chips, toggles (`Seg`) and buttons share `h-8`. Each has the card colour behind it: nothing sits straight on the page background except headings.
- Every filter is the same button: its name, what is picked ("All" when nothing is), and a cross to take it out. A list of more than six choices has a search field; one choice closes the list. The order is the same on every page: games (season, event, patches, game in the series), then the side. Clear all follows the last one, and the page's own buttons sit at the right end. On a phone one button opens them all in a sheet. A choice inside a block uses the same button (`Select`). An open switch (`Seg`) changes the view, never which games count.
- Filters stay on their page: another page starts without them. Only the opponent of the sidebar goes along. A link on a number keeps the filters that number was counted with.
- What the page already lets you pick (a player's card, the opponent in the sidebar) is not a filter too.

## What can be clicked

A coach sees what opens something before pointing at it. Each kind of thing has one sign, and a static thing never has it.

| Thing | Sign | Part |
| -- | -- | -- |
| A name or a word that opens a page, the big name of a `Hero` too | a line under it, 1 px, 3 px below the text | `GoLink` |
| A picture with no name beside it | a thin frame, 1 px away from it | `GoPicture` |
| A card or a tile that opens a page | a chevron after its title | `GoLink whole` with `GoSign` |
| A row, column or tile of a graph that opens a page | its name has the line, the whole row is the link | `link` on the item |
| A button, a switch, a filter, a row or a tile one chooses from, a team on the team list too | a box: a border or a fill | `Button`, `Seg`, `.press`, `TeamList` |
| A team in the sidebar, a click chooses another one | a cross at its right end: on hover, on focus, always on a touch screen | `SideTeam` |
| A table row or a match that opens a page | a chevron at its right end | `MatchRow`, `GoSign` |
| A word with a short note | no sign of its own yet | `Hint` |
| A card with a note on how to read it | the note opens from the title | `Block` |

- Whatever opens a page is a real link: the keyboard, the middle click and "open in new tab" work. The side menu and the top bar are a menu: icon and label are the sign there.
- The same thing opens the same page everywhere: a champion opens Champions, a player Players, an item Items, a team its Start, a match the match page. The addresses come from `useLinks()` (`hooks/use-links.ts`), the names from `components/shared/names.tsx`.
- A link takes the window and the opponent along. A link to the page one is on keeps the filters of that page.
- What is chosen is in the address, so a reload, Back and a shared link show the same view. The chosen row wears `.chosen` and comes into view (`useArrival`). Back returns to the place on the page the coach left (`lib/app/hold-place.ts`).
- When the chosen thing is not in the data, the page says so and shows no other one in its place.
- In one row a thing is a link once: its name, or its picture when there is no name. A row that is a link can hold other links; the rest of it opens the page of the row.
- A name takes a press in an area at least 24 px high: `.go` has a padding and the same margin below zero, so no line moves. On a phone a button, a chip and a part of a switch take a tap in an area 44 px high, also where they look smaller (class `tap`).
- No page of its own, so plain text: a league, an event, a patch, a country, an objective, a lane, a place on the map, a role, a side, a rune.

## Champions and the map

- A champion is its square icon with the name beside it, or the name in a tooltip where space is short. Art comes from Data Dragon only, and Riot's legal notice stays in the app.
- Flex on the Champions page: two roles or more with at least 2 games in each, the games of each role under the icon. One game in a second role does not count: one game is no habit.
- One splash per page head at most, dimmed under a scrim. The `Hero` and `PictureTile`s of a page, the match report, the series cards and the `CallCards` on Start use champion art as tiles; everything else stays at icon size.
- Where the jungler starts is drawn on the map: the two halves, brighter where they start more often (`start-art.tsx`).
- The map is Data Dragon's map image, dimmed, with one mark per place and the count beside it. `RiftMap` names the places a coach knows from the game: Baron, Dragon, the turrets, inhibitors and the nexus, the team's own base bottom left in blue and the enemy's top right in red, as in the game, whichever side they played (`rift-marks.tsx`, places in `lib/map/rift.ts`). The signs are our own drawings.
- A heatmap is a soft field in `heat-1` to `heat-4` with fine halftone over it: a bigger, deeper square is a bigger number. The light theme uses clear colours, never dark ones, so the map shows through.

## Pages and the sidebar

- The page head's art is halftone (`head-mask.ts`): squares grow from nothing on the left to the whole picture, some cells stay empty, and the pattern steps back around the text. It is the same pattern on every visit.
- Every page opens the same way: the page head with its title and a short line on what it is for, the filters, then the answer on a wide tile (`Hero` in `shared/hero.tsx`): one name, one plain sentence, up to three numbers with their counts, over the splash art or the map it is about. Two small tiles stand beside it (`PictureTile`), then the details, which do not repeat it. The answer is something to plan for. Nothing is folded away: a block is worth its place or it goes. The team figures (`TeamKpis`) stand in the head of Start only.
- Under the head every page is a bento (`Bento`, `Tile` in `shared/bento.tsx`): rows of twelve columns, two tiles a row below 1280 px, one on a phone. A row is whole, two halves, or two thirds and one third, so the gaps line up down the page (Start opens on a half and two quarters). A title fits on one line. The main thing of the page stands first. A coach can drag a tile to another place or give it the whole row; the page remembers it, and "Put the tiles back" undoes it.
- The browser tab shows the name of the app alone, on every page.
- Draft opens with something to do, not to read: a draft room that works like the pick phase of the game (`components/draft/draft-room.tsx`), dark in both themes (`.stage`). The splash art of the chosen champion, or of the last one taken, stands behind it, and light comes from the side whose turn it is. Each player has a round portrait: before the pick, in grey, what they like most, with four more comfort picks beside it; after it, the champion and what the pick is called on stage (B1, R2). An arrow marks the seat that picks. In the middle every champion with its name, by role or by search, over them five suggestions with their counts; under them the name of the chosen one, the first reason, and one button. The opponent can draft itself: after a short pause it takes the first open name of our list, and Undo then takes back your last step with its answers. After step 20 the ten stand on the map where they start. The line along the top is the chance of both sides. The look is ours: our own marks for the roles, no frames, fonts, icons or sounds of the game.
- A call with a row in `/accuracy` has a small button that links to that test (`HoldsUp`): a 24 px tile with an `input` border and a light fill (its tap area on phones is 44 px), in it a badge with a check for tested, a clock turning back for history only, a dashed circle for too few games. Its tooltip says the word and the numbers. Nothing is drawn while the row is missing.
- A chooser page's head puts a plain scrim behind its text (`scrim`), so it reads over the art.
- The page head's picture follows the choice: the chosen champion's splash; on Draft, the last champion on the board; on Players, the champion a chosen player plays most. With nothing chosen it is cut into the team's own champions, the most played on the right; on Players, what each player plays; on a page about two teams, both teams' champions. A slice lights up under the pointer and tells its record (it does not grow: a zoom there was too much). It is a picture and not a control: tiles, links and filters choose. A new picture fades in only when it is loaded, so the head never blinks.
- Start opens on what to do about this opponent (`components/start/answer.tsx`): one sentence, three picture cards (they ban, you ban, have ready), then the way to the draft room, to Beat the forecast and to the team list. Your side is the opponent in the sidebar, else your team, else Cloud9. A card there is a call, never a fact that asks for nothing.
- Start is a bento like the others (`components/dash/`): the answer on a wide tile, with the splash art of the champion standing on it, beside the calls to expect, the last matches on the right, and one tile per question under them: how often they win with the first objectives, the gold lead of each lane at 15:00, the champions they pick with wins and bans against them, the five on their main champion. A tile has a title of a few words and a picture of the numbers: bars, tiles or icons. The last ten series stand over the list as squares with W or L, each a way to its match.
- Beat the forecast (`components/forecast/`) is the second page with something to do: a past series, one step at a time on the same dark stage as Draft. You name one champion, then see your name, ours and theirs side by side. Both sides get one name and know the same draft so far, so the score is fair. It is practice for a coach: no points, streaks or sounds.
- "Where do they differ from the league?" on Start is a row of up to three picture cards 300 px high, one per category: team, early game, damage and vision (`CallCards`); with fewer categories the fullest one fills the free cards. A click on a card opens the page that shows the same number, or goes down to it on Start. A card with several calls moves on every 8 seconds, always forward; it waits while the pointer or the keyboard focus is on it, stops after an arrow or a swipe, and stays still with reduced motion. Where the league has a number the card shows it, with a line on the bar; leads have none, because the average lead of the league is zero. The bar fills in the colour of the game. The text stands on a solid `card` panel under the picture, with a hard edge and no fade.
- A block's title may start with a glyph (`mark` on `Block`): a 9 by 9 pixel drawing of our own from `lib/game/glyphs.ts`. Glyphs belong in blocks, never in the background.
- A past series is one row (`MatchRow`): five of them with arrows on Start (`LastMatches`). On Head to head a list of six with "Show all" (`HistoryList`) shows a meeting of the two teams as a card (`MeetingCard`): the date, the score, a square for each game, and behind them the first champion the team picked. Each opens the match page.
- The match page (`components/match/`) is one page for one match, the same cards in the same order as in Vantage: the answer "How did it end?", beside it a tile for each game to choose; then the switch "Show". "What happened" has picks and bans in their order, the players with their score, the timeline (the gold lead with every objective under it on the same clock) and the map of the chosen game, which plays only when asked; "What we called" has our list for each ban and pick before it happened. Nothing over a season stands there: a name leads to the page with more on it. A part that was never recorded says so.
- The match report is tiles with pictures: champion art, items and the map. A picture with a corner sign is a ban. A section with nothing in it is not drawn.
- The report opens as the full sheet; One page and Draft are ready layouts (`lib/report/layouts.ts`) that keep the coach's own blocks and texts. One page fits one A4 page. The paper is light or dark; the light one is a soft grey on a screen and prints white, and its marks and bars take the app's colour or one of five that read at 4.5 to 1 on both papers.
- One number format: the percent first and the count behind it in the muted small style of `Share` (`47% (146/310 kills)`; in a tile `ShareStack` puts the count under it). On screen the count moves to the tooltip; the printed report keeps it. Under 8 cases the percent stays, faded, and nothing counted yet reads `0%`. "x of n" stays only in full sentences and places such as "rank 2 of 20".
- No bare totals: a page says how often, or how many a game, never how many in the whole season.
- A row that reacts to the pointer says more about its number or can be clicked; otherwise it does not react.
- The sidebar holds two cards that look the same (`SideTeam`): the scouted team and the next opponent. Each opens the list of teams. Its groups are Team, On the map and Next opponent. Nav items are one line; only the current item gets its icon tile.

## Motion

- Durations: `--dur-fast` 120 ms (hover, colour), `--dur` 200 ms (chips, menus, bars), `--dur-slow` 400 ms (other entrances).
- Cards appear slowly enough to be seen: a card fades in over 600 ms and rises 28 px over 700 ms, 90 ms after the one before; its heading and its contents follow over 800 ms. The title of the page rises out of its line in 900 ms, the lines beside it follow. A picture in a tile only fades. The loading screen lasts 0.45 s, longer only while answers are still on their way.
- A new text size blends in over 400 ms while cards slide to their new place (a view transition, one layout). Browsers without it change at once.
- One easing: `--ease`, an ease-out curve. Pixel effects step (`steps()`), they do not glide.
- Under `prefers-reduced-motion: reduce` everything is still.
- The background is halftone too: dots shrink away from each contour line. It carries no other marks and stays at a few percent of the text colour.
- Background waves and snow are slow by default and each has an on/off switch in the sidebar footer.
- From December to February there is winter (`components/app/winter/`): a string of lights and snow on the page head, snow on the team card, a small snowman with a penguin, and at the foot of the sidebar and of the page a few trees with lights, two presents and one or two more of them. Few figures and much empty space: nothing else is added to the scene. They stand on the snow, however high it lies. The falling background snow lands there and fills the drifts (`lib/app/snowfall.ts`, `snow-land.ts`): it snows harder while snow is missing and eases off when they are full. Nothing grows by itself, and the snow stays while the coach goes from page to page. The motion is slow and soft: long sways, a rare gust, air that moves with the pointer, brushed snow that sinks as powder. The pointer brushes snow off, a drag throws a snowball, and the snowman and the pines react to a click or a hit. It covers no text or number, the menu dims the flakes behind its words, it takes no keyboard focus, and goes away with the snow switch.
- The snowman (`lib/app/hats.ts`, `things.ts`, `lib/game/outfit.ts`) wears a hat or hair and a scarf in the colours of the pick and holds one thing: every champion has a line in `outfit.ts`, and an item is read from its name. No coat, no mask, nothing else on him. The one at the foot of the page keeps a look of his own. What he holds is drawn as paths (`things.ts`) or is a real picture; both go through the same pixels.
- The figures (`winter-art.ts`) are drawn like an 80s pixel anime, 2 px to a cell and under 45 px high with the hat: a big head, big eyes with a shine, a blush, three tones per colour with a shade that leans to indigo (`light`, `shade`), and one dark line around each. The penguins wear a hat, ear muffs or glasses and a scarf. They answer the page with small moves: they look at the pointer, one of them does a trick now and then after a click somewhere on the page, and a click on one makes it hop, sway or use what it holds. Clothes never change on a click. All are our own pixel drawings.
- Nothing restarts (`lib/app/view-change.ts`): the old view stays until the new one has its answers, 0.7 s at most. Then another page slides in from the right in 460 ms while the head stays in its place, and after a choice on the same page only what is different fades over.
- Every time another page opens, also when the coach comes back to it, its cards and headings appear once, as they come into view, then their text rises after them; after a choice on the same page they are there at once. The title comes in only on the first page. Nothing else starts from scrolling: no scroll-scrubbed motion, no parallax, no pinned sections.
- A new filter or draft step changes the figures inside cards that stay in place. If the answer takes over 400 ms, the old figures fade out until it is in.
- Movement uses `transform` and `opacity` only. A loading block may pulse; nothing else loops or moves on by itself, apart from the background, the logo sweep and the `CallCards` on Start.

## Logo

The app is Lookout. The mark is a pixel radar scope on a 32 × 32 grid (`ScopeMark` in `frontend/src/components/app/scope-mark.tsx`): a thin ring broken by four gaps at the compass points, and inside it an L drawn as two parallel stripes. The ring and the inner stripe take the accent (`brand`), the outer stripe takes the text colour. Two contacts sit beside the letter, in `gold`. The name and the letter come from `frontend/src/lib/game/app.ts`.

- Live (intro, sidebar hover): a sweep turns once every 3.2 s and each contact flares as the beam passes. Still under reduced motion.
- The printed report carries the sign and the name in its head, in the colours of the paper.
- The favicon (`public/favicon.svg`) follows the browser's theme; `favicon.png` is its 32 px copy, and `manifest.webmanifest` names both.
- The sibling app for VALORANT uses the same scope with a V, red as its accent.
- The 67 logo is the team credit, shown on the About page only.

## Clear at first look

- Every card is a `Block` and reads in one order: a mark, the question, the controls, the picture. No explaining line stands under the title: it sits behind the title, first what to do or how to read it (`lead`), then the longer reading (`sub`).
- Every number answers the pointer and the keyboard: its tooltip says what the page beside it does not, most often how many games it counts. Where nothing is left to say, nothing opens.
- A share (x/n) is a `BarList`: a bar from zero with the league as a line. Any other measure is a `GapList`: the league in the middle, the bar to the side they lean.
- A control shows its name: `Seg` prints its label ("Show", "Side", "When").
- The league is one thin line on the bar, and its percent stands right after the team's, behind the trophy. No second bar, ring or colour for it.
- A headline names the team it speaks about. "They" is the scouted team, never the opponent.
- A row says what its number counts: "First dragon in 12 of 20 games", not "They play slow".
- One fact has one home. Two blocks that count the same thing become one, and a second picture of the same kind on a page needs another question.
- Everything answers the coach: a tile moves, a row or a mark says more under the pointer, a player, champion or map can be picked. A thing that only looks like a button is a fault.

## Pictures

- A picture has at least twice the pixels of the size it is drawn at. Splash art and champion icons come in full size; item icons (64 px) and the map (512 px) are as big as Data Dragon has them, so they stay small.

## Widgets and graphs

One look per job, the same in both apps: the parts below are the same files in the two repos, and only the colours differ. A new card takes one of them. The page `/design` shows each that this app draws, with sample numbers; those that only the sibling app draws are named in `components/design/game-lists.ts`. Their sizes come from `styles/widgets.css`.

| Job | Part | Look |
| -- | -- | -- |
| The answer of a page | `Hero` | one name at 44 px, a sentence, up to three numbers on one height, the picture after the words |
| One more thing beside the answer | `PictureTile` | a small name, a title with a chevron, a number, its picture on the right half |
| A few things with a picture and one share | `PhotoTile` | the picture under a dark cover, the name, the number, a 4 px bar |
| Things to choose from | `PickTiles` | a picture, a name, a share, a 4 px bar at the bottom edge |
| A share of a total | `BarList`, in a tile or a table cell `ShareBar` | an 8 px round bar on a scale from 0 to 100%, the league as a 2 px line over it |
| Two shares side by side | `PairBars` | two bars, `chart-1` over `chart-2`, both values at the right; a row with a colour of its own (`fill`) has it over `chart-5` |
| Two shares that pull against each other | `Mirror` | bars from the middle to the left and to the right |
| The one share a card is about | `Ring` | 44 ticks, the league as one longer tick |
| Counts of a few things, up to three each | `Plot` | thin upright bars with whole numbers over them |
| A gap to the league that is not a share | `GapList`, in a table cell `GapBar` | the league is the line in the middle, the bar goes right for more |
| A gap over steps in order | `GapChart` | a zero line for the league, a solid dot for the team and a bar from the line to it; `plain` without a league, `dense` in a narrow place |
| Up to four parts of the one whole a card is about | `SplitRing` | the ring with a colour for each part, and each part with its number and the league beside it |
| Parts of a whole in a row, or more than four | `Stack` | a thin 8 px bar in parts, each number over its part |
| An amount per step | `Columns` | columns of 16 px at most, thin lines behind them, a total and a face or a badge under them |
| Moments on a clock | `TimeDots` | one line per row, 12 px dots, the league a grey dot, a thick line between the two |
| One main number | `Stat` | a share, the league beside it, the label, the same 8 px bar |
| Pictures with a share | `IconShares` | a 40 px icon in a 72 px tile, a 4 px bar, the percent; its count is in the tooltip |
| Who has the most, in a table | `Dashes` | ten dashes under the number, a colour for each column |
| A call that held up | `CallCards` | a picture, a title with a chevron, a number with the league beside it, a 4 px bar with its line |
| A past match | `MatchRow` | the badge, the other team, the date, the score in the colour of the result, a chevron |
| A meeting of the two teams | `MeetingCard` | the date, the score in the colour of the result, a square for each game, a picture, a chevron |
| When they reach a level | `LevelTimes` | three clocks in a row, each with a bar that hangs to the left of the league for faster |
| A task of a few steps, and its answer | `StepMarks`, `Outcome` | a mark for each step, then what was taken in large letters and what each side had said |
| The names of the marks | `Legend`, on a map `HeatLegend` | always above the graph |
| A long list | `useTop` | "Show all" with the number under it |

- A card reads from the top: title, controls (`controls` on `Block`), legend, graph. A switch never stands in the title row or under the graph.
- One colour, one meaning: `chart-1` is the scouted team or the first of two parts, `chart-2` the other one, `chart-5` the rest. Won and better than the league are `positive`, lost and worse are `negative`; nothing else takes these two.
- Few cases look the same everywhere: the mark at half strength, the percent in grey with its count in the tooltip, and a line in the legend that says so.
- One number format, from `lib/stats/shapes.ts`: `47% (146/310)`, a comma in every number over 999, `<1%` for a share that is not zero but rounds to it.
- A different size is an option of the part (`dense`, `stacked`), never a second look.
- A change to one of these files goes into both repos.

## Tooltips

- One layer (`TipLayer`) draws every tooltip. A page spreads `tipOn(tip)` on the element, or wraps one child in `Tip`; a percent written with `Share` opens its own sample. No `data-tip` by hand and no native `title`: `tests/design-kit.test.ts` fails on both. `Hint` is a note: it opens under the mouse, on focus and on a tap, and may hold a link. A tooltip never holds anything to click.
- A **label** is one line, for icon buttons, short hints and a sample alone, "40/47 rounds". An **info** card is for something with an identity: its name, two to four values, and a picture only where none stands under the pointer. A **chart** card is for a number with a history or a breakdown: the value and one small chart.
- One tooltip, one thing. It speaks for the thing under the pointer and not for its neighbours: each bar of a plot, each name and each percent has its own. A number beside an icon gets the word of the icon, "Maps". A card may add one thing more, the parts behind this number or one comparison, and only what the widget does not print.
- A tooltip says what the place does not say. The layer leaves out what stands there: a bar, the percents of the team and the league, a sample, a total, the title of the widget, the line under the title. Where only the samples are left the tooltip is a label, "2/13 series, 🏆 151 series", and where nothing is left, nothing opens. A chart in a card is always a second picture.
- The title says what is counted, in about six words. When the title is a name, the line under it says what the number counts. The head has the title on the left and the number on the right of one line; the samples share the line under it, the one of the team on the left and the one of the league, with its trophy, on the right. In a row the sample of the team stands behind both percents, "63% 🏆 70% 76/120 rounds", and a league without a number of the team beside it takes the place of that number. A sample that is the same in every row stands once, in the head.
- Nothing in a tooltip is larger than its title, 14 px (`text-body`), and the rest is 13 px. The number stands out by its weight and by the grey beside it. `tests/design-kit.test.ts` fails on a larger class.
- The league is the trophy with its percent right beside the number of the team, "85% 🏆 71%", as on the pages, never a row or a sentence of its own. Another side has its short name, "85% Role 71%". The two numbers say the gap: no "14 points more than the league", no "0:32 faster", no "pts". No brackets in a tooltip.
- A row of a widget is one stop for the keyboard. Its card then holds the parts that a pointer reads one by one: `parts` on the card. A cell with two numbers, "3 × 5", works the same way: each half has its own tooltip, and `cellCard` puts both in the card of the cell. The left half of the cell belongs to the left number and the right half to the right one.
- A card uses the colours of the thing pointed at.
- The frame of the app (sidebar, header, filters, the report editor) has neutral tooltips: `data-tip-theme="neutral"` on its container.
- It opens after 300 ms under the mouse, at once on keyboard focus, on a tap, and on links and buttons while a finger holds. From one mark of a graph to the next it does not open anew: the text changes and the card glides over in 400 ms, and with reduced motion it is simply there. It stands near the mouse, also on a wide row or a high column, and a card hangs over the mouse, so straight up leads onto it. For the keyboard it stands over the thing or under it, and beside it where a low window has no room for either; where it would still cover a large thing, it stands at the part that has the focus. A note stands beside its title, and over it in a window under 1024 px. The pointer may rest on it. Escape closes it, and so does pressing its button. A place pinned on a map closes on Escape too, unless an open dialog, a menu or a drag uses the key. A fact that stands only in a card needs a target one can focus.
- One entrance of 150 ms, a chart draws itself in once, and nothing moves with reduced motion.
- Every type is on `/design`.

## Phones

- Write the phone layout first, then widen it with `sm:`, `md:` and `lg:`. Check at 320, 375, 768 and 1440 px.
- The page never scrolls sideways. A wide table scrolls inside its own box or turns into cards.
- Every table has one look, from `components/ui/table.tsx` and the `data-slot="table"` rules in `index.css`: a thin frame, a `raised` header, a line above each row, numbers in the middle, and a tinted first column that stays in place when the table scrolls.
- A tap target is at least 44 px high for a finger (class `tap`, or `Button size="touch"`) and 24 px for a mouse. Marks on a map keep their own size. Anything shown on hover is also reachable by tap and by keyboard. What has the focus never lies under the bar of filters that stays on top (`scroll-margin-top` beside `.pin` in `index.css`): the two numbers there leave room for that bar, and under 1024 px for the top bar over it.
- What lies over what, by `z-index`: the bar of filters 30, the top bar of narrow windows 35, the page scrollbar and the snow 40, menus and tooltips 50.
- Inputs use text of 16 px or more, so iOS does not zoom in.

## Speed

- A page is drawn once its first rows are known: until then a skeleton in the shape of the page stands there, so nothing jumps (layout shift under 0.1).
- The big picture is for the answer only, and loads first (`fetchPriority`). Small tiles and the page head use the small version of the same picture (`TileArt`).
- Aim: the main content is painted within 2.5 s, with about 2 MB of pictures at most on a first visit.

## Decoration

- One splash image per screen, apart from the `CallCards` on Start; the others stay at data size.
- No gradients as decoration, no glass or blur (the blurred copy behind the picture of `CallCards` only fills its empty space), no neon glow, no purple accent, no sparkle icons.
- An icon earns its place: it replaces a word or helps find one. An icon without text has a label for screen readers.

## Words in the app

- Plain and short: active voice, concrete nouns, no sales language.
- Commas, colons or a new sentence instead of dashes.
- Say the thing directly, not "not X, but Y". No summary line at the end.
- An empty or failed state says what happened and what to do next.
