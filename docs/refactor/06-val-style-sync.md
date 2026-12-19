# 06 Val style sync

Date: 2026-12-19. Bring Val's style changes that landed during the LoL port into LoL.

- **Val source:** `origin/main` @ `9c639961` (PR #120). The port read Val at `7549fe08`, so this sync covers `7549fe08..9c639961`.
- **LoL base:** `refactor/lol-frontend` @ `af3f3e9`.
- **Read Val code with:** `git -C ../val-tactical-scouting-utility-placement-operator-profiler show 9c639961:frontend/<path>`. Each row below names the Val commit that holds its diff.

The color rules of the port still apply. Val's shapes, sizes and motion come over. Every color stays LoL's. A new color needs the user's yes (PROGRESS, "Color decisions").

## 1. What changed in Val, and what LoL takes

| Val PR | Change | Lane |
| -- | -- | -- |
| #111 `b19c55e6` | `corner-shape: squircle` on every element and its `::before`/`::after`; `.rounded-full` and `.rounded-chip` keep `round` | A |
| #112 `6a256546` | `--radius-lg` and `--radius-xl` go from 12px to 20px; chips and buttons stay at 8px | A |
| #114 `6055e7f0` | the `--shadow-float` token | A |
| #120 `9c639961` (`d8fc2f12`) | button hover and press motion on `button[data-slot]`, `.nav-item`, `.ed-btn` and `.tap`: `brightness(1.08)` on hover, `scale: 0.97` on press, 280ms on `cubic-bezier(0.32, 0.72, 0, 1)` | A |
| #110 `28cc82a5` | scroll tokens `--scroll`, `--scroll-hover` and `--scroll-firefox`, with `@theme` `--color-scroll*`, the Firefox `@supports` rule, and the page scroll handle at `w-3.5` on `bg-scroll` | A |
| #110 `28cc82a5` | focus rings for the keyboard only: `lib/app/pointer-focus.ts` and its test, the call in `main.tsx`, and the `html[data-pointer]` CSS rule, which leaves inputs and textareas alone | A |
| #113 `d868815a` | the "Scouting" label becomes a `SidebarGroupLabel` above the team card | B |
| #114 `6055e7f0` | the team card and `TeamKpis` float on `shadow-(--shadow-float)`; the team card loses its outline | B |
| #115 `8f10a9a7` | one sliding nav highlight: `hooks/use-active-mark.ts` and its test, `.nav-mark` in `motion.css`, `nav-on` removed, `aria-[current=page]:bg-accent-tint` removed from `ui/sidebar.tsx` | B |
| #120 `9c639961` | the sidebar team card is one pressable element with the `tap` class | B |
| #110 `28cc82a5` | a window chip looks idle only when it reads Any and matches the default (`idle={c.text === 'Any' && !c.changed}`) | C |
| #110 `28cc82a5` | pinned chips and the field rows wait for `p.loading`, and the chip list keeps its height while they load | C |
| #116 `96b2e482` | the filter row pins while scrolling: `hooks/use-stuck.ts`, `data-stuck` on the filter `section`, the `.pin` CSS, and the `IntersectionObserver` stub in `filter-panel.test.tsx` | C |

Not taken:

- #110 team search, VLR regions and the Country filter: Val data and a feature, not style.
- #110 `team-info.json` removal: LoL already reads badge colours from `/api/teams` (S5b).
- #110 head art default map on Spots and Utility, and answer cards keyed on the map: Val-only pages.
- #110 hide a missing flag: LoL has it since L3.
- #117: About copy, Val only.
- #120 MapView typing and the big-function splits: a refactor, not style.

## 2. Decisions

| # | Decision | Why |
| -- | -- | -- |
| D1 | `--shadow-float` is `rgb(var(--shadow-ink) / 100%) 5px 7px 10px -10px` in light and Val's `black 5px 7px 10px -10px` in dark. G3 allows `black` for this one token. | User, 2026-12-19 (Q2): black in dark, as Val. Light keeps the port rule: Val's shapes drawn with LoL's `--shadow-ink`. |
| D2 | The scroll tokens come over with the 14px handle. Dark: `--scroll: var(--ink-6)`, `--scroll-hover: var(--ink-7)`, `--scroll-firefox: var(--ink-7)`. Light: `--scroll: var(--input)`, `--scroll-hover: var(--faint)`, `--scroll-firefox: var(--input)`, as Val. | User, 2026-12-19 (Q1): darker like Val, from LoL's ink scale, so no new hex. |
| D3 | Replaced by D8. The sidebar team card stays LoL's `<button>`, which opens the team dialog. It keeps the `ChevronsUpDown` icon, the sub line and `bg-background/60`, and adds `tap`. It drops its border for `shadow-(--shadow-float)` in both themes, as Val. | Port §3 #13 and §4a keep the button and its color. The float shadow shows in both themes (D1), so the card does not go flat. |
| D4 | Replaced by D9. The sliding mark sits only behind `SidebarMenuButton` items (`[data-slot="sidebar-menu-button"][aria-current="page"]`). LoL's featured Draft board card keeps its own active state (`border-brand bg-accent-tint`). On the Draft board the mark hides. | Val's featured item is a plain nav item. LoL's is a lift card with its own state, and its opaque `bg-card` would hide a mark behind it. |
| D5 | The user asked for these, so they are approved exceptions to `rules.md` §5: the filter row pins while scrolling, and its card fades in on an `IntersectionObserver`; the nav mark slides in 450ms with a `height` transition; the pin card runs for 450ms. Reviewers do not reject them. | The request (2026-12-19) is to port Val's style changes, and Val's main already carries them. |
| D6 | The hover brightness and the press scale apply to LoL's buttons, nav items, `.ed-btn` and `.tap`, as in Val. Disabled controls are left out. | A filter, not a color token. The hover colors underneath stay LoL's. |
| D7 | `--pin-top` on phones is LoL's measured header height. The expected value is 57px: a 44px button, `py-1.5` and a 1px border, the same as Val's. Lane C measures it at 375px before it writes the value. | The pinned row must sit under the sticky header. |

## 3. Gates

The port's shared checks (`03-plan-final.md` §4) apply. These are the differences:

- **G1:** `npm run lint` with 0 errors, `npm test`, `npx tsc -b`, `npm run build` and `npm run format:check`.
- **G2:** the new keys `--shadow-float`, `--scroll`, `--scroll-hover` and `--scroll-firefox` go on the allowlist at their LoL values, each with a line that names this plan. The radius change is not a color. The scripts read Val's CSS from `../wt-val-src`, which is recreated at `7549fe08`.
- **G3:** passes with one allowlist entry: `black`, for the dark `--shadow-float` (D1). No new hex.
- **G4:** the card shadow and borders are unchanged. A light `.bg-card.rounded-lg` still has `rgb(10, 20, 40) 5px 5px 20px -5px`.
- **G5:** 375, 768 and 1440px on every page the lane touches. Lane C runs it on every page with a FilterPanel, the Draft board included, scrolled so the row is pinned.
- **G9 and G10:** the sidebar menu button loses its current `bg-accent-tint` (it moves to the mark span), and the team card's class set changes. Update the pair or probe allowlist with a reason line. Do not hide these changes.
- **e2e:** the full suite once before each PR, one suite at a time. The local `e2e:visual` baselines drift everywhere from the 20px radius, so rebuild them after lane A. That drift is not a regression.

## 4. Lanes

Order: A first. B and C run in parallel after A merges, because both read A's tokens.

### A. `refactor/val-style-base`

- **Files:**
  - `frontend/src/styles/index.css`, `frontend/src/styles/motion.css`
  - `frontend/src/components/app/page-scrollbar.tsx`
  - new `frontend/src/lib/app/pointer-focus.ts` and `frontend/tests/lib/app/pointer-focus.test.ts`
  - `frontend/src/main.tsx`
  - the G2 allowlist in `docs/refactor/screens/`
- **What:**
  - Every lane A row of §1, in Val's final form at `9c639961`, with D1, D2 and D6.
- **Acceptance:**
  - G1 to G5 pass.
  - The focus ring stays after Tab and goes after a click on a chip, while the filter menu's search keeps its ring after a click (`e-focus.spec.ts`).
  - A press on a primary button scales it under `no-preference` and does not under reduced motion.
  - A light card measures 20px corners.

### B. `refactor/val-style-shell`

- **Files:**
  - `frontend/src/components/app/shell.tsx`, `frontend/src/components/ui/sidebar.tsx`
  - `frontend/src/components/page-head/team-kpis.tsx`
  - new `frontend/src/hooks/use-active-mark.ts` and `frontend/tests/hooks/use-active-mark.test.tsx`
  - `frontend/src/styles/motion.css`
- **What:**
  - Every lane B row of §1, with D3 and D4.
  - The mark keeps LoL's current-page look: `bg-accent-tint`, with the text in `text-muted-foreground` and `hover:text-foreground` (`shell.tsx` NavItem).
- **Acceptance:**
  - G1, G5, G9 and G10 pass, with reasons for the allowlist lines.
  - The mark slides between pages and is placed with no motion on first paint.
  - It hides on the Draft board and under reduced motion.
  - The phone drawer's team card still opens the team dialog and closes the drawer.

### C. `refactor/val-style-filters`

- **Files:**
  - `frontend/src/components/filters/filter-panel.tsx`, `frontend/src/components/filters/window-fields.tsx`
  - new `frontend/src/hooks/use-stuck.ts`
  - `frontend/src/styles/index.css` (`.pin`)
  - `frontend/tests/components/filters/filter-panel.test.tsx`
- **What:**
  - Every lane C row of §1, with D5 and D7.
- **Acceptance:**
  - G1 and G5 pass.
  - The row pins under the header on phones and 12px from the top on desktop.
  - The card fades in once the row is stuck and out when it is not.
  - Print keeps the row in place.
  - The Draft board's filter row and its series controls do not overlap when pinned.
  - A Season chip set to a non-default range, with Patch reading Any, shows the active border.

### Every lane

- **Worktree and branch:**
  - Own worktree `Hackathon/wt-<lane>` from `origin/refactor/lol-frontend`, branch `refactor/val-style-<lane>`, and a PR into `refactor/lol-frontend`.
  - `frontend/node_modules` is a junction to `wt-lol-frontend/frontend/node_modules`. Never remove a worktree over a junction.
- **Servers:**
  - Vite runs on its own port (A 5121, B 5122, C 5123) with its own cache directory.
  - The API on 8100 is shared and started by the lead.
- **Review:**
  - A read-only Junie Lite review, with a row in `docs/jetbrains.md`.
  - CI green.
  - The lead squash-merges.
- **Code style:** no code comments, no attribution lines, named `XProps` types.

## 4b. Additions (user, 2026-12-19)

The user asked for more after the first lanes started:

- Remove the team dialog ("Who are you preparing for?"), as Val has none.
- Clean the footer as on Val, with no Riot line.
- Drop the word "games" from the header numbers ("44/102 games").
- Make the sidebar look as on Val.
- Use the LoL logo where the generic blue one still shows (About and the favicon).
- Make the whole About page look like Val's.

| # | Decision | Why |
| -- | -- | -- |
| D8 | The sidebar follows Val's `shell.tsx` at `9c639961`. The team card is Val's `Link` to `chooseTarget(page, { window })` (the `/teams` picker), with `tap`, `rounded-lg bg-raised p-3 shadow-(--shadow-float)` and no border. It has no `ChevronsUpDown` and no sub line. The featured Draft board item is Val's `NavItem` with the star, not LoL's lift card. LoL keeps its app name, logo, nav entries and `Intro`. | User: "update visual of side bar as in val". `bg-raised` is an existing LoL token. |
| D9 | The sliding mark finds `[aria-current="page"]` as in Val, so it also sits behind the featured item. | The featured item is a plain nav item now (D8). |
| D10 | The footer is Val's: the About, Privacy and Terms links only. Riot's notice stays on `/terms` and on the report sheet, as in Val, so the app still shows it (AGENTS.md). | User. The frozen E1 test "the footer links About, Privacy and Terms and carries the Riot notice" changes to "the footer links About, Privacy and Terms"; the `/terms` notice test stays. Logged in `proof-tests.md`. |
| D11 | The header numbers (`TeamKpis`) read `x/n`, as in Val, with no unit word. The label names the unit ("Games won"). | User. The sample size stays. |
| D12 | The team dialog goes. A team is switched only on `/teams`, through the sidebar card. In-page team fields follow Val: `NeedOpponent` shows Val's inline `TeamList`; the Draft board Us and Them fields use a filter `Control` of teams, as Val's `OpponentField` in `teams/team-picker.tsx`; the "Change team" buttons on Start, Head to head and Match report go, since Val has none. | User: "should be removed as old logic same as on val". Port §9 row 16 (team dialog for switching) is retired; its proof tests are logged as retired in `proof-tests.md`, with the reason. |
| D13 | `favicon.png` is LoL's gold mark, made from `logo-lol.png` the way Val's `favicon.png` matches `logo-val.png` (64 by 64, transparent). About follows Val's `components/about/about.tsx` and `routes/about.tsx` at `9c639961`, with LoL's names and links: `logo-lol.png` and `logo-lol-light.png` in place of the favicon, Val's card and list layout, and Val's `PageHead` call. | User. No new color: the mark is the existing LoL logo. |

### B. `refactor/val-style-shell`, revised

- **Rows:** the lane B rows of §1, plus D8, D9, D10 and D11.
- **Files:**
  - `frontend/src/components/app/shell.tsx`, `frontend/src/components/ui/sidebar.tsx`
  - `frontend/src/components/page-head/team-kpis.tsx`
  - `frontend/src/lib/nav/nav.ts` if `chooseTarget` or the featured entry needs it
  - new `frontend/src/hooks/use-active-mark.ts` and its test
  - `frontend/src/styles/motion.css`
  - e2e for the footer and the team card
- **Team card:** it becomes a link, but the `TeamDialogProvider` stays in `shell.tsx` until lane D.
- **Acceptance:**
  - G1, G5, G9 and G10 pass, with reasons for the allowlist lines.
  - A side by side with Val's sidebar at 1440 and 375px shows the same structure.
  - The footer has no notice, and `/terms` still has it.
  - The header reads `x/n`.

### D. `refactor/val-style-team-dialog` (after B)

- **Rows:** D12.
- **Files:**
  - delete `frontend/src/components/teams/team-dialog.tsx`
  - `team-field.tsx`, `team-picker.tsx`, `need-opponent.tsx` and their tests
  - `components/draft/series-controls.tsx`
  - `routes/teams.$team.index.tsx`, `teams.$team.matchup.tsx`, `teams.$team.report.tsx`
  - the provider lines in `shell.tsx`
  - e2e that open the dialog
- **Acceptance:**
  - G1 and G5 pass.
  - `grep -rn "team-dialog\|TeamDialog\|useChooseTeam" src e2e tests` is empty.
  - The Draft board still sets Us and Them, locks them after the first step and says why.
  - Head to head and the report still get an opponent with no team remembered.
  - The `my-team` key and the `draftbook-own-team` migration still work.
  - The full e2e suite passes, and each changed frozen test has a `proof-tests.md` line.

### E. `refactor/val-style-about` (any time)

- **Rows:** D13.
- **Files:**
  - `frontend/public/favicon.png`
  - `frontend/src/components/about/about.tsx`, `frontend/src/routes/about.tsx`
  - their tests and e2e
- **Acceptance:**
  - G1 and G5 pass.
  - About at 375 and 1440px in both themes, side by side with Val's About, shows the same layout.
  - The tab icon is gold.
  - The places credit still names Leaguepedia (L9).

Order now: A, then B and C in parallel, then D after B. E runs beside any of them.

## 5. Answered questions

| # | Question | Answer (user, 2026-12-19) |
| -- | -- | -- |
| Q1 | Should dark scrollbars take Val's darker colors (`#2e2e30` thumb, `#4b4b4c` hover, `#3d3d3f` Firefox), or LoL ink steps such as `--ink-6` and `--ink-7`? | LoL ink, darker (D2) |
| Q2 | Should the float shadow show in dark (Val draws it in black)? | Black like Val (D1) |

## 6. Progress

| Lane | State | PR |
| -- | -- | -- |
| A | merged | #85 (`e94afec`) |
| B | merged | #88 (`36daa08`) |
| C | merged | #87 (`9d1400a`) |
| D | merged | #89 (`9971d60`) |
| E | merged | #86 (`451af94`) |
