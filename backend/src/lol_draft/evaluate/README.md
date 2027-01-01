# evaluate

Tests every call of the app on past games that the call has not seen. Each test is a class of the shape `Study` in `base/study.py`: a `name`, and `run(store)`. `NoteStudy` is for the many tests with one line as their result. `evaluation.py` lists them and runs them in parallel; `markdown.py` writes [docs/evaluation.md](../../../../docs/evaluation.md).

| Folder | What is in it |
| -- | -- |
| `base/` | the class `Study`, playing the seasons in order of time, ranges from drawing whole series, one form for results, `Tries` for calls that are right or wrong |
| `draft/` | the draft lists step by step, the replies to a pick, the next game, what is picked instead, bans aimed at one opponent, what a ban does |
| `forecast/` | the chance to win, before and during the draft, the better record, earlier meetings |
| `habits/` | which of a team's numbers repeat in later games, bans on proven champions, records against GRID's totals |
| `map/` | spots on the map, lane flags, side and first pick after a loss and by game of a series |
| `players/` | which numbers of a player repeat; the pool of champions; items and levels |

To add a test: write the class in the folder of its subject and add it to the list in `evaluation.py`. Why we test this way is in [docs/forecasts.md](../../../../docs/forecasts.md).
