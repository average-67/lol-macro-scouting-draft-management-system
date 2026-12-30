# Decisions

What we chose and why, as it stands today. Test numbers are in [features.md](features.md) and [evaluation.md](evaluation.md); older versions are in the git history.

## DuckDB, one data path

DuckDB through SQLAlchemy Core, for the build database and the app database. Polars over Parquet took 175 MB of dependencies and a second query language; the standard library alone meant writing every filter and sum by hand. DuckDB takes 97 MB in all.

The API reads the app database only, so a laptop and the server give the same answers. Each answer is stored as its own zstd frame: a lookup unpacks one answer, not thousands.

## Data rules and leak scan

The GRID licence forbids sharing the data (3(a)) and allows results, statistics and charts in a demo (4(b)). The organizers confirmed that single-match counts and match history are fine. So a single game may be shown; GRID files, raw events and GRID IDs may not.

- Teams are slugs and players are public handles.
- Positions are snapped to a map grid of at most 20 by 20.
- The leak scan fails the export on a GRID ID, a UUID, an ID column, a raw position or a place off the map grid.
- Until 2026-12-14 we also hid any number that rested on one game. The licence never asked for that, and it cost coaches data, so it was dropped.

## Small samples

Every number shows its games. Under 8 it is greyed and gets no verdict. A patch range needs 10 games, and a counter or a mean needs 2: under that it is noise.

## The league beside a team

A league line beside a team's figure counts the games the team did not play, both sides. Its opponents' rows stay out too: their gold lead in those games is the team's own turned round. A team figure over too few games is empty, never the league's.

## The history filter

`/history` takes `how` (what the team did with the champion) beside the window, side and game of the page; the VALORANT app has the same filter for agents.

- A day is a UTC day, set where a DuckDB connection opens, so dates and series keys are the same on every machine.
- A player listed without a champion sat out: the game is not his. A player spelled two ways has his latest name everywhere. Both are decided in one read, `played()` in `dao/build_reads/units.py`.
- A first take is counted over the games where someone took it, for the team as for the league. Two in the same second count for neither team.

## Default window

Picks and bans follow the patch. On 874 team-games of 2026, a team's latest patches (back to 10 games) predicted its next picks and bans better than its season, its event or its whole history. The API answers draft questions on that window when none is named. The pages open on every game instead, so all filters start on Any and mean the same on each page; the latest patches are one choice away.

## Exact windows

A coach can pick a season, an event and a patch range, alone or together. The export stores every range with at least 10 games and at most 3 played patches; the limit of 3 keeps the database small. Neighbouring seasons, and neighbouring events of one season, are stored over that limit, so a coach can choose several at once. Events that are not neighbours in time cannot be joined: the filter says "on its own". "Last N games" windows were removed: they predicted worse than the event and took 7 to 8 minutes each to export.

## What repeats, and what is only history

A number is a flag only if it holds on later games and says more than the team's win rate does. Everything else is shown as a record of what happened. [evaluation.md](evaluation.md) has the current results.

- Early jungle numbers (first scuttle, invades, first blood) did not repeat.
- A team's macro numbers did not predict its picks. The draft lists come from picks and bans only.

## Draft lists

- Every open champion gets a chance from about 15 counts (21 for bans): what the player, the team, the league and the opponent did with it. A count is a share of the games where the champion was open, because a champion nobody took says something only then. A player's own picks lose half their weight in 25 games and in 5, both counted. The counts of every league together fade by days (80 and 12), because Open Access adds five games for each starter game, and a count by games would then forget in two days what it was meant to keep for two weeks.
- Hand-set weights are gone. `scripts/fit_draft_lists.py` learns them from the starter games of 2025, one set per part of the draft. It reads no Open Access rows, because GRID's terms allow no fitting on them.
- What a list cannot see is a champion new to the player, or a ban nobody has made lately. The match page names that reason for every miss.
- The lists are tested against the league's list and against the team's own last 15 games.
- The next-game shortlist and "what they pick instead" run the same code in the app and in the test, so the published number is the rule's own.

A team also repeats its bans when it is again the one to ban first, or again the second. The lists count three things: the ban of the same turn in the previous game, the ban of that turn in its last such game of an earlier series, and its recent bans on that side of the draft. Learned on the starter games of 2025, the first name of the first three bans is right in 811 of 2,658 starter bans of 2026: 666 without the three, 753 with the previous game alone (the last step +2.2 points [0.9, 3.5]). The five names together stay the same (1,746, before 1,745), and so do the last two bans (302 of 1,771, before 304). Other moving windows, by patch and by event, did not beat the ones in use.

## Beat the forecast

A coach believes a forecast after testing it. So a past series can be called step by step, against the first name of our list. Each answer is shown with the count behind it, and it is the only page that replays a past series: "Just show me" gives the steps without a call. The list for each step comes from earlier games only (`/replay`), and it was made knowing the role of the next pick, so the page tells you the role too.

The score also counts bans in any order, because a team sometimes makes the same bans in another order (first name, first three bans of 2026: 888 of 2,658, against 811 step by step). It counts only among the bans of that round already called, so it never gives away a later one.

The opponent in the draft room plays our likeliest open name, always the first one. A random draw from the list would look more alive and would show something we do not forecast.

## Win chance

An Elo rating over results plus the side. A team's strength is its own rating and the mean rating of its latest five, so a new player brings what they won elsewhere. The scale, the side and the weight of the draft are fitted on starter games only. The size of a win (gold, kills) added nothing. Head to head puts it beside the season records, because the two can disagree: a record does not say who was played. It shows only when both teams have 10 rated games, and `export` refuses it if the test no longer finds a gain over the side alone.

## Data checks on every ingest

`ingest` reports Fearless repeats, drafts where events and `draftActions` disagree, and games GRID rolled back. `draftActions` wins, because in every disagreement it was the events that missed steps.

## Items, ultimates and inhibitors

- A finished item is built from parts, costs at least 1,500 gold and builds into nothing the shop sells. Boots and support quest items are not finished items. The list comes from Data Dragon (`data/items.json`, written by `backend/scripts/fetch_items.py`).
- An undone purchase is dropped. A sold item keeps its purchase and gets a sale.
- Presses of R within 20 seconds are one ultimate. Fourteen champions have no count, because their R changes form, is a stance or a charge, or is ready again within seconds (`NO_ULTIMATE_COUNT`).
- The app database gets counts and medians of items, never a purchase.
- "First item by 12:00" was set on 2025: a third to two thirds of the games of every role but support had their first item by then.
- Ultimates are tested against the champion's other players, because a player who keeps the same champions would repeat their number and not the player's own.

## GRID Open Access as a second source

It has many more games, without in-game detail. Its rows share the tables of the starter data and carry a `source`. The default stays `grid`, so adding them changes no answer until someone asks for it. Where both sources hold a game, results matched in 1,695 of 1,695.

`ingest` keeps only its games in which a team of the starter data plays, and only those teams get pages. A coach finds the teams of this hackathon, each with its whole record. The cost: a count over a league we hold only partly covers our teams' games in it.

## PostgreSQL beside the app

`backend/database/` loads the same matches into a PostgreSQL database of this app, so a new metric is one entry instead of a new export. The pages still read DuckDB. Each app has its own database and its own copy of the code: the two use the same table names and the same rules, and never read each other's data. Alembic keeps the tables, and only this repository changes them. A table holds what GRID sends, once; leads, first dragons and tactics are views, so two numbers cannot disagree. Measured: one team takes 2 to 100 ms, all teams together up to half a second.

## Running the pipeline

`ingest`, `evaluate` and `export` use 6 workers, and only one of them runs at a time across both apps, under 8 GB of memory. More workers gave little on 6 cores. The full export of December 27, 2026 took 50 minutes with 3 workers and at most 5 GB. DuckDB writes what does not fit to the temporary folder: where `/tmp` is in memory, set `TMPDIR` to a folder on disk.

## Media and places

- Git holds what we may commit: flags, our own images, screenshots. The Railway volume holds what git must not: the app database and the team logos. Champion images load from Data Dragon.
- Each app has its own volume, because Railway attaches a volume to one service.
- Teams and players have a `country` (for the flag) and a `region` (for filters). A team's region is its league's; a player's follows their country. Russia and Belarus are never shown.
- The facts come from Liquipedia, Logopedia and Leaguepedia and are refetched by hand into `backend/src/lol_draft/data/`.
