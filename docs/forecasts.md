# Forecasts

The app makes calls about the next match. This is how a call is made, and how we find out if it is any good. The results are in [evaluation.md](evaluation.md) and on the Accuracy page.

## Three rules

1. **No call sees its own future.** A call about a match uses only games that started before it. We play the seasons again in order of time, and score each call before its match is added.
1. **A call must beat a plain guess.** "They ban what everyone bans" is a good guess, so our score stands beside the league's.
1. **A call that did not hold up is not a call.** It is shown as a record of what happened, with its count, and never as advice.

The code that answers a coach is the code that is tested. There is no second version for the test that could be better or worse than the app.

## From a test to a page

```mermaid
flowchart LR
  db[("Games with<br/>a timeline")]
  walk["Earlier games<br/>make the call"]
  score["The next one<br/>scores it"]
  range["Range from<br/>whole series"]
  verdict{"Better than<br/>a plain guess?"}
  flag["Shown as a call"]
  record["Shown as a record"]
  db --> walk --> score --> range --> verdict
  score -->|next match| walk
  verdict -->|yes| flag
  verdict -->|no| record
```

- **Ranges.** Games of one series are alike, so the range of a result comes from drawing whole series again and again, not single games. A gain counts only if the whole 95% range is above zero.
- **Beyond being good.** A strong team is ahead in most numbers. So for a team's numbers we ask if they say more about its later games than its share of wins does.
- **Settings** were chosen on games of 2025, and the calls are scored on games of 2026. One setting was chosen on 2026: the list has five names.
- **Which games.** A test reads every match in the database, because the pages count them all too. A test is only smaller for one of two reasons, and its study says so with `hackathon_only = True`: it needs minute by minute data, which only the hackathon's files have, or the call has learned weights or tuned settings, which the [terms](data-pipeline.md#grid-open-access) of GRID Open Access do not let us fit or test on its games without GRID's written approval.

`uv run lol-draft evaluate` runs every test, writes [evaluation.md](evaluation.md) and saves the result in the database, where the Accuracy page reads it.

The page shows what the stored tests say about this database. A database with fewer games can judge a call differently from ours, and then the page says so; the app keeps running. Without stored tests the page is empty and says how to make them. `uv run lol-draft evaluate --strict` ends with an error when a test differs from what the app serves; we run it on our full database before a release.

## How the tests are built

The code is in [evaluate/](../backend/src/lol_draft/evaluate/README.md). Every test is a class with one shape, `Study`: it has a `name`, and `run(store)` gives its result.

```python
class Study[Result](ABC):
    name: ClassVar[str]
    hackathon_only: ClassVar[bool] = False

    @abstractmethod
    def run(self, store: Store) -> Result: ...
```

`evaluation.py` has the list of all studies and runs them side by side, each in a process of its own. A new test is a new class and one more line in that list.

## Our main calls

**Bans and picks.** Each champion still open gets a score that is a plain sum of shares, and the five highest are the list. A share is the part of the games in which someone took the champion, newer games weighing more. No weight is learned.

- **First ban phase:** what the team bans, what it bans from this side, what the league bans, what others ban against this opponent, and what the opponent's players play. A champion banned earlier in the series, or at this turn in the last game, gets half a point more.
- **Second ban phase:** four of these shares multiplied: the team's, the league's, those banned against this opponent and those of the opponent's players.
- **Pick:** the player's share of the champion plus the league's share in the role.

The sums were chosen by comparing a few plain sums on the hackathon games. Nothing was chosen on Open Access games, so those are a clean check.

**The reply to a pick.** Five names over all open roles: the scores above, moved by how all teams answered the opponent's last pick. A team's own answers to one champion are too few to go by: a list made of them was worse than naming favourites. How much the answers of all teams count was chosen on 2025 games of the hackathon.

**What we miss.** A champion that is new to the player, or a ban nobody has made lately. The page of a match names the reason for every miss.

**The chance to win.** An Elo rating: it moves after every game, more after a surprise. A team's strength joins its own rating with the mean rating of its five players, so a new player brings what they won elsewhere. It is shown only when both teams have 10 rated games. The favourite won 262 of 393 games of 2026; the side that wins more won 216 of 393.

**Banning a player's champion.** With one of a player's usual champions banned, teams won 30,815 of 58,667 times (52.5%); with it open, 184,450 of 348,361 (52.9%). The drop is real, but small, and the page says so.

## What did not hold up

- The first jungle moves (first scuttle crab, first lane visited, invades) do not repeat for a team.
- A team's numbers on the map do not say what it will draft. The lists use bans and picks only.
- The champions a team banned early most often came back no more often than the ones every team bans early.
- Earlier meetings of two teams say nothing beyond their records. The record is shown, without a claim.
- A team that banned an opponent's proven champions more than others did is not more often right about its next game than the plain guess of what most teams did. The count is shown.
- The bans a team aimed at one opponent before say less about its next bans against them than its usual bans do.

## What the app does with it

- `GET /api/teams/{team}/flags` gives only the calls that held up.
- `GET /api/accuracy` lists every test: ours, the plain guess, the number of tries, and whether it held up, is a record only, or had too few games to say.
- **Beat the forecast** lets a coach test us: take a past series, call each step, then see your call, ours and what the team did. Our calls there come from earlier games only.
