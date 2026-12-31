# read

Turns what GRID gives into one simple form, the classes in `models.py`. It knows files and fields of GRID, and nothing of our database.

| Part | What is in it |
| -- | -- |
| `sources/` | the two sources: the hackathon's files and GRID Open Access, and the final state of a match in both |
| `feed/` | what happened inside a game, read from the stream of events: events and movement |
| `draft.py`, `champions.py` | bans and picks in their order, and the names of champions |
| `roles.py`, `items.py` | what GRID does not say: who played which role, and which items are finished |
| `names.py` | one spelling for each name |

What to know about GRID's files is in [docs/data-pipeline.md](../../../../docs/data-pipeline.md#reading-grids-files).
