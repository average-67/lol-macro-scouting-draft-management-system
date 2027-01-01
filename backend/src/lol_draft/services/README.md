# services

What each page shows is counted here, over the rows that `dao/` reads. No SQL and no sentences. Most modules have one function to start from, `build(store, team, window, …)`.

| Folder | What is in it |
| -- | -- |
| `live/` | the data of the current load, and its swap when a new one is there; the list of questions; the lists of teams, logos and test results |
| `windows/` | the seasons, events and patch ranges a team can be cut to |
| `draft/` | the board, the plan for the next game, what is left in a Fearless series, the rules of the draft |
| `draft/lists/` | the forecast: the counts behind each champion, their score, and the lanes |
| `champions/` | how a team drafts and plays its champions, their pools, items and builds |
| `players/` | the line-up, what stands out in a player, their numbers and levels |
| `game/` | gold, objectives, inhibitors, the jungle and places on the map |
| `matchup/` | two teams side by side: ratings, bans at each other, calls that held up, the match report |
| `matches/` | the history of a team, one game, and the replay of a past draft against our calls |

How a request gets here is in [docs/api.md](../../../../docs/api.md).
