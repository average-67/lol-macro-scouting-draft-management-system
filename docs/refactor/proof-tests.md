# Frozen proof tests

The e2e tests that prove the LoL-only features of `03-plan-final.md` §9 and its storage table survive the port. Frozen at T0 (D4). A change to a test listed here needs one PR-body line: the test title, the reason, and the plan row (a §9 row, an M row or a red-list row). A renamed test updates its title here in the same PR.

Titles are exact. A title with `{a, b}` is one test per value of its loop.

## Tests

| §9 row | Spec | Title |
| -- | -- | -- |
| 1 | `draft.spec.ts` | Draft board: plays a best of 3 from the top recommendations, locks picks, undoes, ends the series |
| 1 | `draft.spec.ts` | Draft board: with no team of yours the scouted team is Them and Us waits for a pick |
| 1 | `draft.spec.ts` | Draft board: a remembered team equal to the scouted one never sits on both sides |
| 1, 19, `draftbook-own-team` | `draft.spec.ts` | Draft board: the older own-team key moves to my-team once, and the board follows a team change |
| 1 | `spec.spec.ts` | Draft board: the board shows 20 steps and recommendations with reasons and x/n games |
| 1 | `spec.spec.ts` | Draft board: each pick updates the step, the board and the recommended list |
| 1 | `spec.spec.ts` | Draft board: Fearless pool shrinks in game 2, locked champions cannot be picked, game 3 stays closed until game 2 ends |
| 1 | `spec.spec.ts` | Draft board: series length Best of 1, 3 and 5 changes the game tabs |
| 1 | `spec.spec.ts` | Draft board: after the first step Us, Them and the sides are locked with the reason, and Start over unlocks them |
| 1 | `spec.spec.ts` | counter-strategy: the Draft board lists lane answers and comfort picks with x/n |
| 2 | `spec.spec.ts` | macro context: Jungle shows the start side with x/n |
| 2 | `part-b.spec.ts` | Jungle names the season it reads instead of offering a window it ignores |
| 3 | `spec.spec.ts` | macro context: Objectives shows first turret, herald, dragon and grubs with x/n and the league |
| 3 | `spec.spec.ts` | macro context: Objectives side filter changes the numbers |
| 3, 12 | `part-b.spec.ts` | click to filter on Objectives: a side in the table head sets side and shows as a chip |
| 4 | `flows.spec.ts` | map: hover shows a tooltip with a sample inside the map, click pins it |
| 4 | `flows.spec.ts` | map: area buttons zoom to a named area and "Whole map" resets |
| 4 | `spec.spec.ts` | macro context: Vision and fights shows ward and kill density with a hover count and a team-vs-league view |
| 4 | `spec.spec.ts` | Vision and fights: kills with no cell say so instead of a verdict |
| 4 | `part-b.spec.ts` | Vision: picking a phase asks the API for it, and the minute chart has x/n |
| 4 | `part-b.spec.ts` | Vision: a phase with no kept cell is greyed with its reason in view |
| 4 | `part-b.spec.ts` | Vision: the When chips, the map note and the map captions count the same control-ward total |
| 4 | `part-b.spec.ts` | Vision: the Control wards view says ward spots are estimated |
| 5 | `part-b.spec.ts` | surfaced fields: Economy shows raw CS per minute, Start pick bars name who plays it with x/n |
| 6 | `pages.spec.ts` | /accuracy loads clean at {1440, 390} in {dark, light} |
| 6 | `pages.spec.ts` | /accuracy puts a sample beside every percentage |
| 6 | `pages.spec.ts` | /accuracy has no serious accessibility issue (1440, light) |
| 7 | `spec.spec.ts` | judge question 1: Start shows which bans and picks repeat, each with x/n games |
| 7 | `spec.spec.ts` | judge question 1: Start words their most common first-phase ban as a denial, with x/n games |
| 7 | `spec.spec.ts` | judge question 1: bans aimed at them, with x/n games |
| 7 | `part-b.spec.ts` | Start: the Fearless table lives on the Draft board only, and "More on their draft" is a rule, not a box around cards |
| 7, 13 | `part-b.spec.ts` | Start: every "What we're sure of" card carries 30% or more of 10 or more games |
| 8 | `spec.spec.ts` | Head to head: advice in words with x/n, and the likeliest first ban with reasons |
| 9, 22 | `report.spec.ts` | checklist: added, ticked, moved across to the cover, kept after a reload, gone after reset |
| 9 | `report.spec.ts` | planning board: search adds, arrows reorder and change rows, drag moves, print keeps it without controls |
| 9 | `report.spec.ts` | planning board works at 390 px with the keyboard |
| 9 | `report.spec.ts` | keyboard drag: Space picks a name up, arrows move it between slots and rows, Space drops it, the live region says where |
| 9 | `report.spec.ts` | data tiles: copied onto a board row with their x/n, a duplicate refused, reordered in their list and kept in print |
| 9 | `report.spec.ts` | pool tray: search finds a name, a pointer drag drops it on a row |
| 9 | `report.spec.ts` | sections: dragged by the grip with the mouse and the keyboard, the arrows stay |
| 9 | `report.spec.ts` | a finger moves a name between rows; the keyboard still works |
| 9 | `report.spec.ts` | map block: an icon dropped on the minimap sits where it lands, arrows nudge it, Delete removes it |
| 9 | `report.spec.ts` | a cover that grows past one printed page shows a warning; nothing moves by itself |
| 9, 18, `report-sheet-theme` | `report.spec.ts` | {light, dark} sheet prints with its colours and the notices |
| 9 | `report-print.spec.ts` | {light, dark} sheet prints on 1 to 3 A4 pages |
| 9 | `report-print.spec.ts` | compact cover: a few large icons, each value with its x/n, no server PDF |
| 9 | `report-print.spec.ts` | the sheet on screen is the width it prints: A4 content, same text size |
| 9 | `report-print.spec.ts` | with the planning board and a checklist added, the sheet still prints on 3 pages or fewer |
| 12 | `spec.spec.ts` | judge question 2: the game-in-series filter changes Start and the API call |
| 12 | `spec.spec.ts` | filters: a game place with no games is greyed with its reason as text, not a tooltip |
| 12 | `part-b.spec.ts` | click to filter on Start: the blue side record sets side and shows as a chip |
| 12 | `part-b.spec.ts` | opponent filter: a team never met in the window is greyed with its reason |
| 16, 20 | `start.spec.ts` | the sidebar team card opens the team list |
| 21 | `start-overview.spec.ts` | the old address {/summary, /brief, /reference} redirects to {/teams/cloud9-kia, /teams/cloud9-kia/report, /accuracy} and keeps the search |
| 23 | `z-api-coverage.spec.ts` | every endpoint in the contract is called by some page |
| 23 | `part-b.spec.ts` | Players: a lane answers popover asks the API and shows x/n |
| 3 | `part-b.spec.ts` | Objectives: the control wards share is x/n wards and at most 100% |
| `theme` | `fixes.spec.ts` | blocked storage: the page still gets a theme, and the theme button still switches it |
| `intro-seen` | `flows.spec.ts` | plays on a fresh session, not after a reload |
| `intro-seen` | `flows.spec.ts` | intro is absent when the system asks for reduced motion |

## Renamed

| Task | Row | Title at `c4bc668` | Title now |
| -- | -- | -- | -- |
| T0 | M1, M5 | judge question 1: slot-by-slot repeats and bans against this opponent | judge question 1: bans aimed at them, with x/n games |
| T0 | M16 | macro context: Jungle shows the start side and scuttle follow-up with x/n | macro context: Jungle shows the start side with x/n |
| T0 | M26 (D17) | Vision and fights: kills with no cell at 8+ say so instead of a verdict | Vision and fights: kills with no cell say so instead of a verdict |
| E1 | red list A (`start-overview`), §8c | the old address {/summary, /brief, /reference} redirects to {/, /report, /accuracy} and keeps the search | the old address {/summary, /brief, /reference} redirects to {/teams/cloud9-kia, /teams/cloud9-kia/report, /accuracy} and keeps the search |

T0 also added the Players lane answers test and the Objectives control wards test to the Tests table ("What" step 5).

## Added by later tasks

These do not exist at `c4bc668`. The task that adds one writes its exact title here.

| §9 row | Task | Test |
| -- | -- | -- |
| 1 | L2 | `tests/lib/draft/series.test.ts`: every test |
| 1 | L2 | `tests/hooks/use-series.test.tsx`: every test |
| 1 | L2 | `draft.spec.ts` "Draft board: a missed ban takes its step with no champion, and Undo gives it back" |
| 1 | L2 | `draft.spec.ts` "Draft board: when the other team wins game 1 the loser picks first in game 2, and Undo goes back across the games" |
| 1 | L2 | `draft.spec.ts` "Draft board: the Game 1 tab shows the finished draft, and "Back to game 2" returns to the live one" |
| 1 | L2 | `draft.spec.ts` "Draft board: a window change keeps the series and its step" |
| 1 | L2 | `draft.spec.ts` "Draft board: after step 3 the Us field is disabled and says why" |
| 6 | L9 | `accuracy.spec.ts` "Accuracy: "How often the real action was in our five" shows each list with x/n, and the step chart gives x/n on hover" |
| 7 | L1 | `start-overview.spec.ts` "the Head-to-head tile asks /habits in the matchup's own window" |
| 8 | L7 | `matchup.spec.ts` "a gone champion survives a reload, reaches the preview and can be removed"; `matchup.spec.ts` "Head to head asks both teams' /habits in the matchup's own window" |
| 9 | L8a, L8b | seed test; layout-id and print tests |
| 10 | L2 | `draft.spec.ts` "Draft board: at most one splash or loading art on the screen" |
| 11 | L1 | `start-overview.spec.ts` "Start says so when the API answers in another window than the one asked" |
| 15, `team` | C2 | `n-nav.spec.ts` "with a saved team, / and an old page link open that team" and "the last team is saved once its page has opened"; Val's "with no team and none saved, / opens the team list" is not ported twice: E1's `start.spec.ts` test of that title holds it |
| `my-team` | C2 | `n-vs.spec.ts` "a remembered team refills vs after the team changes and my-team keeps its key" |
| 9 (D16) | C2 | `fix-review.spec.ts` "match report with no opponent: a remembered team fills vs, and every /sheet call carries an opponent" and "match report with no opponent and your team not in the data: /sheet asks with a team they met, and the draft with no opponent applies" (Val's "/sheet with no opponent" test, inverted) |
| 17, 15 | E1 | `start.spec.ts` "with no team and none saved, / opens the team list" |
| 18 | E1 | `flows.spec.ts` "the footer links About, Privacy and Terms" |
| 18, Player flags | E1 | `flows.spec.ts` "/terms carries the Riot notice, the licence line, the credit and the data cut" |
| `report-draft:lol:...`, `report-templates:lol` | L8a | seed test |
| Player flags | L3 | `part-b.spec.ts` "Players: flags come from /api/players, and Russia and Belarus never show"; unit `flags.test.ts` "trims and lowercases the handle before the lookup" and "never shows Russia or Belarus, whatever the case of the code" |

- `part-b.spec.ts` "opponent filter: a team never met in the window is greyed with its reason": locator role `textbox` to `combobox` for "Search opponent" (D23, E1 role locators, P5R3-01); the asserted fact is unchanged (L1).
- D23 (E1, P5R3-01), not applied: the plan's `textbox` to `searchbox` locator edits for "Search teams" were not made. S5b kept LoL's plain team search input, with no `type="search"` (PR #62, Deviations), so its role stays `textbox` and the frozen tests that look it up pass unchanged (PR #65). If a later task gives the input `type="search"`, every `getByRole('textbox', { name: 'Search teams' })` in `e2e/` switches to `searchbox` in that task, with a line here.
- `spec.spec.ts` "judge question 2: the Fearless shift table runs game 1 to 5 with x/n, and says when too few reached game 3 to 5": scrolls the card into view before reading its `innerText`, because `Block`'s `content-visibility: auto` leaves an off-screen card's `innerText` empty (§9 row 1); the asserted fact is unchanged (L2).
- `part-b.spec.ts` "Head to head without an opponent: the inline team list greys teams with no games in the window, reason shown" (was "a wide team grid greys..."; not frozen): it reads the inline `TeamList` of `NeedOpponent`, because the team dialog is gone (`06-val-style-sync.md` D12); the asserted fact is unchanged (L7).
- `part-b.spec.ts` "Objectives: the control wards share is x/n wards and at most 100%": scrolls the row into view before reading its `innerText`, because the row sits in a `Block` below the fold and `content-visibility: auto` leaves its `innerText` empty (§9 row 3, M25); the asserted fact is unchanged (L4).
- `part-b.spec.ts` "Players: a lane answers popover asks the API and shows x/n": clicks the trigger by role `button` and reads the `dialog`, because the popover now opens in a portal (Radix `Popover`) instead of inside `details`, so the Lineup table's scroll box no longer clips it (Phase 8 C-03, §9 row 23); the asserted fact is unchanged (F3).
- The frozen tests that call `openFilters`: `spec.spec.ts` "judge question 2: the game-in-series filter changes Start and the API call" (§9 row 12), "filters: a game place with no games is greyed with its reason as text, not a tooltip" (§9 row 12) and "macro context: Objectives side filter changes the numbers" (§9 row 3); `part-b.spec.ts` "opponent filter: a team never met in the window is greyed with its reason" (§9 row 12); and L2's `draft.spec.ts` "Draft board: a window change keeps the series and its step" (§9 row 1). The helper's button locator `/^Filters( \(|\s?\d)/` becomes Val's `/^Filters \d/`, because no page shows the old "Filters (N)" label any more (`grep -rn "Filters (" src` is empty); the asserted facts are unchanged (C2). The same locator serves the unfrozen `flows.spec.ts` filter loop and the `spec.spec.ts` opponent, side and window filter tests.
- `flows.spec.ts` "the footer links About, Privacy and Terms" (was "...and carries the Riot notice"): the footer has links only and asserts no Riot line; the notice stays on `/terms` (its test is unchanged) and on the report sheet (`report.spec.ts`, `flows.spec.ts` printed sheet), because Val's footer is clean (`06-val-style-sync.md` D10, user request of 2026-12-19; §9 row 18).
- `start.spec.ts` "the sidebar team card opens the same dialog" is now "the sidebar team card opens the team list": the card is a link to `/teams` on desktop and in the phone drawer, and the drawer closes; the dialog part of §9 row 16 is changed by the user's request of 2026-12-19 (`06-val-style-sync.md` D8). The dialog itself goes in lane D.
- `draft.spec.ts` "Draft board: the older own-team key moves to my-team once, and the board follows a team change": the team change goes through the sidebar card to `/teams` and a pick there, not the dialog; the asserted fact is unchanged (§9 row 1, 19; D8).
- Not frozen: `n-nav.spec.ts` "changing team on {page} keeps the page and drops the filters and window of the old team" (was "keeps the page and its own filters, and drops the window"): the card carries only the window to `/teams`, as Val's, so a pick keeps the page and no filter (D8). `flows.spec.ts` "the team picker changes the team in the URL and keeps the page" and `n-vs.spec.ts` "a remembered team refills vs after the team changes and my-team keeps its key" pick on `/teams` instead of the dialog.
- Retired by the user's request of 2026-12-19 (`06-val-style-sync.md` D12, §9 row 16; the team dialog is deleted, lane D): `fixes.spec.ts` "the team search box takes focus when the team window opens". The dialog it opened no longer exists; the list on `/teams` keeps its search box.
- Rewritten in lane D (§9 row 16, D12), same facts where a fact survives:
  - `start.spec.ts` "Start has no inline team grid; Change team opens the one dialog and a pick switches the team" is now "Start has no inline team grid and no Change team button; the sidebar card leads to the team list and a pick switches the team": the switch goes through the card and `/teams`.
  - `start.spec.ts` "the dialog has no serious accessibility issue" is now "the team list has no serious accessibility issue", run on `/teams`.
  - `start.spec.ts` "Match report without an opponent explains itself and opens the dialog "Which team are you?"" is now "...and lists the teams inline"; "Head to head without your team asks "Which team are you?" in the same words" is now "...lists the teams inline"; "a pick in the prompt is remembered for the next page" picks in the inline list. The asserted facts (the explanation, `vs` set by a pick, the pick remembered) hold.
  - `start-overview.spec.ts` "Start opens on all games, asks who you prepare for and keeps the other pages on their own default" is now "...opens on all games, keeps the other pages on their own default": it asserts there is no Change team button instead of opening the dialog.
  - `fixes.spec.ts` "a new team shows loading, never the last team's numbers under the new name" switches team through the sidebar card and `/teams`; the asserted fact is unchanged.
  - `fix-review.spec.ts` "head to head: going back to no team renders nothing stale" picks from the inline list.
  - `draft.spec.ts` "Draft board: after step 3 the Us field is disabled and says why" and the `Us` and `Them` field helper read the filter control, whose name is "Us: <team>" instead of "Us <team>"; `errors.spec.ts` "same team: the Draft board with vs equal to the scouted team shows the Us picker, not an error" the same. The asserted facts (disabled, the lock reason as its description, Pick a team when empty) are unchanged.
