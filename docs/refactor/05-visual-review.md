# Phase 8: visual review

Four read-only reviewers compared `screens/before/` with `screens/after/` (taken by V1 at `d1b4a0a`), then checked each page live on the production build at 375, 768 and 1440 px in both themes, with loading (delayed API), error (API 500) and empty states forced through Playwright. Non-bugs are §10 of `03-plan-final.md`, the colour decisions in `PROGRESS.md` and the items approved during the port (Seg focus ring on LoL's ring token, BarList phone value column, Start's 44 px links, player flags from `/api/players`, the Draft board sample line, the Leaguepedia credit, the GRID credit on `/terms`).

Groups: A shell, Start, `/teams`, About, `/terms`, not found. B Draft board, Head to head, report (view, edit, print). C Players, Jungle, Objectives. D Vision and fights, Economy, Accuracy.

## Result

- No blocker. No colour change: sampled and frequent-colour diffs match the before build in both themes, apart from the API's own team badge colours (approved). No horizontal page overflow at 375, 768 or 1440. The Riot notice is in every footer. Every x/n that showed before still shows.
- Port regressions: 5 major and 8 minor (A-02 and B-02 are one issue, as are A-05 and C-04). Bugs from before the port: 1 major (B-05) and 6 minor.

## Findings

Fixed in three lanes: F1 shell and page head (#84), F2 Draft board and Head to head (#82), F3 page bodies (#83). Every finding is fixed, the bugs from before the port included. F2 also fixed one more pre-existing phone issue F3 found: the Draft board "All options" reasons overlapped the "Lane answers" button at 375 px. Each PR body has the cause, the fix and the proof (a measurement or a crop in both themes) per finding. After the fixes V1 ran again and the after shots were retaken.

| id | page | width | severity | what is wrong | before vs after | where | outcome |
| -- | -- | -- | -- | -- | -- | -- | -- |
| A-01 | start (any team) | 375 | major | TeamKpis strip in the page head: tile 1's " games" unit wraps under "90/142" (3 lines), tile 3 drops to its own row; thin team zeu5 the same. Fine at 768 and 1440. | Before: no strip (approved). After: Val's strip plus LoL's " games" unit inside the big dd no longer fits the half-width phone column. | `components/page-head/team-kpis.tsx:12, :37` | fixed in #84 |
| A-02 | every /teams/$team page and /teams | all | major | No loading state while /api/teams answers: blank app (no header, sidebar, footer, Riot notice, skeleton), still blank at 5 s with /api/teams delayed. /about and /terms fine. | Before: shell rendered at once with a skeleton. After: beforeLoad awaits loadTeams with no pending component. | `routes/teams.$team.tsx:17, routes/teams.index.tsx:21, main.tsx:44` | fixed in #84 |
| A-03 | team dialog | 1440 | minor | 4 columns in the 960 px dialog; long subs wrap to 5 to 7 lines, uneven rows. Fine at 768. | Before: dialog grid stopped at 3 columns (md:grid-cols-3). After: TeamList lg:grid-cols-4 keyed to the viewport. | `components/teams/team-list.tsx:133 (via team-dialog.tsx)` | fixed in #84 |
| A-04 | shell sidebar when /api/teams fails | 1440 | minor | TeamCard puts the raw slug in the 48 px hex badge, clipped to "loud9-ki". | Before: slug in a text pill. After: fixed SVG badge; teamTag() exists for this. | `components/app/shell.tsx:77` | fixed in #84 |
| A-05 | shell sidebar and drawer | all | minor | Nav group "Help" (Accuracy, About) now reads "Other"; not in §10. | Before "Help", after "Other" (#62). | `lib/nav/nav.ts:50` | fixed in #84 |
| B-01 | Draft board "Comfort picks left" (and series lineup tables) | 375 | major | Comfort tables wider than their grid columns: right table fills the 24 px gutter, flush with the screen edge, ~1 px clipped; lineup tables overflow 3 to 5 px. | Before: inside the gutters. After: approved §10 #18 cell padding (padding-inline-start 1rem on cells 2 and 3) in a grid-cols-2 kept on phones. | `styles/index.css:217 with components/draft/ledger.tsx:119 (cells :133-135)` | fixed in #82 |
| B-02 | all /teams/\* (shell) | all | major | Same as A-02: cold load blank until /api/teams answers. | Before: shell and skeleton at once. | `routes/teams.$team.tsx:10-18; main.tsx:44` | fixed in #84 |
| B-03 | Head to head "What does LYON open with?" | all | major | Card reads two /habits calls (M10/M11); slow or failing: two bare headings over empty lists, no skeleton, no error; empty data: bare headings. | Before: lists came with /matchup and shared its states. | `components/matchup/matchup-blocks.tsx:63-88; components/matchup/champion-lists.tsx:40-70` | fixed in #82 |
| B-04 | Head to head "What does LYON open with?" | all | minor | "LYON first picks" cut to 5 rows by slice(0, 5); v71 sends 6, the 6th ties with shown rows. | Before: 6 rows. | `components/matchup/matchup-blocks.tsx:76` | fixed in #82 |
| B-05 | Draft board step panel | all | major (pre-existing) | /api/draft/board 5xx: "Loading" forever, no error or retry; err reads only data.code. | Same before (routes/draft.tsx:88, 239-241). | `hooks/use-series.ts:29; components/draft/step-panel.tsx:145; routes/teams.$team.draft.tsx:126` | fixed in #82 |
| B-06 | Draft board Fearless shift table | 375 | minor (pre-existing) | Heat cells too narrow: "100%" cut, "Game 5" header past the card padding; x/n line whole. | Same before. | `components/draft/fearless-history.tsx; components/shared/viz.tsx:107-140` | fixed in #82 |
| B-07 | Draft board Game 1 tab | all | minor (pre-existing) | While /api/champions loads the tab reads "— of 0 open". | Same before. | `components/draft/fearless-pool.tsx:61` | fixed in #82 |
| B-08 | Head to head "Their meetings" | 375 | minor (pre-existing) | min-w-[420px] table in overflow-x-auto: value and x/n column off screen until sideways scroll. | Same before. | `components/matchup/matchup-blocks.tsx:143` | fixed in #82 |
| C-01 | Jungle | 1440 (xl+) | minor | With the scuttle card gone (M16), "Where does the jungler start?" is the only child of Grid2: half-width card, right half empty. | Before: two cards filled the row. | `routes/teams.$team.jungle.tsx:80-87` | fixed in #83 |
| C-02 | Objectives (also side=blue) | 375 | minor | "Dragons and vision" table: Them cell "29% 252/876 wards" does not wrap, so Measure labels wrap to two lines and touch the row lines (h-9, no vertical cell padding). | Before: labels on one line. | `components/objectives/objectives-tables.tsx:133-141; components/ui/table.tsx:39` | fixed in #83 |
| C-03 | Players lane answers popover | all | minor (pre-existing) | Popover clipped by the Lineup TableWrap overflow-x-auto (~45 px cut). | Same markup before. | `components/shared/viz.tsx:198-200; components/shared/lane-leaders.tsx:27-33` | fixed in #83 |
| C-04 | sidebar | all | minor | "Help" now "Other" (same as A-05). |  | `lib/nav/nav.ts:50` | fixed in #84 |
| D-01 | Vision and fights | all | major | Unselected Seg pills have no fill and sit on HeadArt: labels 3.37 to 4.27:1 (below 4.5:1); outlines fade into the art. | Before: on the plain page background, 8.8 to 11.2:1. | `components/shared/layout.tsx:157; routes/teams.$team.maps.tsx:36-40; components/page-head/page-head.tsx:117-121` | fixed in #84 |
| D-02 | Vision "Which area do they favour?" | 375 | minor (pre-existing) | Bar track 0 px, only the league tick; share and x/n stay. | Same grid before (maps.tsx:259). | `components/map/vision-areas.tsx:40` | fixed in #83 |
| D-03 | Vision "Where exactly?" | 1280, 1440 | minor | Blue / red cell splits "28 /" over "43" in most rows. | Before: one line. | `components/map/vision-areas.tsx:138 (no whitespace-nowrap)` | fixed in #83 |
| D-04 | Accuracy (and /teams) | all | minor | Sub line sits outside the PageHead card, 16 px below, detached from the h1. | Before: under the heading. Val renders sub inside the head. | `routes/accuracy.tsx:14-17; components/page-head/page-head.tsx:18-29; routes/teams.index.tsx:35` | fixed in #84 (sub inside the head; median contrast 7.4:1, worst pixels 3.4:1 at 375, kept LoL colour) |
| D-05 | Accuracy step chart | all | minor (pre-existing) | Top Y tick "100%" clipped to "l00%". | Same before. | `components/accuracy/step-chart.tsx:27,34-39` | fixed in #83 |

## Not bugs

- Approved by §10 or the colour table: PageHead with HeadArt, Horizon, team line and TeamKpis; mono headings and Block card titles; light-only card shadows and top-border cards; the Filters button and quick bar; BarList values wrapping on phones; the Seg focus ring; the drawer and team dialog from Val; footer credits on `/terms`.
- Removed with main's API (T0's table): Head to head "both sides ban" and "start each game" (M13, M14), report "Bans to make: their staples" (M20), Jungle's scuttle card (M16), Economy's plates rework and CS note (M17, M33), Accuracy's league facts and three-bar win block (M27, M28), Vision's new copy and shapes (M26, M31).
- Jungle values with long "team games" counts wrap to three lines on phones (§10 #35); the x/n stays whole.
- The light-theme headings in the committed after shots look smaller than live: a capture artifact, live sizes match dark.
- Report print is the same as before: shell, footer and map hidden, white sheet, 2 A4 pages.
