# Features

The questions of a coach that Lookout answers, where to find each answer, and what stands behind it.

- **Call**: it held up on games it had not seen, so a coach may plan on it.
- **Estimate**: worked out and not read from the data, and shown as such.
- **Record**: a count of what happened, beside the league where there is one. No promise about the next match.

The name in brackets is the row of the test in [evaluation.md](evaluation.md) or on the Accuracy page. How the tests work is in [forecasts.md](forecasts.md). Paths are short for `/api/teams/{team}/…`, unless they start with `/api`.

## Before the draft

| Question | Page | Endpoint | Behind it |
| -- | -- | -- | -- |
| What should we do about this opponent? | Start | `forecast`, `lines`, `flags` | calls only |
| Which champions will they ban and pick at each step? | Draft, Start | `POST /api/draft/board`, `forecast` | call (Draft lists) |
| What do they pick right after this pick or ban? | Draft | `POST /api/draft/board` | call (`pick_reply`, `ban_shield`) |
| Which champions are still likely in the next game of a Fearless series? | Draft | `POST /api/draft/fearless` | call (`next_game_in_list`) |
| If we ban this pick, what do they play instead? | Draft, Head to head | `POST /api/draft/fearless`, `lines` | call (`instead_in_list`) |
| How many comfort picks does each player have left? | Draft | `POST /api/draft/fearless` | call (`player_pools`) |
| Who is likelier to win? | Head to head, Draft, Start | `matchup`, `POST /api/draft/board` | estimate (`win_estimate`) |
| Which team has the clearly better record? | Head to head | `matchup` | call (`win_gate`) |
| Do they pick first again after a loss? | Draft | `habits`, `flags` | call (`after_loss_first_pick`) |
| What happened when we met, and which bans did each side aim at the other? | Head to head | `matchup`, `history` | record |

## The players and their champions

| Question | Page | Endpoint | Behind it |
| -- | -- | -- | -- |
| Who plays, and which champions? | Players | `players` | record |
| What stands out in a player: vision, damage, creep score, lane? | Players | `players` | call (`trait_…`) |
| When do they reach level 6, 11 and 16? | Economy | `economy` | call (`level_…`) |
| How does the team play one champion? | Champions | `champions` | record |
| Which champion is stronger in lane at 15:00? | Champions | `/api/champions/{champion}/lane-counters` | call (`lane_flag`) |
| What does a league pick and ban on a patch? | Champions | `/api/champions/presence` | record |
| When is the first item done? | Items | `items` | call (`first_item_clock`) |
| What do they build? | Items | `items` | record |

## The game on the map

| Question | Page | Endpoint | Behind it |
| -- | -- | -- | -- |
| Are they ahead at 15:00? | Economy | `economy` | call (`macro_gd15`) |
| Which lane has the better creep score? | Economy | `economy` | call (`macro_cs15`) |
| When do they win: ahead, behind, early, late? | Economy | `economy` | record |
| Do they clear more wards than the league? | Vision and fights | `objectives` | call (`macro_wards_cleared`) |
| Who gets the first herald, grubs, dragon, turret and inhibitor? | Objectives, Start | `objectives` | record |
| What do dragons, soul and Baron bring? | Objectives | `objectives` | record |
| Where does the jungler start, and what follows? | Jungle, Start | `objectives` | record |
| Where is the jungler, in each part of the game? | Jungle, Start | `maps/jungler` | record |
| Where does the jungler help with early kills? | Jungle | `maps/jungler_kills`, `objectives` | record |
| Where do they ward? | Vision and fights, Start | `maps/wards` | estimate (`maps_wards`): read from the inventory, as the data has no ward events |
| Where do they kill and die? | Vision and fights | `maps/kills`, `maps/deaths` | record |
| Where do they win and lose fights? | Vision and fights, as "Kills vs deaths" | `maps/kills`, `maps/deaths` | record |

## Past matches and paper

| Question | Page | Endpoint | Behind it |
| -- | -- | -- | -- |
| What happened in that game? | the page of a match | `history`, `matches/{series}/{game_number}` | record |
| How did it play out on the map? | Replay, on the page of a match | `matches/{series}/{game_number}` | record |
| Would our list have named what they took? | Beat the forecast, the page of a match | `replay/{series}` | call (Draft lists) |
| What do I take to the desk? | Match report | `sheet` | as the answers on it |
| Who plays next? | the list of teams | `/api/planned` | record |
| How far can I trust all this? | Accuracy | `/api/accuracy` | every test |

## In every answer

- **Filters**: season, event and patches; side and game of the series where they make sense. See [api.md](api.md#which-games-count).
- **The league beside the team**, counted over games the team did not play.
- **Its sample**: "60% (12/20 games)".

## Tried, and left out

- **Recent form as a call of its own.** The last 5, 10 or 20 games predicted worse than the event they belong to.
- **Pairs of champions** (middle and jungle, or the bottom lane). The league's most common pairs named the played pair more often than the team's own.
- **How a team changes from game 1 to game 5.** Too few series to say anything.
- **The first lane a jungler visits.** Nothing repeats.

What was tested and shown as a record only is in [forecasts.md](forecasts.md#what-did-not-hold-up).
