# Plan

How we build it, derived from `docs/requirements.md` and the evidence in `docs/research.md`. Changes go through a pull request.

## Product

One workspace for a whole Fearless series. A coach picks the opponent the day before a match and leaves with a plan for every game: what the opponent picks and bans, what each player will have left by Game 4, how they play the map, and what Cloud9 can do about it.

It answers the two questions the judges ask:

- "What pick/ban tendencies repeat most often for this opponent?" The opponent dossier.
- "How does the opponent's draft strategy shift in a Fearless Draft Game 3, 4, or 5 scenario?" The shift view and the remaining-pool board.

Four screens, used in order:

1. **Opponent dossier.** Draft habits by pick-order slot and ban phase, per-player pools, and how Game 1 differs from Game 3 and later, each shown against the league baseline.
1. **Series plan.** The side or pick-order choice, which champions to spend early or save, and projected pools for Games 4 and 5.
1. **Draft board.** The Fearless organizer: tracks a live or mock series, enforces the rules, and shows remaining pools and likely picks. A macro panel follows the champions that are locked.
1. **Match sheet.** The plan on one printable page, the only form allowed on stage.

The same views work with Cloud9 as the target, as a self-scout.

## Key choices

- **Evidence, not prediction.** Every figure is a count with its sample (`x/n games`) and links to the games behind it. Research showed that draft-only win prediction, win-rate-drop claims and a fitted next-pick model do not beat simple baselines on this data, so none of them is a headline feature.
- **Options, not answers.** Suggestions list several choices with reason tags (meta, comfort, deny, flex) and what each sets up. The tool never labels a draft good or bad from its result and never explains why a team drafted something.
- **Pick order is separate from side.** In 2026 first pick is on red in over half the games. Slots are keyed on first-pick and second-pick team; side is its own field.
- **Banned and locked look different.** Coaches confuse them under pressure. A champion banned last game is open again; a picked one is gone for the series.
- **Macro is tied to the draft.** Map habits are split by side and by jungle champion, so the panel changes as picks lock.
- **Stack.** Python 3.15 with uv, FastAPI, Polars over five Parquet tables in `.cache/tables` (no database); a React frontend that generates its API client from `contract/openapi.json`. One language per side, one dataframe library, and no database server. Changed in the backend rebuild (`docs/superpowers/specs/2026-12-03-backend-rebuild-design.md`): the DuckDB cache and its DAO layer are gone.
- **One batch ingest.** The whole LoL corpus parses in about 30 seconds, so ingestion reads every feed once and writes aggregate tables. There is no on-demand feed parsing.
- **Two sources, one shape.** The GRID starter files give drafts, results and all macro data. GRID Open Access is an optional second source for drafts and results from newer series and other leagues. Every row records its source so either can be removed.
- **Hosted demo.** The API runs on Vercel from a slim bundle (`lol-draft bundle`): opaque keys instead of GRID IDs, no box scores, macro and lane counters precomputed. `lol-draft scan` fails on any GRID ID, UUID or box-score key in the bundle or in recorded API responses. The demo is password-protected.
- **Visuals.** Champion square icons from Data Dragon, next to the champion's name, with Riot's legal notice in the footer; coaches say seeing the champions helps them think. No other Riot art: the map is a self-drawn schematic, and the look does not imitate the game client.

## Approach

Ingest starts from `lol/series.csv` and the metadata CSVs. Only games with `session_valid = True` count; IDs stay strings; `game_number` orders a series. Feeds are streamed, partial states are merged into the last full state by ID, and reversal events are applied. Where a valid game has no final state, rosters and pick/ban events fill in.

The data has no roles and no ward events, so three fields are derived and labelled as derived wherever they appear:

- **Role**: Maymin's per-game rule (jungle by neutral CS, lanes by early position, the ADC as the player nearest the support), then a per-player vote per event settles swaps.
- **Control-ward placement**: a Control Ward leaving a player's inventory, at that player's position. Trinket wards cannot be recovered.
- **Jungle route**: the jungler's position at the level-2 and level-3 events matched to the nearest camp. This is keyed on events, not clock time, because camp timers changed between seasons.

Draft rules follow the 2026 rulebooks: the 20-step order relative to the first-pick team, hard Fearless across the series, bans that do not carry over, the four-way choice (blue, red, first pick, second pick) with a configurable holder per game, empty and wasted bans, per-game lineups, a manual disabled-champion list, and voiding a remade game.

Pick and ban rates use "when available" as the denominator: games where the champion was neither banned nor already locked. Small samples are pulled toward the team's or league's baseline, and anything under a minimum sample is hidden or marked low-evidence. "Likely picks" is the list of what the open roles have picked recently, filtered to what is legal, shown with its measured hit rate.

Ingestion writes the Parquet tables once. The engine is pure functions over them, each with an `as_of` cut (`Tables.before`) and a leakage test that rewrites later games and expects identical output. Pydantic models define responses, and routes map team IDs to name slugs. Tests use synthetic GRID-shaped fixtures, never the licensed data. Nothing fitted on the data is committed; any fitted value is computed at build time.

Re-planning between games has about five minutes before the choice is due, so the board must update instantly from local state.

JetBrains evidence is captured as the work happens: shared run configurations, HTTP Client requests per endpoint, SQL consoles for the analysis queries, `.junie/` rules and skills, and a row in `docs/jetbrains.md` for each agent session.

## Feature catalogue

Every feature and metric the product shows, the phase that builds it, and where its evidence comes from. Definitions, test results and figures are in `docs/research.md` (section numbers in brackets). Every figure shows `x/n games`, uses "when available" denominators where it is a pick or ban rate, and is shrunk or hidden below the minimum sample.

### Opponent dossier (phase 1)

| Feature | What the coach sees | Research |
| -- | -- | -- |
| Slot habits | Champion and role per pick-order slot, split by first or second pick, when available | §4 Draft |
| Ban habits | Bans by phase and by pick order; bans aimed at us | §4 Draft |
| Player pools | Champions per player with games, record, recency | §4 Player |
| Pool width | Distinct champions per player against the league | §4 Series |
| Flex use and credibility | Champions played in more than one role, with games per role; whether the team really plays it there | §4 Draft, §5 |
| Shift by game number | Comfort share, first-time picks and top-20 share at G1, G2, G3+, against the league baseline | §2 |
| First-time picks | Picks with no prior games for that player, and the lower win rate that goes with them | §2 |
| Avoided champion | A meta champion a player never picks when it is open | §4 Draft, §5 |
| Final-pick role | Which role the team holds for its last pick, flagged when it breaks their habit | §3 guide rules |
| League baseline | Each figure beside the league value, to show what makes this team different | §5 |
| Opponent strength | Strength of the opponents behind every record | §5 |
| Self-scout | All of the above with Cloud9 as the target | §2 Cloud9 |

### Draft board (phase 1)

| Feature | What the coach sees | Research |
| -- | -- | -- |
| Rule engine | 20-step order by pick-order team, hard Fearless, four-way choice, edge cases | §6 |
| Three champion states | Locked for the series, banned this game, open again | §5 |
| Remaining pools | Each player's remaining comfort picks, both teams, after every action | §4 Series |
| Spent counters | Usual answers to a pick that are already locked | §4 Series, §5 |
| Freed bans | Bans no longer needed because the champion is locked | §5 |
| Out-ban check | How many options a role has left against the bans still to come | §4 Series, §5 |
| Forced blind | Which player must blind pick on pick four, and the safe picks left | §5 |
| Suggestions | Several options with reason tags (meta, comfort, deny, flex) and what each sets up | §5, §7 Riot policy |
| Champion icons | Data Dragon squares beside names, with Riot's notices | `docs/requirements.md` |

### Macro context (phase 2)

| Feature | What the coach sees | Research |
| -- | -- | -- |
| Team macro table | First blood, tower, dragon, herald, baron; first tower lane; gold difference at 10 and 15; conversion when ahead at 15 | §2, §4 Objectives |
| First objective priority | Dragon or grubs first, and when | §4 Objectives |
| Lane gold per player | Gold difference against the lane opponent at 10 and 15 | §4 Player |
| Jungle route | Camp at the level-2 and level-3 events, by side and jungle champion | §1 derived fields, Appendix C |
| Proximity and carry isolation | Share of 3:00 to 14:00 each pair of roles spends together; a bot carry left alone | §4 Early game, Appendix A |
| Early gank zones | Kills with the jungler involved before 8:00, by zone | §4 Early game |
| Time in enemy jungle | Jungler's share of 1:30 to 6:00 deep in the enemy half | §4 Early game |
| First recall | First return to base, by role | Appendix A |
| Control-ward map | Inferred placements by time window and side, labelled as inferred | §1, §4 Vision |
| Item count at objectives | Completed items per carry at dragon, herald and baron times | §4 Objectives, §5 |
| Loss pattern | Which lane was behind in the team's losses | §4 Objectives, §5 |
| Draft filter | The panel follows the champions locked on the board | §5 |

Level-1 invades and first-dragon contests are too rare to show as habits (§3).

### Series plan and insights (phase 3)

| Feature | What the coach sees | Research |
| -- | -- | -- |
| Choice history | What the opponent chose after a win and after a loss, by game number | §2 side and pick order |
| Choice adviser | What each of blue, red, first pick and second pick buys with the champions still open | §5, §6 |
| Spend or save | Cost of using a champion now, to them and to us | §4 Series |
| Projected pools | Who runs out of comfort picks first in Games 4 and 5 | §4 Series |
| Priority list per game number | Which champions rise and fall across a series | §2 priority tiers |
| Paired bans | "If you ban X, expect Y" | §3 guide rules |
| Ban intent and telegraph | A ban that removes the counters to a champion they then pick | §5 |
| Duo tracker | Bot-lane pairings left, with "split the duo" as an option | §3 guide rules |
| How to Win cards | Habit, record, what they pick instead, answers left, cost to us, evidence grade; no win-rate-drop claim | §3 |
| Lane-trade note | A lane expected to be behind at 15, from attack type (Meraki, disclosed) | §3 melee plus ranged |
| Match sheet | One printable page with the plan and a notes area | §6 on stage |
| Coach notes | Free text per opponent for what no feed holds: scrims, comfort, form | §5 |

### Optional (phase 4)

Open Access ingest under its terms; likely picks with their measured hit rate; a win range only if it beats team strength plus side (§3).

### Language

The interface uses the coaches' terms from `docs/research.md` Appendix B (prio, power pick, blind, flex, target ban, match ban, out-banned, weak side, win condition). Text states counts and options; it never labels a draft good or bad from its result.

## Presentation

- **Demo opponent:** LYON, the team with the most history against Cloud9 and full macro data. Karmine Corp (the Worlds 2026 five-game series) is the alternative if Open Access is in by then.
- **Story for the video:** the coach's problem in their own words (research §5 quotes), the day-before dossier, the series plan, a live Fearless series on the board with pools shrinking, the macro panel changing as picks lock, and the printed sheet.
- **Honesty as a feature:** show the three tests from research §3 in the methodology write-up, including the next-pick baseline a rival entry did not publish.

## Phases

### 1. Core: dossier and board

Ingest, derived roles, the opponent dossier with the shift view and player pools, and the Fearless draft board with the full rule set, remaining pools and rule-based suggestions. Self-scout comes with it at no extra cost.

**Requirements covered:** Draft Tendency Analysis & Recommendations; Modular Draft Organizer (Fearless Draft ready); both questions under What Judges Look For.

### 2. Macro context

The team macro table (first objectives, gold difference at 10 and 15, first objective priority), jungle route and proximity by side and jungle champion, early gank zones, and the control-ward map, shown beside the dossier and filtered by the board.

**Requirements covered:** Supporting Macro Context.

### 3. Series plan and insights

The side or pick-order adviser, the spend-or-save view, and "How to Win" cards. A card states what is countable: how often they pick a champion when it is available, their record on it, what they pick when it is gone, how many answers and comfort picks remain, and what it costs Cloud9. Each card carries an evidence grade. Ban-intent, telegraph, paired-ban, spent-counter and out-ban views come from the same tables, as does the priority list per game number. A lane-trade note flags a lane the draft expects to be behind at 15 minutes; research found ranged pairings win lane and melee pairings win later, with no difference in results. The match sheet prints the result.

**Requirements covered:** Data-backed "How to Win" insights; Cloud9-specific draft strategies.

### 4. Optional extensions

In order, each only if the previous phases are done:

1. Open Access ingest for newer series and other leagues. Its terms allow building a product and displaying the data, with conditions: the required attribution and notices, no export or bulk form, counts and aggregates only (no fitting, evaluating or benchmarking a model on it), and no passing its responses to AI tools unless on a qualifying paid plan. See `docs/requirements.md`.
1. Likely-picks list on the board with its published hit rate.
1. A win range on the board, shown only if a walk-forward test beats team strength plus side. Research suggests it will not.

**Requirements covered:** Live draft win-rate impact (item 3), where evidence supports it.

### 5. Release and submission

Package the hosted demo, write the methodology and tool descriptions, record a video under three minutes, and prepare `AI_SHOWCASE.md` from `docs/jetbrains.md`. Keep the demo online through 2027-02-03.

**Requirements covered:** What to Submit; all five Judging Criteria.

## Out of scope

- Language-model chat or generated prose in the product.
- A trained pick-prediction or win-prediction model as a feature.
- Lane counter-pick statistics; the samples are too thin.
- Real-time multi-user editing.
- Displayed rating scores for teams or players.
