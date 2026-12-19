# P5 round 2: Val shared parts, lint baseline, post-format sizes

Dry run in a detached worktree off 1a26153 (removed after the run, junctioned node_modules, nothing committed). Prototype base is the flat `components/scout` layout and the OLD contract (`Rate.hidden`, `WindowUsed`, no `ScopeOut`), so S4's ui parts were copied in by hand and the `answer` prop was typed locally. The v71 `ScopeOut` mapping is NOT verified. oxlint installed is 1.95.0 (`^1.94`). oxfmt 0.83.0 ran from a scratch install, because the shared node_modules has none.

## Measured results

### 1. Visible-text props on Val's parts (prototype, post-format)

`tsc -p tsconfig.app.json` exit 0 after the copy (only `ui/command.tsx` failed, on missing `cmdk`, which is S1; I left it out). Economy was rewired onto the new parts (`PageHead`, `Block`, `Grid2`, `KpiStrip`, `Kpi`, `KpiStat`, `Verdict`, `CompareBars`, `TableWrap`, `Section`): compiles, and every call site fit with the plan's props. `npx vitest run`: 46 tests pass (30 existing, Val's `hint.test.tsx` copied unchanged, 6 new).

Net lines against Val's file (non-blank), with git numstat added/removed:

| Part | Val | Prototype | Added / removed | What the visible-text props cost |
| -- | -- | -- | -- | -- |
| `shared/layout.tsx` (Block, Verdict, Seg, KpiStrip) | 147 | 140 | +32 / -39 | `Block`: `sub` as a `<p>` is +1 line, `attn` +2, optional `title` +1; the Hint branch goes (-11). `Verdict`: `empty` default, `rest` optional, no `slice`, no `image` block (-13). `Seg`: `disabled` and `describedBy` +9. |
| `shared/viz.tsx` (Kpi) | 140 | 134 | +8 / -14 | `note` becomes the visible bottom line: -8 lines of Hint, +2 lines. Tick `bg-foreground`: Val already has `bg-foreground` on BarList, but `bg-brand` on Kpi, 1 word. |
| `shared/bars.tsx` (BarList) | 163 | 171 | +17 / -9 | `sub` slot +4, `tone` +3, "League" legend +6, not-compact `RateText` and hatch `--chart-3` at full opacity net 0. |
| `shared/rate.tsx` | 46 | 46 | +1 / -1 | "publish" to "show". |
| `filters` `Reasons` | 12 | 12 (own file 20 with a type) | 1 class | `sr-only` to `basis-full text-caption text-faint`. Val's cmdk `Options` rows already show the reason as visible `text-caption text-faint`; only `Reasons` is hidden. `select.tsx` itself was not compiled (needs `cmdk`). |
| `page-head/page-head.tsx` | 115 | 107 | +64 / -73 | New LoL props (`title answer games plain fixed filters quick defaultWindow art children`), team line from `TeamEntry.events`, scope line "window, N games", fallback note. |
| `page-head/head-art.tsx` | 70 | 17 | +8 / -64 | One `<img>` under the mask, no wrapper opacity, no `useSearch`. |
| `page-head/team-kpis.tsx` | 58 | 42 | +16 / -34 | "Games won / Won on blue / Won on red" from `useDraftHabits().record`, value reads "12/20 games". |
| LoL-only parts (`KpiStat`, `TableWrap`, `CompareBars`) | n/a | 75 | copied | Moved unchanged. |

Total for the visible-text work on the four S6a parts: about +60 lines added, about -60 removed, so the parts get no longer. The plan's prop list covered every Economy call site, with the gaps in findings P2-04 to P2-08.

Plan's unit-test bullets for Block, Kpi, BarList, Verdict, Seg and Reasons all pass as written: `sub` text with no button, `note` text with no button and a `bg-foreground` tick, `\d+/\d+ games` row text, `sub` and "League" render, `--chart-3` tone and hatch with no opacity, default "No clear pattern in this window." with `font-semibold`, four items show four, `Seg` `aria-pressed="true"` plus `bg-primary` plus group `opacity-60` and `aria-describedby`, `Reasons` with no `.sr-only` in the tree. Radix `ToggleGroup type="multiple"` already sets `aria-pressed` on items, so `Seg` needs no explicit attribute.

Val behaviours checked:

- `sr-only`: only `Reasons`, the filter panel's live region and Hint's duplicate node. Only `Reasons` carries LoL text.
- Hover only: Block `sub` and Kpi `note` (both Hint buttons, removed by the plan), BarList row tooltip, RateText range, Kpi tick tooltip. LoL used `title` for the last three, so nothing is lost.
- `Tip` already hides its bubble when the same string is visible beside it (`shownBeside`), so a visible `Reasons` line does not double up with the chip tooltip.
- `content-visibility:auto` on Block: Playwright `isVisible` and `boundingBox` stay true for off-screen blocks (tested in Chrome, 12 blocks). No conflict with `toBeVisible`.
- Truncation: BarList label is `truncate`. See P2-06.
- Val's own tests: Val has no test for Block, Kpi, BarList, Verdict, Seg or PageHead. Only `tests/components/shared/hint.test.tsx` exists for `shared/`, and it passes untouched (Hint and Tip are not changed). `overview-body.test.tsx` asserts "too few maps to publish", which contradicts the plan's "to show". It tests an out-of-scope page, so it must not be ported.

### 2. Lint baseline (oxlint 1.95.0, also checked 1.98.0)

- `oxlint --help` for 1.95 and 1.98: no baseline, suppression, bulk-suppress or prune option. The config schema has none either.
- Works: `--max-warnings=N` (131 warnings: exit 0 at N=131, exit 1 at N=130). It is a single total, so one fixed and one added warning cancel out. `npm run lint` exits 0 with warnings today, so CI alone enforces nothing.
- Works: `-f json` gives `code` as `eslint(max-lines)`, `severity`, and `filename` as a `file:///` URL. A 40-line node script (`C:/Users/FSOS/AppData/Local/Temp/claude/s/439815540883/scratchpad/lint-baseline.mjs`, modes `write` and `check`) keys on `<code> <relative path>` with counts. Runs in about 1 s on `src e2e`. Tested: baseline of 131 lines (61 distinct) passes; adding a 5-parameter function in a new file gives `NEW eslint(max-params) src/lib/zz-new.ts`, exit 1.
- Counts on LoL code with Val's config, `src e2e`: before the format 129 warnings (127 in `src` plus the 2 prototype files outside it; matches R1), after the format 143. By rule after: only-export-components 89, per-function 12, complexity 12, max-params 10, max-lines 10, max-statements 3, others 7. 0 errors, 0 `no-restricted-imports`.
- Val itself carries 96 warnings under the same config (44 only-export, 15 complexity, 14 per-function, 6 max-lines), so copied Val files bring lines, as §11 says.

### 3. Formatting (oxfmt 0.83.0, Val's `.oxfmtrc.json`)

`oxfmt` then `--check`: first pass leaves files unformatted, second pass clean (T-02 holds). 73 files changed (+6636 / -1580) in `src` and `e2e`, plus these non-ts files: `package.json` (key order, "private" moves below "version"), `tsconfig.app.json` (17 lines), `tsconfig.json`, `index.html`, `vite.config.ts`, `src/data/player-countries.json` (360 lines).

Non-blank lines (the `max-lines` count) before and after, LoL files only:

| File | Owner lane | Before | After | Over 400 after | Plan's estimate |
| -- | -- | -- | -- | -- | -- |
| `components/scout/report-editor.tsx` | L8a | 1078 | 1908 | yes | 1908 (measured) |
| `components/scout/filter-panel.tsx` | S5b replaces | 507 | 798 | yes | n/a |
| `routes/draft.tsx` | L2 | 509 | 753 | yes | 753 |
| `routes/index.tsx` (Start) | L1 | 373 | 544 | yes | about 600 |
| `components/scout/team-picker.tsx` | S5b, L2, L7, L8b | 340 | 533 | yes | n/a |
| `routes/maps.tsx` | L5 | 304 | 526 | yes | about 480 |
| `components/scout/draft-board.tsx` | L2 | 288 | 504 | yes | not mentioned |
| `routes/matchup.tsx` | L7 | 302 | 431 | yes | about 470 |
| `components/scout/viz.tsx` | S6a replaces | 230 | 403 | yes | n/a |
| `routes/objectives.tsx` | L4 | 237 | 395 | 5 lines under | n/a |
| `routes/accuracy.tsx` | L9 | 248 | 391 | 9 lines under | n/a |
| `routes/economy.tsx` | L6 | 243 | 378 | 22 under | n/a |
| `components/scout/shell.tsx` | S5b replaces | 278 | 380 | no | n/a |
| `routes/report.tsx` | L8b | 171 | 355 | no | n/a |
| `components/scout/map-explorer.tsx` | L5 | 228 | 321 | no | n/a |
| `components/scout/report.tsx` | L8b | 184 | 301 | no | n/a |
| `components/scout/draft-detail.tsx` | L2 | 145 | 213 | no | n/a |
| `routes/players.tsx` | L3 | 123 | 188 | no | n/a |

Functions over 150 lines after the format (12): `DraftSeries` 335 (complexity 54, 43 statements), `report-editor` `Panel` 302, `matchup` `Body` 279, `maps` `Body` 254, `report` `Sheet` 253, `accuracy` `Body` 246, `objectives` `Body` 227, `economy` `Body` 197, `report-editor` `Inner` 189, `habits-extra` `HabitsExtra` 162, `draft-detail` `DraftDetail` 160, `filter-panel` `FilterPanel` 159.

Lanes that must split: L1 (`index.tsx`, at least 144 lines out), L2 (`draft.tsx` at least 353 out and `draft-board.tsx` at least 104 out), L5 (`maps.tsx`, at least 126 out), L7 (`matchup.tsx`, at least 31 out), L8a (`report-editor.tsx`, into 5 or more files). L4 (`objectives.tsx` 395) and L9 (`accuracy.tsx` 391) will cross 400 with any added line, so treat them as splitting too. L6 (`economy.tsx` 378) has 22 lines of room.

## Findings

| ID | Severity | Finding | Evidence | Proposed plan change |
| -- | -- | -- | -- | -- |
| P2-01 | major | G1's "no new warning" has no checker. `npm run lint` exits 0 on warnings, CI runs only that, oxlint 1.95 and 1.98 have no baseline or suppression feature, and `package.json` is frozen after S1 so no `lint:baseline` script can be added later. | `oxlint --help` on both versions; `--max-warnings` exit codes (0 at 131, 1 at 130) cap only the total, so a swap passes. The scratchpad script catches a new `(rule, path)` and runs in 1 s. | S2 adds `docs/refactor/screens/lint-baseline.mjs` (modes `write` and `check`, keyed `<code> <path>` with counts, `code` as oxlint prints it, `eslint(max-lines)`) and a `frontend-test` step `node ../docs/refactor/screens/lint-baseline.mjs check ../docs/refactor/lint-baseline.txt src e2e` after lint. G1 and §11 name it. S3 acceptance becomes "`write` after the move gives the same line count". No `package.json` change needed. |
| P2-02 | major | A lane that splits a file moves its warnings to new paths. The baseline holds the old path, so G1 reports "new" warnings, while §11 says lanes never add lines. 12 functions over 150 lines and 12 over complexity 20 move with their code. | Post-format list above: `DraftSeries`, `Body` in 5 routes, report-editor `Panel` and `Inner`. | §11: a lane PR may re-path baseline lines for code it moved, but may not raise any rule's total. Script mode `check --repath` fails only when a rule's total grows or a `(rule, path)` appears that the PR did not also remove under the old path. PR body names the moved lines. |
| P2-03 | major | `PageHead` as written in the S6b prop table is a new LoL file with complexity 33 (limit 20), so it adds a warning that §11 does not allow (it is not a copied Val file). | oxlint on the prototype: `function PageHead has a complexity of 33`. LoL's old `PageHead` is 21. | S6b: split into `PageHead` plus `ScopeLines` (scope line and fallback note) and a `useScope` hook, and add "no new baseline line" to S6b acceptance. |
| P2-04 | major | `KpiStrip` is fixed `lg:grid-cols-4` in Val; LoL's is `lg:grid-flow-col lg:auto-cols-fr`. Jungle, Head to head and Draft detail have 5 tiles, so at 1024 and up the fifth wraps to a second row. The plan lists no KpiStrip change, and G5 (no horizontal overflow) does not catch it. | `KpiStrip` child counts by static scan: jungle 5, matchup 5, draft-detail 5, economy 4. | S6a `KpiStrip`: keep `lg:grid-flow-col lg:auto-cols-fr` (1-line change, applied in the prototype). Add a unit assertion on the class and a G8 screenshot of Jungle at 1440. |
| P2-05 | major | `BarList` label is `truncate` with a 6rem phone column. LoL's `BarRows` wraps. At 375 px four of five real LoL labels are cut with an ellipsis and have no tooltip, which hides visible text (D6). | Chrome, Inter 14 px, 6rem column: "Mid lane, outer turret", "Bot lane, inhibitor turret", "League, blue side", "Cloud9 Kia: first dragon" clip. At 1280 px, 10rem: none clip. Label sources: `objectives.tsx:15` `TURRET()`, `jungle.tsx` rows. | S6a: in `BarList` replace `truncate` with `leading-tight` and let the label wrap (LoL's `BarRows` markup). Add a unit test that the label span has no `truncate` class, and a G5 check at 375 on Objectives and Jungle. |
| P2-06 | minor | `BarList` right column is 6.5rem on phones; without `compact` "42% 103/245 games" is 105 px against 104 px (nowrap, so it overflows by 1 px) and a `sub` line adds more. LoL's `BarRows` used `min-w-[7.5rem]` and an auto column. | Chrome measure at 375 px, 14 px Inter: 30% 3/10 = 87 px, 33% 12/36 = 93 px, 42% 103/245 = 105 px. | S6a: phone column `7.5rem` (desktop 8.5rem stays), or `auto` as in LoL. |
| P2-07 | minor | Prop names the plan leaves to lanes are more than "`against` to `baseline`": `BarRows` item `league` (a number, 8 `rate:` sites) is `ref` in Val's `BarItem`, and `VerdictBand items` is `lines` in Val's `Verdict` (7 sites). Nothing in the S6a table says so, so each lane will rediscover it. | `routes/*.tsx` grep. | Add two rows to the S6a mapping table: `BarRows` item `league` becomes `ref`, `VerdictBand items` becomes `Verdict lines`. Or keep `league` as an alias in `BarItem`, 1 line. |
| P2-08 | minor | Two Block details are missing from S6a. An untitled `Block` (the `Panel` sites) keeps Val's `mt-3.5` on the body, leaving a gap with no heading above it; the prototype makes the margin conditional on `title`. And the `attn` rationale is off: `data-attn=sure-card` and `not-enough` sit on a `li` and a `details` in `start-blocks.tsx`, not on a Card. The only Card `attn` user is `routes/index.tsx:150` (`repeat`), and no site passes `attn` to `VerdictBand`, while Val hard-codes `data-attn="verdict"`. | `grep attn=` over `src`; `e2e/start-overview.spec.ts:23,47`. | S6a: "an untitled Block has no body margin"; fix the `attn` sentence to name `repeat`, and keep `Verdict`'s `data-attn="verdict"` default with an optional `attn` prop. Add L1 acceptance: `sure-card` and `not-enough` stay on their own elements. |
| P2-09 | minor | L2 only mentions splitting `draft.tsx`, but `components/draft/draft-board.tsx` is also over 400 after the format (504), and the plan's size estimates for L1 (600 vs 544), L5 (480 vs 526) and L7 (470 vs 431) are off in both directions. L4 (395) and L9 (391) sit within 10 lines of the cap. | Size table above. | Replace the lane risk text with the measured figures; add `draft-board.tsx` to L2 details and "may split" to L4 and L9. S2's PR still lists the exact counts. |
| P2-10 | minor | S2's file list misses `package.json` (oxfmt reorders "private" below "version") and `tsconfig.app.json`, beyond R1's T-01 list. `package.json` is described as frozen from S1, and S5b acceptance diffs it against the S5a head. | `git diff` after `oxfmt`: `package.json` 2 lines, `tsconfig.app.json` 17 lines. | S2 Files: add both; §11 "frozen from S1" becomes "frozen from S2" and S1's acceptance diffs `package.json` only against S1 head. |
| P2-11 | minor | S6a says "Val's tests for these parts where they exist". There are none for Block, Kpi, BarList, Verdict, Seg or PageHead; only `hint.test.tsx` exists in `shared/`. Val's `overview-body.test.tsx` asserts "to publish", against the plan's "to show". | `tests/components` listing; test text. | Say so in S6a: all part tests are new, `hint.test.tsx` is ported unchanged, and `overview-body.test.tsx` is not ported. The 6 new tests I wrote (about 60 lines) match the S6a bullets and pass; reuse them. |

Not verified (no time or needs later tasks): the `filter-panel`, `window-fields` and `select` ports (need `cmdk` from S1), the v71 `ScopeOut` type for `answer` (and Jungle's synthetic `{ value, games }` answer at `jungle.tsx:22`, which must satisfy it), `.head-sub` and reveal CSS from S4, any e2e run.
