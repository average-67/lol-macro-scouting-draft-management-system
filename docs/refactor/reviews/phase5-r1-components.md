# P5 round 1: shared components (S4, S5b, S6a, S6b)

Scope read: plan v2 section 4, 4a, P1 pair table, S4, S5b, S6a, S6b, lanes, section 10; 02-diff 4a, 5, 6.7, 6.8. Val code in `wt-val-src/frontend/src/components`, LoL code in `wt-lol-frontend/frontend/src/components/scout` (pre-S3 paths, line numbers from the current tree, which equals c4bc668 for these files).

Short names: V = Val file, L = LoL file under `components/scout/` unless a route is named.

## 1. Class-swap tables

Only color-bearing classes. "same" means identical class in both. A row marked NEW means LoL has no equivalent state.

### Seg (V shared/layout.tsx:126-154) from Segmented (L viz.tsx:94-111)

| State | Val class | LoL target | LoL source |
|---|---|---|---|
| group | none (flex gap-1) | none; LoL had container `border border-input p-0.5` | viz.tsx:96 |
| button idle | `border border-input text-muted-foreground hover:text-foreground` | plan 4a says `border-border ... hover:border-input`. LoL idle is `text-muted-foreground hover:text-foreground` and NO button border (container `border-input`). See F6: use `border-input`, no hover border | viz.tsx:104 |
| selected | `border-primary bg-accent-tint text-foreground` | `border-primary bg-primary text-primary-foreground` (border is NEW; LoL had none) | viz.tsx:104 |
| focus | `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring` | drop `outline-offset-2` | base outline |
| disabled | none (no prop) | group `opacity-60`, button `cursor-not-allowed`, `aria-describedby` | viz.tsx:96,104 |
| winner buttons (draft.tsx:185) | n/a | idle `border-input` + `row-live` hover (`--accent-tint`); selected `bg-primary text-primary-foreground hover:bg-primary` | routes/draft.tsx:185 |
| lane pills (lane-leaders.tsx:36) | n/a | idle `border-input text-muted-foreground hover:text-foreground`, selected `bg-primary text-primary-foreground` | lane-leaders.tsx:36 |

### Verdict (V layout.tsx:9-63) from VerdictBand (L viz.tsx:71-91)

| Part | Val | LoL target |
|---|---|---|
| shell | Card `border-border bg-card` | same (card rule then makes top border only, approved 10 #5) |
| image wrapper | `opacity-35` + mask | no LoL call site passes `image` (grep): delete the prop |
| empty text | `text-muted-foreground` | none (LoL inherits foreground, adds `font-semibold`) |
| rest line | `text-muted-foreground` | same |

### Kpi (V shared/viz.tsx:12-86) from Kpi (L viz.tsx:16-54), KpiStat (viz.tsx:57-68)

| Part | Val | LoL target |
|---|---|---|
| card | Card `shadow-1 p-4` | same |
| label, note, delta | `text-muted-foreground`, `text-faint`, `font-medium text-foreground` | same |
| fill | `bg-chart-1`, thin hatch `var(--chart-3)` | same |
| track | `bg-track` | same |
| league tick | `bg-brand` | `bg-foreground` (viz.tsx:37). Not in 4a |
| KpiStat | no Val part | keep LoL's (viz.tsx:57) |

### BarList / BarItem (V shared/bars.tsx:172-267) from BarRows (L viz.tsx:116-147)

| Part | Val | LoL target |
|---|---|---|
| fill | `bg-primary` | `var(--chart-1)`; `tone` prop gives `var(--chart-3)` (only value used: draft-detail:47, habits-extra:57, accuracy:166,181, jungle:60) |
| thin fill | hatch `var(--primary)` + `opacity: 0.5` | hatch `var(--chart-3)`, no opacity (viz.tsx:8) |
| track | `bg-track` | same |
| league tick | `bg-foreground` | same |
| row highlight (`hl`) | `bg-accent-tint` | NEW, no LoL BarRows state |
| row hover with `onPick` | `hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring` | NEW; unused by the plan, so do not enable |
| tick legend | none | LoL line `bg-foreground` swatch + "League", `text-caption text-faint` (viz.tsx:140-144) |
| unit text | RateText forced `compact` | `compact={false}` (viz.tsx:134) |

### PairBars (V bars.tsx:271-321) from CompareBars (L viz.tsx:218-243)

| Part | Val | LoL target |
|---|---|---|
| series 1 | `bg-chart-1` | `var(--chart-1)` |
| series 2 | `bg-chart-2` | `var(--chart-3)` |
| legend swatches | `bg-chart-1`, `bg-chart-2` | `--chart-1`, `--chart-3` |
| thin dim | `opacity: 0.5` | NEW; CompareBars has no thin state (values are numbers) |
| caption | `text-faint` | `text-faint` |

### HeatCell, HeatCellLegend (V viz.tsx:88-144) from HeatCell, HeatLegend (L viz.tsx:174-215)

| Part | Val | LoL target |
|---|---|---|
| thin cell hatch | `var(--input) 0 3px` | `var(--track) 0 3px` (viz.tsx:190) |
| legend hatch swatch | `var(--input) 0 3px` | `var(--track) 0 3px` (viz.tsx:210) |
| fill, text | `color-mix(... var(--chart-1) ..., var(--card))`, `text-foreground`, `text-faint` | same |

### Block (V layout.tsx:75-120), Section, EmptyState (V section.tsx) from Panel, Card, Section, EmptyState (L section.tsx)

| Part | Val | LoL target |
|---|---|---|
| Block card | Card `border-border bg-card` | same as section.tsx:301 (LoL adds `shadow-1`, replaced by the card rule) |
| title | `text-base font-bold` (h2) | LoL `text-section font-semibold` (h3). Type, not color |
| sub | in a Hint bubble: `border-border bg-popover text-popover-foreground shadow-3` | LoL visible `text-label text-faint` (section.tsx:303). See F8 |
| Section | identical to LoL (`text-section font-semibold`, `text-label text-faint`) | same |
| EmptyState card | Card `shadow-1` | same colors |
| EmptyState button | Button default `bg-primary text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50` | LoL has the same minus `disabled:opacity-50` (section.tsx:323). Harmless extra |

### RateText (V rate.tsx) from RateText, RateBar (L rate.tsx:250-280)

| Part | Val | LoL target |
|---|---|---|
| value | `font-medium`, thin `text-faint` | same |
| empty | `text-faint`; copy "too few X to publish" | same class; copy must stay "too few X to show" (rate.tsx:252) |
| tooltip | Radix Tooltip (`Tip`) | LoL `title` |
| RateBar | none in Val | keep LoL: `bg-track`, `bg-chart-1` (rate.tsx:276-277) |

### Skeleton (V ui/skeleton.tsx) from inline skeletons (feature-tile.tsx:63, shell.tsx:288)

| Val | LoL target |
|---|---|
| `animate-pulse rounded-lg bg-track` | `animate-pulse ... bg-accent-tint` (plan 4a, correct) |

### Button, Card, Table, Toggle, Toggle-group, Collapsible, Sheet (V ui/)

| Part | Val classes | LoL target |
|---|---|---|
| Button default | `bg-primary text-primary-foreground hover:opacity-90` | same (02-diff 6.8) |
| Button outline | `border-border bg-card hover:border-brand` | same as LoL secondary |
| Button ghost | `hover:bg-accent` | same |
| Button link | `text-accent-text hover:underline` | LoL "Clear all" is `text-brand-2 hover:underline` (filter-panel.tsx:449); Val passes `text-brand-2` in className, tailwind-merge keeps it, OK |
| Button secondary | `bg-raised hover:bg-accent-tint` | no LoL use; only Val `TeamList` "Load more" (team-list.tsx:156). NEW |
| Button focus, disabled | `focus-visible:outline-2 focus-visible:outline-ring`, `disabled:opacity-50` | same focus; disabled per site (plan 4a) |
| Card | `rounded-lg border border-border bg-card` | same |
| Table | `border-b border-border`, `text-muted-foreground` head | LoL tables use the same tokens in the routes; padding only (10 #18) |
| Sheet | `bg-black/50` overlay, `bg-card` panel | LoL dialog backdrop `bg-black/50` (filter-panel.tsx:506), same |
| Collapsible, Toggle, ToggleGroup | no color | n/a. Collapsible has no LoL user (Val's only user is history) |

### Command (V ui/command.tsx) and Options (V filters/select.tsx:111-150) from Options (L filter-panel.tsx:94-160)

| State | Val | LoL target |
|---|---|---|
| search box | `border-input bg-background focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring` | same, drop `outline-offset-2` (command.tsx plan says drop; Val file has it on the wrapper, line 12 of command.tsx) |
| search icon, empty | `text-faint` | same |
| row hover or keyboard | `data-[selected=true]:bg-accent` | LoL `hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring` (filter-panel.tsx:145). cmdk keeps DOM focus on the input, so the focus outline never shows; the highlight is the only keyboard cue. NEW state, same token |
| disabled row | `data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-45` | `cursor-not-allowed opacity-45` (same value) |
| check | `text-brand` | same |
| off reason | `text-caption text-faint` | same |

### Filter chip family (V filters/filter-panel.tsx:55-66, 108-170) from chip, FilterChip (L filter-panel.tsx:64-70, 367-390)

| State | Val | LoL target |
|---|---|---|
| chip idle | `border-input text-muted-foreground [--dot-fill:transparent]` | `border-border text-muted-foreground` |
| chip hover | `hover:border-line-strong hover:text-foreground` | `hover:border-input hover:text-foreground` |
| chip selected | `border-brand bg-accent-tint font-medium text-foreground` | same |
| chip off | `cursor-not-allowed opacity-45 hover:border-input hover:text-muted-foreground` | `... hover:border-border hover:text-muted-foreground` |
| chip font | `font-medium` always | `font-medium` only when selected (class-tokens ignores weight, but G10 does not either) |
| chip focus | `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring` | drop offset |
| FilterChip active | `border-brand bg-accent-tint` | same |
| FilterChip idle (`idle` prop) | `border-input text-muted-foreground` | NEW: LoL only shows set filters. Val shows "Season: Any", "Patch: Any" chips |
| trigger hover, close hover | `hover:bg-accent` | same |
| divider | `border-brand/40` | same |
| chevron, x | `text-faint` | same |
| popover, dialog | `border-border bg-popover text-popover-foreground shadow-3`, `backdrop:bg-black/50` | same |
| Clear all | Button link + `text-brand-2` | same |
| reasons text | `Reasons` = `sr-only` | visible `basis-full text-caption text-faint` (filter-panel.tsx:72-81). See F4 |

### Team parts (V teams/) from team-tag.tsx, team-picker.tsx TeamGrid (L)

| Part | Val | LoL target |
|---|---|---|
| TeamTag without slug | `border-brand text-foreground` current / `border-line-strong text-muted-foreground` | identical to LoL team-tag.tsx:9 |
| TeamTag with slug | TeamBadge SVG on `var(--badge-N)` / `ink` | approved 10 #3; reads `teamInfo(slug)` in Val, must read `TeamEntry` |
| TeamPair | `text-faint` "against" | same |
| team card (list) | Card `lift ... hover:border-border` | drop `hover:border-border` (LoL `.lift` hover is `--line-strong`); add `data-border="full"` |
| off | `opacity-45`, `text-caption text-faint` | same |
| current team (LoL only) | none in Val list | `border-brand bg-card ring-1 ring-brand`, "Scouting now" `text-caption text-brand-2` (team-picker.tsx:52,56) |
| search box | `border-input bg-card focus-within:outline-offset-2` | NEW page, drop offset |
| Load more | Button secondary `bg-raised`, `hover:bg-accent` | NEW, no LoL equivalent |
| sidebar TeamCard | `bg-raised`, `border-border`, `hover:text-brand-2` | `bg-background/60` (shell.tsx:133). Not in 4a |
| featured nav (Val NavItem) | `text-muted-foreground hover:text-foreground aria-[current=page]:bg-accent-tint aria-[current=page]:text-foreground`; star `text-faint` | LoL featured: `lift border-border bg-card shadow-1`, icon `text-brand`, label `text-foreground`, sub `text-faint`, active `border-brand bg-accent-tint` (shell.tsx:168-176). Needs `data-border="full"` |
| plain nav item | same as Val | `text-muted-foreground hover:text-foreground`, active `text-foreground` + `.nav-ind` fill `--accent-tint` (shell.tsx:182-192, motion.css:9) |

### PageHead family (V page-head/) from PageHead, Status (L shell.tsx:255-295)

| Part | Val | LoL target |
|---|---|---|
| head card | Card (card rule) | LoL head was an uncarded strip; approved 10 #9 |
| team line | `text-muted-foreground`, braces `text-brand` | tokens exist in LoL |
| TeamKpis strip | `bg-raised`, `border-border`, label `text-faint` | tokens exist; NEW element |
| Horizon | canvas `--brand` | approved |
| HeadArt wrapper | `opacity-28` + mask | remove wrapper opacity, image `opacity-60 saturate-50 [[data-theme=light]_&]:opacity-40` (index.tsx:358, map-explorer.tsx:136). See F11 |
| fallback note | none | `text-label text-faint` (shell.tsx:274) |
| Status | `Skeleton` `h-[520px]` (bg-track in Val) | `bg-accent-tint` via S4 Skeleton |

### use-top (V hooks/use-top.tsx) from Limited (L viz.tsx:150-166)

| Val | LoL |
|---|---|
| `text-accent-text hover:underline` | `text-brand-2 underline-offset-2 hover:underline` (viz.tsx:158) |

## 2. Genuinely new states (need a decision)

None adds a color outside LoL's tokens. These have no LoL counterpart and no 4a row:

1. Idle filter chip (`border-input text-muted-foreground`), Season and Patch "Any".
2. cmdk selected row `data-[selected=true]:bg-accent` (replaces LoL focus outline on options).
3. Seg selected border `border-primary` (LoL had none).
4. BarList `hl` row `bg-accent-tint` and `onPick` row hover `hover:bg-accent` (do not enable).
5. PairBars thin dim `opacity: 0.5` (not reachable if CompareBars stays).
6. `Button variant="secondary"` (`bg-raised hover:bg-accent-tint`) in TeamList "Load more".
7. TeamKpis strip on `bg-raised` with `border-border` dividers.
8. Sidebar TeamCard `bg-raised` in place of `bg-background/60`.

Proposed decisions: allow 1, 2, 6, 7 as approved additions in section 10 (all LoL tokens); 8 keep LoL's `bg-background/60`; 3 allow; 4 and 5 never used.

## 3. Findings

| ID | Severity | Finding | Evidence | Proposed plan change |
|---|---|---|---|---|
| F1 | blocker | The S6a map sends `CompareBars` to `PairBars`, but they take different data. CompareBars takes two plain numbers, a `fmt` function, an `n` string and a `note` (CS per minute, plates per game). PairBars takes two `Rate` objects and shows percent plus x/n. A worker cannot follow the map. The P1 `pair` probe also names the objectives page, but the only CompareBars users are on Economy. The probe will find no element. | L viz.tsx:218-243; routes/economy.tsx:70,85-86 (the only call sites); V bars.tsx:269-321 (`a: Rate, b: Rate`); plan S6a map row "CompareBars -> PairBars", P1 probe "pair / objectives" | Keep `CompareBars` as a LoL-only part in `shared/bars.tsx`, like `RateBar`, with `--chart-1` and `--chart-3` unchanged. Drop PairBars/PairItem from S6a or leave them unused. Change the `pair` probe page to economy. Change the P1 pair row to `CompareBars` kept, no port. |
| F2 | major | `KpiStat` has no Val part, but the map says `KpiStat -> Kpi`. KpiStat shows a non-share value (gold, `text-gold`) with a free `n` slot; Kpi needs a `Rate`. | L viz.tsx:57-68; routes/economy.tsx:53; plan S6a map row 626 | Keep `KpiStat` as LoL-only in `shared/viz.tsx` next to Limited and TableWrap. Fix the map row. |
| F3 | major | The quick bar has no port. Val's FilterPanel has no `quick` prop, no "All games" and "Recent" group, no "Back to the default patch" link and no "Default: the latest patch..." text. It also builds the Last N chips differently (no `Last 10, 8 kept` label, no `N games` note, no hint). S5b ports the panel without it, and S6b names "the quick bar" only under page-filters, which cannot hold it (it renders inside FilterPanel). A frozen test needs the group. | L filter-panel.tsx:257-277 (QuickWindows), 337-351, lastChoices; V filter-panel.tsx:56-66 has no `quick`; V window-fields.tsx:9-30; e2e/start-overview.spec.ts:36 (`group "Recent games"`, `All games` pressed); plan S6b line 662 | Add to S5b files: `filter-panel.tsx` gets `quick`, QuickWindows, LoL `lastChoices` (kept label, note, hint) and the default-patch link. State it as a Val-side generalization (optional prop, so Val-shaped callers are unchanged). Add G7 spec `start-overview.spec.ts:36` to S5b acceptance (it is only red until E1 if URLs differ, so list it in 8b). |
| F4 | major | Val's `Reasons` is `sr-only` and the reason shows only in a hover tooltip (`Tip`). LoL shows it as visible text, and a frozen proof test says "as text, not a tooltip". Playwright `toBeVisible` passes on a 1 px sr-only node, so the test would pass while the coach sees nothing. S6b's own unit test ("a greyed game place shows its reason") needs the real behavior. | V select.tsx:36-47 (`className="sr-only"`) and :66-70 (Tip); L filter-panel.tsx:72-81 (`basis-full text-caption text-faint`); e2e/spec.spec.ts:197-204 | S5b: Val's `Reasons` renders `basis-full text-caption text-faint` text, no `sr-only`. Say so in S5b "What" and add a visibility check that rejects `sr-only` (assert `getComputedStyle(...).position !== 'absolute'` or a screenshot) to the S6b unit test. |
| F5 | major | S6b does not fix the PageHead prop shape, yet calls a wrong shape a nine-lane cost. LoL's current props are `games`, `answer`, `children`, `title`, `plain`, `fixed`. Val's are `scope`, `filters`, `abilities`, `required`, `labels`, `art`, `artMap`, `artWait`, `yours`. The plan also drops the visible scope line ("Name, window, N games") for `{ name, league }`. Frozen tests read that line. | L shell.tsx:257-282; V page-head.tsx:19-45; e2e/spec.spec.ts:81 (`/All games, \d+ games/`); e2e/part-b.spec.ts Jungle test (`Season \d{4}, \d+ games`, "the window filter does not apply here"); L index.tsx:132 (`title`), jungle.tsx:22 (`fixed`), about.tsx:7 (`plain`) | S6b "What" gets an exact signature: `PageHead({ title?, answer?, games?, plain?, fixed?, filters?: ('window'|'opponent'|'side'|'game')[], quick?, macro?, defaultWindow?, art?, children })`. State where each renders: scope line `windowLabel, N games` goes in Val's `sub` slot (kept visible, `text-muted-foreground`); fallback note as `text-label text-faint` under it; `fixed` hides the note and the filters; `plain` hides team line, KPIs, scope line. Add a unit test per prop. |
| F6 | major | Seg colors in 4a match no LoL source. LoL Segmented has a `border-input` container and borderless buttons (viz.tsx:96,104); the Draft winner buttons and lane pills use `border-input` per button. 4a says idle `border-border` with `hover:border-input` (a chip rule). It also needs `disabled` and `describedBy`, which Val's Seg lacks (draft.tsx:146,149,152 pass both). The G10 `seg` probe reads border width and color, which go from 0 to 1 px, and the P1 allowlist has no Seg entry. The G9 allowlist only lists additions, but the LoL `border-input` also disappears from the multiset. | V layout.tsx:126-154; L viz.tsx:94-111; routes/draft.tsx:146-152,185; lane-leaders.tsx:36; plan 4a rows 137-138, P1 pair row 198, P1 G10 allowlist 226-230 | Pin Seg idle as `border-input text-muted-foreground hover:text-foreground` (no hover border) and selected as `border-primary bg-primary text-primary-foreground`. Add `disabled` and `describedBy` to Seg (Val-side, optional props: group `opacity-60`, items `cursor-not-allowed`). Add to the G10 allowlist: seg border width 0 to 1 px, border color = idle `--input` and selected `--primary`. Say that winner buttons and lane pills use `Seg` only if L2 accepts the same allowlist, else keep their own classes. |
| F7 | major | `BarList` differs from `BarRows` in ways that break LoL rules. It forces `RateText compact` (drops the unit, so "3/10" instead of "3/10 games"; AGENTS says x/n games). It has no `sub` slot (habits-extra.tsx:92 uses it). It has no "League" legend for the tick, and the explanation would sit in a hover-only `sub` (F8). | V bars.tsx:236 (`compact`); L viz.tsx:134,140-144; habits-extra.tsx:92 | S6a: add `unit` display (drop `compact`, or a `compact` prop default false), a `sub` slot per item, and the legend line (`bg-foreground` swatch, `text-caption text-faint`). Add unit test: row text matches `\d+/\d+ games`. |
| F8 | major | Two Val parts move visible text into hover-only bubbles. `Block` puts `sub` in a Hint; `Kpi` wraps the label in a Hint when `note` is set. LoL shows both as visible lines. About 40 `sub=` sites and three `Kpi note=` sites (players.tsx:61 shows "N pro games", a sample). Hover-only text is lost on phones (the Hint button needs a tap) and for the "basis" rule. No section 10 entry covers it. `Block` also requires `title` (LoL `Panel` has none: draft-detail.tsx:52, draft.tsx:267), drops `attn` (index.tsx:150) and changes h3 to h2. | V layout.tsx:88-98; V viz.tsx:34-40; L section.tsx:299-307; players.tsx:61; objectives.tsx:56; maps.tsx:229 | Decide in the plan, not in lanes. Proposed: `Block` and `Kpi` render `sub` / `note` as visible text with LoL classes (`mt-0.5 text-label text-faint`; Kpi bottom line as today), Hint only for extra detail. List both Panel sites as `Block` with a visually plain card (or keep `Panel` LoL-only). Add `attn` pass-through. If the user prefers Val's look, add it to section 10 as approved change 24. |
| F9 | major | No home for `TeamField` and `useOpponentOff`. Draft board Us and Them (draft.tsx:52,53,143,144) use `TeamField`, a button that opens the team dialog. Val's `OpponentField` is a cmdk dropdown; Val's `NeedOpponent` renders an inline `TeamList`. The plan's S5b acceptance expects the dialog on `/draft` and on the report ("Which team are you?"), but the files list ports Val's `need-opponent.tsx` and `team-picker.tsx`, neither of which opens the dialog. LA forbids `components/legacy` imports, so L2 cannot keep `TeamField` where it is. `useOpponentOff` (LoL, from `Filters.opponents`) also has no destination, and Val's `useYourTeamOff` reads Val-only `teams_with_maps`. | L team-picker.tsx:180-205; opponent-select.tsx:10-37; routes/draft.tsx:52,143; matchup.tsx:20,35; report.tsx:23,41; V need-opponent.tsx:19-24; plan S5b 558,592; LA line 720 | S5b: add `teams/team-field.tsx` (LoL's `TeamField`, `YOURS`, same classes `border-input bg-background text-foreground focus-visible:outline-2 focus-visible:outline-ring`, disabled `cursor-not-allowed opacity-60`) built on `useTeamDialog`. Move `useOpponentOff` into `hooks/page-scope.ts`. Decide for Head to head and Match report: keep the dialog (`TeamField`) or take Val's inline `NeedOpponent`; the plan's scratch test says dialog, so say "NeedOpponent opens the dialog" and wire it. |
| F10 | major | The head image opacity cannot be checked and will compound. Val's wrapper has `opacity-28`; plan 4a adds `opacity-60 saturate-50` on the image "under Val's mask". Result 0.17 effective unless the wrapper opacity goes. There is no LoL PageHead image to pair with in G9 (the sources are index.tsx:358 and map-explorer.tsx:136), and no head probe in P1. Val's HeadArt is also a Valorant splash collage with crossfade layers that read `?map=`; none of that applies to LoL. | V head-art.tsx:185,163-192; plan 4a row 150; P1 probes 208-223 | S6b: HeadArt is rewritten as one `<img src={MAP_IMAGE}>` inside the mask, wrapper without opacity, no layers, no `useSearch`. Add a G10 probe `head-art` on Start (computed `opacity` of the img and its ancestors multiplied, both themes: 0.6 dark, 0.4 light). |
| F11 | minor | `Kpi` league tick is `bg-brand` in Val, `bg-foreground` in LoL, and 4a has no Kpi row. G9 would catch it, after the work is done. Also `against` renamed `baseline`. | V viz.tsx:68; L viz.tsx:37,16 | Add Kpi rows to 4a: tick `bg-foreground`. Keep the `against` prop name or rename call sites in one lane-neutral step. |
| F12 | minor | `Verdict` needs call-site edits the plan does not list: `empty` is required (matchup.tsx:73 omits it, LoL defaults "No clear pattern in this window."); `rest` is required; `slice(0, 3)` silently drops items LoL would show (check jungle.tsx:42, objectives.tsx:50, maps.tsx:226, matchup.tsx:73); empty text is `text-muted-foreground` in Val, foreground semibold in LoL. | V layout.tsx:9-60; L viz.tsx:71-91 | Port with `empty` optional and the LoL default, `rest` optional, no slice (or slice only where players.tsx:58 already does). Empty text class `font-semibold`, no muted color. |
| F13 | minor | `TeamTag` and `TeamBadge` call sites are not assigned. Val's `TeamTag` shows a badge only when `slug` is given; LoL passes none (report.tsx:112,117, shell.tsx:136, team-picker.tsx:55,199,295). Val's `TeamBadge` reads `teamInfo(slug)`, and `TeamTag` has no `colour` or `ink` props. The report sheet is paper; a `--badge-N` SVG there is a new color on a print page. | V team-badge.tsx:25-28, team-tag.tsx:51-85; L report.tsx:112,117 | S5b: say which sites pass `slug` (proposal: sidebar TeamCard, TeamList, dialog cards, Head to head `TeamPair`; not the report sheet, which keeps the neutral tag). `TeamBadge` takes `colour` and `ink` from `useTeams()` by slug. |
| F14 | minor | TeamCard and featured nav are missing from 4a. LoL TeamCard is `bg-background/60` with a games line and a dialog button; Val's is `bg-raised` and a link. The featured Draft board item is `lift ... bg-card shadow-1 border` with a `text-brand` icon, which makes it `.bg-card.rounded-lg` and top-border-only unless it carries `data-border="full"`; the S4 data-border list and 4a line 156 do not name it. | L shell.tsx:133,168-176; V shell.tsx:69,116 | Add two rows to 4a: TeamCard `bg-background/60`; featured nav `data-border="full"`, icon `text-brand`, sub `text-faint`. |
| F15 | minor | The S6b pilot pages (`/teams`, `/terms`, `/privacy`) have no team, no filters, no TeamKpis and no fallback note. The riskiest props (filters, scope line, fallback, TeamKpis) are only unit-tested before nine lanes build on them. | plan S6b 665, risk line 679 | Add to S6b acceptance: a scratch run (not merged) of the new PageHead with filters on `/teams/cloud9-kia/economy` and `/players`, running `spec.spec.ts` filter and window tests and G10, with screenshots in the PR. |
| F16 | minor | `TeamKpis` shows `x` and `/n` with no unit, against "x/n games". Val's markup has no slot for it. The plan says "x/n games" but not how. | V team-kpis.tsx:223-231 | S6b: `value()` appends `rate.unit` in `text-base font-medium text-faint`; labels "Games won", "Won on blue", "Won on red" from `HabitsOut.record`. Unit test: renders `12/20 games`. |
| F17 | minor | Smaller copy and part drift to fix at port time: Val `RateText` says "to publish", LoL "to show"; Val `Kpi` note "Few games: no verdict." has a period, LoL none; Val `use-top` link is `text-accent-text`, LoL `Limited` is `text-brand-2` (use-top "may be used" by L3 and L7, which would change a color); `ui/collapsible.tsx` has no LoL user (Val's only user is history, out of scope); Val `Tip` wraps every row in its own `Tooltip.Provider`. | V rate.tsx:11; L rate.tsx:252; V use-top.tsx:12; V ui/collapsible.tsx | S6a: keep LoL strings. Say lanes keep `Limited` and do not use `useTop` (drop it from S6a) or give use-top `text-brand-2`. Drop `ui/collapsible.tsx` from S4. |
| F18 | minor | Fate of LoL shared pieces. Clear: `RateBar`, `Limited`, `TableWrap` (kept, S6a); `champion-icon`, `why-text` (moved by S3, L2); `heat-layer`, `map-zoom` (LoL code, L5); `feature-tile` (S4 data-border, L1). Unclear: `lane-leaders` role pills use `rounded-[4px] border-input text-caption`, L2 says "use Seg" with no row for the smaller size and `capitalize` (see F6); `Section` is already identical in both apps, so S6a copies a file that does not change; `Select` (L filter-panel.tsx, used by report-editor.tsx:344,362,1067 and team-picker.tsx:37) maps to Val's `Select` in `filters/select.tsx` with an extra `chipStyle` prop that its wrapper in filter-panel.tsx hides; report-editor (L8a) must import it from the new path, not legacy. | L lane-leaders.tsx:36; section.tsx:284-292; report-editor.tsx:9 | State in S6a: `Section` is a no-op copy (skip, point lanes at Val's file). Add `Select` to the L8a file list as an import change. |

## 4. Fit summary per part (call sites that switch)

| Part | LoL call sites | Fit |
|---|---|---|
| Seg | accuracy.tsx:116; draft.tsx:146,149,152 (disabled), 185 (winners); lane-leaders.tsx:36 | needs `disabled`, `describedBy` (F6) |
| Verdict | accuracy.tsx:113; economy.tsx:51; jungle.tsx:42; maps.tsx:226; matchup.tsx:73; objectives.tsx:50; players.tsx:58 | needs optional `empty`, no slice (F12) |
| KpiStrip, Kpi | draft-detail.tsx:34-40; economy.tsx:52-57; maps.tsx:229; objectives.tsx:56; players.tsx:61 | tick color, visible note (F8, F11) |
| BarList | draft-detail.tsx:44,47; habits-extra.tsx:45,77,85,107,124; accuracy.tsx:121,165,180; jungle.tsx:60 | unit, `sub`, legend (F7) |
| PairBars | none usable | F1 |
| HeatCell, HeatCellLegend | habits-extra.tsx:150,157 and Head to head `side_by_game` (after T0) | colors per 4a; `TableCell` needs `<td>`-compatible use |
| Block, Grid2, Section, EmptyState | all routes | sub and Panel (F8) |
| RateText | 15+ sites | strings and tooltip (F17) |
| FilterPanel family | lol-filters.tsx:107-124 (all pages), report-editor Select, team-picker League Select | F3, F4 |
| PageHead, Status | 9 routes | F5, F10, F15, F16 |
| TeamTag, TeamBadge, TeamList, TeamCard, nav | shell.tsx:89,133,136,168-192; team-picker.tsx:52-56; report.tsx:112,117 | F9, F13, F14 |
| Skeleton | feature-tile.tsx:63; shell.tsx:288; start-blocks.tsx:26; matchup.tsx:246 | exact (4a) |
| Button | EmptyState, filter dialog, team dialog, draft Undo | exact; per-site disabled opacity |

Not checked: unit test files under Val `tests/` for these parts; actual contrast numbers; Val `Sidebar` and `Sheet` DOM against the e2e drawer tests (S5b risk already listed in the plan).
