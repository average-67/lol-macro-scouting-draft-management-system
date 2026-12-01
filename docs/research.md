# Research

Everything we learned before planning: what the data holds, what we tested on it, what coaches say they need, what the rules require, and what rivals do. `docs/plan.md` is built on this. Research ran from 2026-11-30 to 2026-12-01.

All figures are aggregates computed on a local, uncommitted extract of the GRID starter data. Every count is written `x/n`. The analysis was one-off and not reviewed by a second person; treat single small-sample figures as leads, not facts. Claims marked "(secondary)" rest on a secondary source or a search snippet.

## Summary

- **The data supports far more macro analysis than its README suggests.** Every event carries all ten players' positions and gold, and control-ward placements can be inferred.
- **Three popular features do not survive testing on this data:** draft-only win prediction, "ban X and their win rate drops", and a fitted model for the opponent's next pick.
- **Several drafting rules of thumb do not show up in results either:** counter-picks in every lane, second pick late in a series, and a melee-plus-ranged lane pairing.
- **What holds up is countable, rule-based evidence:** remaining pools, habits by pick slot, paired bans, priority tiers by game number, who chooses what under First Selection, and map habits by side and jungle champion.
- **Coaches ask for exactly that:** less manual gathering, what is left for each player deep in a series, and context instead of raw win rates.
- **In 2026 first pick is no longer tied to blue side.** Anything keyed on side alone is wrong for this season.

## 1. Data

### Coverage

| Item | Value |
| -- | -- |
| Series | 745 |
| Games | 1,741; 1,697 valid and finished; 1,680 with full final state and draft |
| Leagues | LCK, LEC, LTA North/South 2025; LEC, LCS 2026 |
| Patches | 15.1 to 16.17; last game 2026-10-13 |
| Cloud9 | 142 games (64 in 2025, 78 in 2026) |
| Series length | 172 one-game, 249 two-game, 231 three-game, 46 four-game, 30 five-game |
| Fearless | 0/551 multi-game series repeat a pick |

Game 4 (76 games) and Game 5 (30 games) are thin, and per-opponent samples there are single digits.

### What each source gives

| Source | Contents |
| -- | -- |
| `meta/*.csv`, `lol/series.csv` | Event, stage, date, patch, sides, winner, who played which champion |
| `draftActions` | 20 ordered actions per game; 1,667/1,680 complete, the rest have missed bans |
| Final state per game | Kills, deaths, assists, lane and jungle CS, wards killed, vision score, gold, XP, damage, level, inventory, objective counts |
| Events with game clock | Kills with positions and assisters, dragons by type, grubs, herald, baron, scuttles, towers, plates, item buy/sell/undo, level-ups |
| Every partial state | All ten players' position and net worth; median gap 2 s between samples in minutes 1 to 15 |

The whole LoL corpus parses in about 30 s on 8 cores, so one batch ingest is enough.

### Derived and verified

| Field | Method | Check |
| -- | -- | -- |
| Role | Jungler is the most jungle CS; lanes from position at 2:00 to 7:00; support is the lower CS in bot lane; then a per-player majority vote per split | 100% self-consistent in 2026; 81 to 86% per game in 2025 because of lane swaps |
| Control-ward placement | `player-lost-item` for Control Ward at the player's position | Bought minus undone, sold and placed leaves 0 to 2 in 95.1% of player-games; 288/120,079 coincide with a death; 3/3 spot checks against a VOD correct |
| First pick team | Team of draft action 7 | First pick is on red in 228/427 games in 2026 |
| Jungle route | Position at the level-2 and level-3 events, matched to the nearest camp | 97% of level-2 positions are within 1,000 units of a known camp |

Jungle timing changed between seasons: junglers reach level 2 at about 1:48 in 2025 and 1:16 in 2026; the first scuttle dies at 3:40 and 3:07. Key route metrics on level-up events, not on clock windows. An earlier clock-window version of the jungle-start metric was off for 2026.

### Not in the data

Per-camp jungle kills, trinket wards, runes, summoner spells, scrims, solo queue. 17 valid games have no final-state rows and need a fallback from `rosters.csv` and the pick/ban events. Draft action timestamps are real in a 2026 file and batched in a 2025 file (two files checked).

### GRID Open Access

Confirmed with our key: Series State returns draft order, sides, winners, kills and player-champion for LCS, LEC, LCK, LPL and Worlds 2026, back to January 2025. 5,866 LoL series are listed since 2025, many of them regional leagues, so a tier filter is needed. Team and player IDs match the starter data. It has no event feed, so it adds nothing to macro. Rate limits: 20 requests per minute for Central Data, 180 per minute and 6 per series for Series State. The terms of service (November 2026) permit building a product and displaying the data in it, and forbid export or bulk form, betting and odds-making uses, and training or evaluating a model on the data without approval. The developer documentation site is a JavaScript app we could not read.

## 2. Findings

### Fearless shift, league-wide

| Metric | G1 | G2 | G3 | G4-5 |
| -- | -- | -- | -- | -- |
| Picks from the overall top-20 champions | 52.2% | 42.2% | 33.3% | 27.6% (G4), 16.2% (G5) |
| Picks in the player's top-3 comfort | 56.7% | 48.1% | 36.0% | 23.4% |
| Bans on the meta top-10 | 41.7% | 36.7% | 30.2% | 19.9% |
| Bans on the opponent's top-3 comfort | 41.4% | 36.4% | 30.9% | 21.0% |
| First-time picks (since July 2025) | 15.0% | 15.2% | 18.5% | 21.4% |

A first-time pick wins 43.2% in Game 1, against 53.7% for a champion the player has three or more prior games on.

Priority moves in tiers. Rumble is picked 294 times in Game 1 and 43 times in Game 3 or later; Azir 247 and 43; Xin Zhao 250 and 54. Others appear deep in a series: Sylas 32 and 65, Zeri 17 and 42, Yorick 14 and 41, Jinx 6 and 36, Blitzcrank 2 and 19. (There are 723 Game 1s and 406 games at Game 3 or later.)

### Side and pick order in 2026

- Blue side wins 52.7% overall (894/1,697).
- The first-pick team wins 55.8% on blue (n=199) and 46.5% on red (n=228). This is confounded: the previous loser holds the choice and is weaker on average.
- LCS losers end up red with first pick in 81/131 games; LEC Spring losers end up red with second pick in 42/84.
- By game number the first-pick team wins 52.8%, 48.1%, 51.9% in Games 1 to 3 and 10/22 in Games 4 and 5. Losers take first pick in 72/131 Game 2s and 11/16 Game 4s.

### Draft structure in 2026

- The final pick of a team's draft is top in 316/854 cases, support 201, mid 181, jungle 112, bot 44.
- Bot and support are picked in the same rotation in 320/854 team-drafts.
- Flex picks seen in two or more roles: Ambessa, Varus, Aurora, Jayce, Anivia, Aatrox, Poppy, Zaahen and others.

### Early-game events and winning

First baron 85.6%, gold lead over 2k at 15 minutes 86.2% (n=549), gold lead at 15 69.2%, first tower 67.5%, herald 63.0%, first dragon 58.0%, first blood 56.5%, all three grubs 54.0%. First tower falls in bot lane in 796 games, top 631, mid 253.

### Cloud9 in 2026

- Blue 26/34, red 22/44. By game: 19/27, 14/27, 13/18, 1/5.
- Won Game 1: series 17/19. Lost Game 1: 3/8.
- After a loss: red with first pick in 15/23 games. After a win: blue with second pick in 18/25. Record blue with second pick 15/21; red with first pick 15/30.
- Most banned against Cloud9: Ziggs 30/73, Cassiopeia 23, Nocturne 22, Bard 19.
- Pools: Thanatos 23 champions (widest top in the LCS), Blaber 17, APA 16, Vulcan 16, Loki 13, Zven 13, Tactical 12.
- First neutral objective is a dragon in 68% of games, the highest in the LCS.
- Blaber starts topside 20/30 on blue and 33/43 on red; this depends on the champion (Jarvan IV 8/9, Vi 3/7). 53% of his kill involvements before 8:00 are bot side (n=59).
- Lane gold at 15 against the lane opponent: Thanatos +202 (ahead 62%), Loki +106 (63%), APA -331 (34%).
- Worlds 2026 Play-In (via Open Access): lost 2-3 to Karmine Corp.

### LYON, the main rival (Cloud9 are 9/22 against them in 2026)

- 42/61 overall; on red 15/19.
- Varus: picked in 6/12 games where it was available, 6/6 on it; banned by either team in 34/57.
- Phase-1 bans against Cloud9: Ziggs 7, Seraphine 7, Vi 7, Cassiopeia 6.
- Their jungler's start depends on the champion: topside 2/8 on Wukong, 6/7 on Vi.
- Only 21 games at Game 3 or later and 7 at Game 4 or later.

## 3. Tests that changed the plan

### Draft-only win prediction does not work

On a 420-game 2026 holdout: always-blue 54.8%, team strength only 63.3%, draft only 53.6%. Adding draft to team strength gave no reliable gain. Published work and three other repositories report the same: draft-only on pro games is 52 to 57%, team strength reaches 64 to 69%, and draft adds roughly nothing on top.

### "Ban X and their win rate drops" is noise at this sample size

We tested all 97 team-champion pairs with enough games in 2026, corrected for opponent strength. 15 fell outside the 80% band where about 19 are expected by chance, and 7 outside the 95% band where about 5 are expected. Twice as many pointed the wrong way as the right way. The example in the brief cannot be reproduced honestly as a win-rate claim.

### A fitted next-pick model adds nothing over a simple list

| Ranking | Top-5 before the draft | Top-5 during the draft |
| -- | -- | -- |
| Fitted model with player history | 63.3% | 44.8% |
| The role's most-picked champions, last 45 days | 63.2% | 44.0% |
| Player's games played | 50.4% | 37.5% |

4,263 picks from 2026. A rival reports 62.6% against 50.1%; that margin comes from comparing against the weak baseline. During the draft the list gets more accurate for late picks (54% for picks four and five). The fitted model is also overconfident: its 35% calls come true 24% of the time.

### Rules of thumb from a drafting guide

"The Art of Fearless Draft" (quach, October 2026) states several checkable rules. We tested them.

| Rule | Data | Verdict |
| -- | -- | -- |
| Match bans: ban one half of a 50/50 matchup and the other team bans the other half | In 2026 a Malphite ban comes with a Jayce ban from the other team in 19/30 games (3.2 times chance); Nautilus with Orianna in 81/111 | Visible; surface paired bans |
| Priority tiers: lower-priority champions come up as top picks are used | See the tier figures in section 2 | Visible; build the tier list per game number from data |
| Late picks define the comp | Final-pick role distribution in section 2 | Visible as behaviour; flag unusual roles held late |
| Second pick gets more valuable deeper in a series | First-pick win rate by game number in section 2 | Not shown |
| Counter-picks in every lane win the draft | Picking after the lane opponent wins 49.5% top, 47.9% mid, 49.7% bot, 52.4% jungle (about 3,300 games per role) | Not shown; do not score drafts by counter-pick slots |
| Stagger or pair the bot duo | Split inside the first phase wins 45.6% (n=228) | Within noise |

Two further rules are countable but untested: leave an odd number of top-priority champions open as first pick and two or three as second pick; and the "block play" of taking a fragile third pick and banning its counters in phase two.

### Melee plus ranged in one lane

Attack type comes from Meraki's public champion data, an outside source. 38 picks of the two newest champions were left out.

| Bot lane pairing | Games | Win rate |
| -- | -- | -- |
| Ranged carry, melee support | 2,061 | 50.0% |
| Ranged carry, ranged support | 1,183 | 49.6% |

When the two types meet (493 games), double-ranged is ahead in lane gold at 15 minutes in 59.2% of games (+269 on average) but wins 49.9%. Solo lanes behave the same: ranged into melee is ahead at 15 in 66.2% of top-lane and 58.6% of mid-lane games and wins 49.1% and 49.9%. Team win rate is flat across the number of melee champions. The usable fact is the trade: ranged pairings win lane, melee pairings win later. The individual support matters more than its type (Alistar and Rakan 54%, Nautilus 43.9%, each over 300 games).

### Macro metrics tested

Usable: jungle proximity to each lane, early gank zone, time in the enemy jungle, first recall, first tower lane, lane gold difference at 10 and 15, first objective priority. Weak: level-1 invades (3 to 4 per LCS team) and first-dragon contests (only 5% have three or more opponents nearby). Jungle start side does not predict where the first gank lands (bot 51% after a botside start, 48% after topside, n=420).

## 4. Metric sets

Status: **tested** means computed on the local data with a sane result; **derivable** means the fields exist but it has not been run.

### Draft

| Metric | Definition | Status |
| -- | -- | -- |
| Pick and ban rate when available | Over games where the champion was neither locked nor banned | Tested |
| Slot habit | Champion and role by pick-order slot, split by first or second pick | Tested |
| Ban targets | Share of bans on meta top-10 against opponent comfort top-3 | Tested |
| Paired bans | Champion pairs banned by opposite teams above chance | Tested |
| Flex use | Champions played in two or more roles, with games per role | Tested |
| Final-pick role | Which role a team holds for its last pick | Tested |
| Ban intent and telegraph | A ban that removes the counters to a champion the team then picks | Derivable |
| Avoided champion | A meta champion a player never picks when it is open | Derivable |
| Draft tempo | Seconds per action | 2026 feeds only |

### Series and Fearless

| Metric | Definition | Status |
| -- | -- | -- |
| Shift by game number | Comfort share, first-time picks, top-20 share at G1, G2, G3+ | Tested |
| Priority tier | Pick share per champion by game number | Tested |
| Pool width | Distinct champions per player | Tested |
| Remaining comfort | Top-N champions per player not yet locked | Derivable |
| Spent counters | Usual answers to a pick that are already locked | Derivable |
| Freed bans and out-ban | Bans no longer needed; options left in a role against their remaining bans | Derivable |
| Burn cost | Cost of a pick to them against cost to us | Derivable |
| Choice history | What the holder chose after a win or loss; record in each setup | Tested |

### Player

| Metric | Definition | Status |
| -- | -- | -- |
| Champion record | Games, wins, recency per player-champion | Tested |
| Lane gold difference at 10 and 15 | Net worth against the same-role opponent | Tested |
| First-time pick | Win rate with no prior games against three or more | Tested |

### Early game

| Metric | Definition | Status |
| -- | -- | -- |
| Jungle route | Camp nearest the jungler at the level-2 and level-3 events | Tested |
| Proximity | Share of 3:00 to 14:00 one role is within 2,000 units of another | Tested for jungle to lanes |
| Early gank zone | Kills with the jungler involved before 8:00, by zone | Tested |
| Time in enemy jungle | Jungler's share of 1:30 to 6:00 deep in the enemy half | Tested |
| First recall | First return to base after 1:40 | Tested |
| Lane swap | Role and lane position disagree | Tested for 2025; absent in 2026 |

### Objectives and economy

| Metric | Definition | Status |
| -- | -- | -- |
| First blood, tower, dragon, herald, baron | Team rate and time | Tested |
| First objective priority | Dragon or grubs first | Tested |
| First tower lane | Lane of the first tower | Tested |
| Team gold difference at 10 and 15 | Net worth | Tested |
| Conversion | Win rate when ahead at 15 | Tested |
| Item count at objectives | Completed items per carry at an objective time | Derivable |
| Loss pattern | Which lane was behind in a team's losses | Derivable |

### Vision

| Metric | Definition | Status |
| -- | -- | -- |
| Control-ward spots | See derived fields | Tested, inferred |
| Vision score per minute, wards killed | Final box score | Tested |

## 5. What coaches need

From public interviews, team blogs and 18 video transcripts. Reddit could not be read.

- **Less manual gathering.** A G2 analyst spends "about seven hours for a report on a team". Cloud9's Halee Mason (2021): "gathering the data is the hard part".
- **What is left, per player, deep in a series.** A Vitality coach: "It's not possible for a human being to track that number of variables."
- **Context over win rates.** An LEC coach (secondary): "It is quite hard to use statistics in Fearless Draft."
- **What makes this opponent different**, not everything about them.
- **Something short to hand over.** A Team Liquid coach makes "a document and a printout" for LANs.
- **Distrusted:** opaque AI pick suggestions, broadcast-style stats, and dashboards with no analysis ("a glorified OP.gg").

### How Cloud9's coaches reason

IWDominate and YamatoCannon joined Cloud9's staff in 2026 (secondary).

- They read intent from bans: "they're setting up for first pick Orianna here with this Galio ban."
- A repeated ban leaks a weakness: "Gen.G showed their hand by banning Nocturne first every game."
- A player avoiding a meta champion is a target: "Chovy, you don't like Orianna. We're going to pick Cassio away from you."
- They track what is spent: "keep in mind what's out. Wu, Poppy, Naafiri, Lee, these are all the counters."
- They count ban budget: "You have three bot lanes that you can play in 4-5. You can't get out-banned."
- They question the choice: "They chose to go second pick. And what the hell did they get out of it?"
- They judge a draft by its plan, range, engage and item timing, never by a win rate.
- They confuse banned with locked under pressure: "if something gets banned, in my mind it's out of the pool forever."
- They distrust raw numbers: "Don't get too addicted to the score line."

What they call a draft mistake: revealing the plan early, pieces that do not pair, one damage type or one class, a flex the team will not really play, banning their own way out, and countering one lane in isolation.

LS, a draft theorist, adds two warnings: a win "isn't proof that the draft was good", and explaining why a team drafted something is hindsight.

### Worked example: Worlds 2026 final, BLG 3-1 Gen.G

Reconstructed from three analysts' transcripts; not checked against an official record.

- BLG banned the short list of champions Gen.G's jungler needs in every game.
- Game 2: BLG banned Akali and Viktor to force a blind Orianna on pick four, then attacked it in side lanes.
- Game 3: with "all the mages" used, BLG moved a mage to bot lane to dodge a bad mid matchup.
- Game 4: the usual counters to BLG's top pick were already locked.
- Side and pick order were split in every game.

### What they look at on the map

Jungle and support playing together, isolated carries, repeated early ganks, objective cadence, which lane is left without help, recall timing, item count at objectives, and whether a team keeps losing the same way. All are measurable from the event data except summoner-spell state and vision beyond control wards.

### Questions a coach asks about an opponent

1. What do they first-pick when it is open, and what do they always ban?
1. What do they ban as second pick, and what does that ban set up?
1. Do they take side or pick order, and does it change by game number?
1. Who is their narrowest player, and what is left for him by Game 3 and Game 5?
1. Which meta champion does a player avoid?
1. Which role do they pick early and build around; which do they hold for last?
1. What are their flexes, and where do they actually end up?
1. What do they play when their identity pick is banned?
1. Which counters to our pick are already used?
1. Can we be banned out of a role in picks four and five?
1. Which side of the map does their jungler play to, and with which champion?
1. Grubs or first dragon, and do they trade or contest?
1. When ahead at 15, do they close? Do they lose the same way each time?
1. How strong were the opponents behind this record?

## 6. Rules the product must model

From the 2026 LCS, LEC, LCK, international and Worlds rulebooks.

- **Draft order.** With A the first-pick team: bans ABABAB, picks A BB AA B, bans BABA, picks B AA B.
- **Fearless.** A champion picked by either team is unavailable for the rest of the series. Bans do not carry over. Before game N, 10 x (N - 1) champions are locked. The organizer confirmed "hard fearless is correct and what we expect".
- **The choice.** The holder picks one of blue, red, first pick or second pick; the opponent gets the other dimension. The previous loser holds it from Game 2. Game 1 depends on league and stage. Some finals give one team both.
- **Edge cases.** A missed ban is lost. Banning a locked champion is wasted. LCS treats a wrong ban as final; LEC, LCK and international events allow correction. Picks can be traded between players. A remade game's picks leave the lock set. New and reworked champions are restricted on their release patch, and any champion can be disabled mid-series.
- **Lineups.** Substitutions are allowed between games in LEC, LCK and Worlds.
- **Time.** Game 1 choice by 5:00 pm the day before; about 5 minutes after a game for later ones; about 12 to 13 minutes between games.
- **On stage.** No electronic devices. Head and strategic coaches may bring printed material, removed after the draft.
- **2027.** LEC keeps Fearless and First Selection. LCS 2027 is unannounced.

Not found: per-action draft timers, the LPL rulebook, and who holds the Game 1 choice in LCS Splits 2 and 3.

## 7. The field

### Existing tools

| Tool | What it does well | Gap |
| -- | -- | -- |
| Drafter.lol | Fearless and First Selection lobby, one link per series | No analytics |
| DraftBook | Team and enemy pool grids, Fearless stacks | Manual scouting input |
| ProComps | Comp alerts, predicted lane assignment | Tier list, not opponent history |
| draftlol.ai | Fearless Bo5 simulator with a win percentage | Ignores bans; fan and betting oriented |
| DraftGap, LoLDraftAI | Matchup and synergy ranking | Solo queue only |
| gol.gg | Team table of early-game rates | Static; no slot view or series state |
| Oracle's Elixir (secondary) | Free pro CSVs | Flags some 2026 draft records as wrong because of First Selection |
| fullfearless.com | Fearless simulator used by Cloud9's coaches in a mock draft | Names a "likely winner"; neither coach took it seriously |
| BPCoach (paper) | Draft-path tree with what-if, built with a pro coach | Research prototype |

### How they compute predictions

- **DraftGap:** converts win rates to a logit rating, shrinks each toward its expectation with pseudo-games, and sums champion, duo and matchup deltas. No fitted weights and no backtest.
- **LoLDraftAI:** a neural net on the ten champions, patch and rank; 56.7% self-reported.
- **CompStrength (pro data):** logistic regression; walk-forward on 17,447 games gives 64.5% with team and player strength, 54.6% draft only, 53.4% always-blue.
- **Shrinkage is standard:** `(wins + k * prior) / (games + k)`, with k around 8 for player-champion, 25 for champion, 30 to 35 for pairs.
- **Ban value without a win model:** the chance any opposing player picks the champion, minus the same for our team.

None of these numbers was reproduced by us.

### 2025 winners

| Project | What it did | Weak spots |
| -- | -- | -- |
| Spector (scouting) | One-click report with conditional draft statistics, "% when available", macro heuristics, hosted demo, 2D playback | No "so what" text, no tests, champion icons, scraped roles, derived data in a public store |
| Cloud9 Draft Assistant | Top-5 pick or ban with reasons from a weighted blend of a policy model, comfort, counter, synergy and meta | Scraped data, no published accuracy, random split, no hosted demo, raw GRID data committed |
| C9 StratOS (assistant coach) | Dashboards plus an LLM report in Evidence, Insight, Recommendation form | Stubbed features, a ratio labelled win probability, committed secrets |

The bar: solo developers, 14 to 30 thousand lines, no tests, no CI, JetBrains proof of a sentence plus `.idea/`. Scope and domain fit won.

### 2026 rivals

At least ten public repositories, nearly all Fearless boards. Their recommendation logic is hand-weighted factor sums. Where a win model was tested it did not beat team strength plus side. Two have committed model parameters fitted on the GRID data.

### Open ground

Draft linked to map habits, First Selection support, series-level planning, inferred vision, and visible uncertainty.

## 8. Constraints

### Organizer answers on Discord

- A hosted demo with aggregates is allowed; a password-protected one "is encouraged because it will simplify judging".
- A small aggregate snapshot for one or two teams may be committed so judges can run the app.
- Aggregates may be sent to an LLM for wording.
- "you are not limited to a C9-only subset"; "you may assume the judges in your category are subject-matter experts".
- Using Claude Code alongside Junie "is fine and breaks no rules"; Air runs Junie, Codex, Claude Code and others.
- Fake data is allowed if labelled but questioned when real data was available; an app that needs a local file upload "might not be a good user experience".

### Data licence

Aggregates, charts and screenshots are allowed. Do not commit derived databases or fitted model parameters; fit at build time. Keep any container image with the database private. Use of the data ends with the hackathon.

### Riot policy

Show a "not endorsed by Riot Games" notice. "Products should not remove game decisions, but may highlight decisions that are important and give multiple choices". Do not display rating scores.

### JetBrains evidence

- Commit `.idea`, `.junie`, `.run` and `AGENTS.md`, and declare where each tool was used; the organizer will verify.
- Air leaves no documented project folder and has no session export, so its evidence is screenshots.
- Junie leaves the most: `.junie/` rules, skills and commands, a co-author trailer (secondary), and per-session stats.
- Cheap artifacts: shared run configurations, one HTTP Client request per endpoint, SQL consoles for the analysis queries, a log row per agent session.
- Never commit `workspace.xml`, HTTP response history, or data source files with absolute paths.
- Last year's feedback prize went to concrete product feedback.

### Reference data

- Champion names and broad classes: Data Dragon. Subclasses, positions and attack type: Meraki (two newest champions missing). Both are outside sources and must be disclosed if used.
- Nobody publishes engage or poke labels; they would be a hand-written map, marked as heuristic.
- Camp coordinates come from Riot's current map file via Community Dragon and were validated against our positions.

### Hosting

Cloud Run with a private image is the first choice, with one instance kept warm during judging; Fly.io is the fallback. Hosts that sleep for a minute, or that expose the image publicly, are ruled out.

## 9. Open

- Open Access terms (read 2026-12-01): display inside our product is permitted; see `docs/requirements.md`. Open points are whether the hackathon's sponsor context conflicts with clause 6.1, and whether clause 8.2 covers the AI coding tools we use.
- Champion icons: decided on 2026-12-01 to allow Data Dragon champion squares with Riot's legal notice. Whether a coach tool must also register with Riot is unclear; the organizer said GRID-only entries need not.
- Control-ward inference in late-game fights (checked only for three early and mid-game placements).
- Composition checks need champion tags from an outside source.
- Two guide rules (odd and even priority picks, the block play) are untested.

## Appendix A. More figures

- **Blue side by game number:** 53.0%, 48.9%, 55.7%, 57.9% (n=76), 70% (n=30).
- **Matchup sparsity:** only 238 of 1,502 same-role champion matchups have 10 or more games, and 107 have 20 or more. Lane counter-pick statistics from this data are noise.
- **Role by pick slot, LCS 2026:** the first pick is a mid in 31% of drafts and a jungler in 24%; the second rotation of the first-pick team is a bot laner in 50%; the last pick of the second-pick team is a top laner in 41%.
- **LCS 2026 team profiles (win rate, first tower, first dragon, herald, gold at 15):** LYON 68%, 49%, 49%, 38%, +477; Team Liquid 61%, 72%, 46%, 75%, +384; Cloud9 59%, 56%, 60%, 60%, +259; FlyQuest 50%, 43%, 55%, 49%, +124.
- **Jungle proximity, 3:00 to 14:00, all games:** mid 17.3%, bot 13.6%, top 6.9%. LCS junglers range from 8.6% to 13.5% near bot lane.
- **Topside jungle start in LCS 2026 by jungler:** from about 40% to above 90%, so it separates players.
- **First recall (median):** mid 3:58, jungle 4:07, bot 4:23, support 4:29, top 4:39.
- **Level-1 invades:** 5.3% of team-games in 2026, 11.8% in 2025.
- **Dragon setup:** 30 s before the first dragon the taking team has 1.19 players near the pit on average and the other team 0.47.
- **Cloud9 champion records, 2026:** Zven Corki 8/9, Thanatos Gnar 7/8, Tactical Ezreal 6/9, Blaber Jarvan IV 6/9 and Nocturne 4/9, Vulcan Nautilus 5/10.
- **Cloud9 and Ziggs, 2026:** banned by the opponent in 30 games (Cloud9 19/30), picked by Cloud9 in 7 (4/7).
- **Open Access volume:** 111 LoL series listed for October 2026 alone, including Worlds, EMEA Masters and CBLOL.

## Appendix B. Vocabulary to use in the product

| Term | Meaning as coaches use it |
| -- | -- |
| Prio | Lane priority: the laner who can move first; also how highly a team values a champion |
| Power pick | The strongest champions of the patch, banned or taken first |
| Trade | Leaving two power picks open so each side takes one |
| Blind | Picking without seeing the lane opponent |
| Counter-pick slot | A late pick, especially the last one |
| Flex | A champion playable in more than one role, hiding the lane assignment |
| Target ban | A ban aimed at one player |
| Match ban | Banning one half of an even matchup so the other team bans the other half |
| Split the duo | Taking or banning one half of a bot-lane pairing |
| Out-banned | Every remaining option in a role has been banned |
| Answer | A pick chosen as a response to the enemy comp |
| Bait | Leaving a pick open to steer the opponent |
| Telegraph | Showing a plan through bans or repeated picks |
| Weak side and strong side | The lane left without jungle help, and the one played toward |
| Win condition | The lane or fight pattern a comp needs |
| Identity | What a comp is built to do |
| Tempo | Time lead from an earlier recall or faster clear |
| 3v3 | Mid, jungle and support fighting together |
| Draft gap | A game decided by the draft |

## Appendix C. Implementation reference

### Summoner's Rift coordinates

From Riot's current map file (via Community Dragon), in game units. Camp names other than buffs and pits were assigned by position; 97% of jungler level-2 positions fall within 1,000 units of one of them.

| Camp | Blue side | Red side |
| -- | -- | -- |
| Blue buff | 3894, 7870 | 11032, 6991 |
| Red buff | 7765, 4020 | 7102, 10901 |
| Gromp | 2178, 8430 | 12626, 6434 |
| Wolves | 3813, 6467 | 10980, 8357 |
| Raptors | 6969, 5422 | 7861, 9575 |
| Krugs | 8390, 2675 | 6449, 12199 |

Dragon pit 9838, 4398. Baron pit 5007, 10471. Scuttle kills cluster at 4665, 9388 (top) and 10187, 5400 (bot). Fountains are near 400, 450 and 14340, 14390. Map bounds come from each game's `map.bounds`.

### Timer regimes

| Patches | Notes |
| -- | -- |
| 15.1 to 15.8 | Atakhan in the game; grubs at 6:00 |
| 15.9 to 15.24 | Grubs at 8:00 and no respawn; herald at 15:00 |
| 16.x | Atakhan removed; camps at 0:55 and 1:07; scuttle at 2:55; baron at 20:00 |

Observed jungler level-ups: level 2 at 1:48 and level 3 at 2:29 in 2025; 1:16 and 1:56 in 2026.

### Formulas

- **Shrunk rate:** `(wins + k * prior) / (games + k)`, with the prior one level up (champion to league, player-champion to the player's own rate).
- **Ban leverage:** `1 - product(1 - P_player(champion))` for the opponent, minus the same for our team.
- **Likely picks:** each open role's pick counts over the last 45 days, restricted to champions that are not locked, banned or picked.
- **Role inference and control-ward inference:** see section 1.

### GRID Open Access

- Series list: `https://api-op.grid.gg/central-data/graphql`, `allSeries(filter: {titleId: 3, startTimeScheduled: {gte, lte}})`. League of Legends is title `3`.
- Series state: `https://api-op.grid.gg/live-data-feed/series-state/graphql`, `seriesState(id)` with `games { draftActions { sequenceNumber type drafter { id } draftable { name } } teams { id name side won players { id name character { name } } } }`.
- Header `x-api-key`. Keep the key out of the repository.

## Appendix D. JetBrains evidence checklist

| Action | Artifact |
| -- | -- |
| Share run configurations | `.run/` or `.idea/runConfigurations/` |
| One HTTP Client request per endpoint | `backend/http/*.http` plus a shared environment file |
| DuckDB data source and query consoles | `backend/sql/*.sql` |
| Junie rules, one skill, one command | `.junie/` |
| Junie co-author trailer on commits | Git history |
| A log row per agent session with its stats screenshot | `docs/jetbrains.md`, `docs/img/` |
| Air review screenshots | `docs/img/` |

Workflow story outline for the bonus prize: the problem and team split; which tool did what; the loop from plan to review; three cases (a feature, a bug, and one where the agent was wrong and how it was caught); numbers; concrete feedback for JetBrains; an index of evidence paths.

## Sources

Rulebooks: [LCS 2026](https://cdn.sanity.io/files/dsfx7636/news_live/360cac5b9c29e8891004ca92468a1e2489b2aa71.pdf), [International Events 2026](https://cdn.sanity.io/files/dsfx7636/news_live/d29e446e0a0d0813a8caaae1d2817dd82cfe79c6.pdf), [Worlds 2026](https://cdn.sanity.io/files/dsfx7636/news_live/faa5ce974e58615911fbee931c6123e2785a8b46.pdf).

Coaches and analysts: [Team Liquid on data](https://teamliquid.com/news/2023/10/10/sap-masters-of-data), [G2 analysts](https://www.hotspawn.com/league-of-legends/news/how-g2-analysts-make-their-players-soar), [Vitality coaches](https://esports-news.co.uk/2024/12/17/team-vitality-mac-pad-lec-interview/), [lolesports data portal](https://lolesports.com/en-US/news/how-secure-data-is-leveling-up-lol-esports-professional-competition), [Fearless after a year](https://rft.gg/news/fear-no-more-first-assessment-of-fearless-draft-after-a-full-year), [IWDominate vs YamatoCannon mock draft](https://www.youtube.com/watch?v=89f6aN5Jg7o), [The Art of Fearless Draft](https://www.youtube.com/watch?v=AlHiRUPu1Bc).

Tools and prior entries: [Spector](https://github.com/cloud9esports/spector), [Cloud9 Draft Assistant](https://github.com/cloud9esports/Cloud9DraftAssistant-JamesLandry), [StratOS](https://github.com/cloud9esports/Skys-The-Limit-Category-1), [DraftGap](https://github.com/vigovlugt/draftgap), [CompStrength](https://github.com/Specifxx/CompStrength), [fearless-board](https://github.com/UBayouski/fearless-board), [BPCoach](https://arxiv.org/abs/2311.05912).

Policies and data: [Riot general policies](https://developer.riotgames.com/policies/general), [GRID Open Access](https://grid.gg/riot-open-access/), [GRID rate limits](https://grid.helpjuice.com/rate-limits-for-products), [Meraki champion data](https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/champions.json), [Air in JetBrains IDEs](https://www.jetbrains.com/help/idea/air-in-jetbrains-ides.html), [Junie guidelines](https://junie.jetbrains.com/docs/guidelines-and-memory.html).
