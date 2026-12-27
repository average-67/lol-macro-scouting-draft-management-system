# The functional replay (doc 24): Fearless series sent to the board step by step, 13 games and 260
# steps, every step checked against the draft order, the locks and the lists' shape.

from collections import Counter
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.core.draft import ORDER, ROLES
from support.grid import FakeGrid, FakeTeam, exported_app, game

POOL = {role: [f"{role.title()}{i:02d}" for i in range(24)] for role in ROLES}
ROLE_OF = {c: role for role, cs in POOL.items() for c in cs}
EVERY = [c for cs in POOL.values() for c in cs]
TEAMS = ["Alpha", "Beta", "Gamma", "Delta", "Omega", "Sigma"]
START = datetime(2026, 1, 10, tzinfo=UTC)
SHOWN = 5


# a fixed pseudo-random sequence (a linear congruential generator): the same worlds every run
class Draws:
    def __init__(self, seed: int) -> None:
        self.x = seed

    def below(self, n: int) -> int:
        self.x = (self.x * 1_103_515_245 + 12_345) % 2**31
        return self.x % n

    def choice[T](self, items: list[T]) -> T:
        return items[self.below(len(items))]

    def sample[T](self, items: list[T], k: int) -> list[T]:
        left = list(items)
        return [left.pop(self.below(len(left))) for _ in range(k)]


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    rng = Draws(7)
    teams = [FakeTeam.of(name) for name in TEAMS]
    grid = FakeGrid(tmp_path_factory.mktemp("replay"))
    # each champion has two role observations, enough to clear the facts' privacy floor
    for k in range(24):
        champion = k % 12
        g = game(
            teams[4],
            teams[5],
            [POOL[r][champion] for r in ROLES],
            [POOL[r][champion + 12] for r in ROLES],
        )
        grid.add("LEC - Spring 2026", START - timedelta(days=24 - k), g)
    for i in range(60):
        blue, red = rng.sample(teams, 2)
        # each team leans on its own few champions per role
        sides = [
            [POOL[r][(3 * teams.index(t) + rng.below(9)) % 24] for r in ROLES] for t in (blue, red)
        ]
        used = set(sides[0]) | set(sides[1])
        bans: list[str | None] = [*rng.sample([c for c in EVERY if c not in used], 10)]
        g = game(blue, red, sides[0], sides[1], blue_bans=bans[:5], red_bans=bans[5:])
        grid.add("LEC - Spring 2026", START + timedelta(days=i), g)
    return TestClient(create_app(exported_app(grid)))


def slug(name: str) -> str:
    return name.lower()


# a legal Fearless series: picks never repeat across its games, bans never repeat in a game
def series(rng: Draws, first: str, second: str, best_of: int) -> list[dict[str, Any]]:
    games, locked = [], set()
    for number in range(best_of):
        a, b = (first, second) if number % 2 == 0 else (second, first)
        used: set[str] = set()
        roles = {a: iter(ROLES), b: iter(ROLES)}
        actions = []
        for step in ORDER:
            team = a if step.slot == "A" else b
            if step.kind == "ban":
                champion = rng.choice([c for c in EVERY if c not in locked | used])
            else:
                champion = rng.choice(
                    [c for c in POOL[next(roles[team])] if c not in locked | used]
                )
            used.add(champion)
            actions.append({"kind": step.kind, "team": team, "champion": champion})
        locked |= {x["champion"] for x in actions if x["kind"] == "pick"}
        winner = first if number % 2 == 0 else second
        games.append({"blue": a, "red": b, "first_pick": a, "actions": actions, "winner": winner})
    return games


def check_step(board: dict[str, Any], done: list[dict], current: dict, i: int) -> list[str]:
    problems = []
    step, actions = ORDER[i], current["actions"][:i]
    team = (
        current["first_pick"]
        if step.slot == "A"
        else next(t for t in (current["blue"], current["red"]) if t != current["first_pick"])
    )
    state, options = board["state"], board["options"]
    if (state["next"]["step"], state["next"]["kind"], state["next_team"]) != (
        step.seq,
        step.kind,
        team,
    ):
        problems.append(f"step {step.seq}: wrong turn")
    locked = sorted(x["champion"] for g in done for x in g["actions"] if x["kind"] == "pick")
    if state["locked"] != locked:
        problems.append(f"step {step.seq}: Fearless locks differ")
    gone = set(locked) | {x["champion"] for x in actions}
    shown = [o["champion"] for o in options["options"]]
    if set(shown) & gone:
        problems.append(f"step {step.seq}: a gone champion is shown")
    if (options["team"], options["kind"], options["step"]) != (team, step.kind, step.seq):
        problems.append(f"step {step.seq}: lists for the wrong step")
    filled = Counter(
        ROLE_OF[x["champion"]] for x in actions if x["kind"] == "pick" and x["team"] == team
    )
    enemy = {ROLE_OF[x["champion"]] for x in actions if x["kind"] == "pick" and x["team"] != team}
    if step.kind == "ban":
        if len(shown) != SHOWN:
            problems.append(f"step {step.seq}: {len(shown)} bans")
        if step.phase == 2 and {o["role"] for o in options["options"]} & enemy:
            problems.append(f"step {step.seq}: a ban aimed at a filled enemy role")
    else:
        lists = Counter(o["role"] for o in options["options"])
        expected = {r for r in ROLES if r not in filled}
        if set(lists) != expected:
            problems.append(f"step {step.seq}: lists not one per open role")
        if any(k != SHOWN for k in lists.values()):
            problems.append(f"step {step.seq}: a list without 5 names")
    return problems


def test_a_replay_of_13_games_breaks_no_rule(client: TestClient) -> None:
    rng = Draws(11)
    plan = [("alpha", "beta", 5), ("gamma", "delta", 5), ("beta", "alpha", 3)]
    problems, steps = [], 0
    for first, second, best_of in plan:
        games = series(rng, first, second, best_of)
        base = {"teams": [first, second], "best_of": best_of, "game1_holder": first}
        for number, current in enumerate(games):
            done = games[:number]
            for i in range(len(ORDER)):
                live = current | {"actions": current["actions"][:i], "winner": None}
                r = client.post("/api/draft/board", json=base | {"games": [*done, live]})
                assert r.status_code == 200, r.text
                problems += check_step(r.json(), done, current, i)
                steps += 1
            after = client.post("/api/draft/board", json=base | {"games": [*done, current]}).json()
            if after["options"] is not None:
                problems.append(f"{first}-{second} game {number + 1}: options after step 20")
    assert steps == 260
    assert problems == []


def test_the_ledger_answers_each_game_of_a_series(client: TestClient) -> None:
    games = series(Draws(3), "alpha", "beta", 3)
    base = {"teams": ["alpha", "beta"], "best_of": 3, "game1_holder": "alpha"}
    ledger: dict[str, Any] = {}
    for number in range(1, len(games) + 1):
        r = client.post("/api/draft/fearless", json=base | {"games": games[:number]})
        assert r.status_code == 200, r.text
        ledger = r.json()
        picked = {
            x["champion"] for g in games[:number] for x in g["actions"] if x["kind"] == "pick"
        }
        assert set(ledger["locked"]) == picked
        assert len(ledger["new_on_stage"]) == 2 * number
    assert ledger["coverage"]["alpha"]["total"] == 0  # the series is over


def test_every_champion_comes_with_the_roles_it_is_played_in(client: TestClient) -> None:
    roles = {c["name"]: c["roles"] for c in client.get("/api/champions").json()}
    assert roles["Top03"] == ["top"]


def test_lanes_by_role_and_unknown_champion(client: TestClient) -> None:
    r = client.get("/api/champions/Top03/lane-counters")
    assert r.status_code == 200, r.text
    assert r.json()["role"] == "top"
    assert (
        client.get("/api/champions/Top03/lane-counters", params={"role": "mid"}).json()["stronger"]
        == []
    )
    missing = client.get("/api/champions/Nobody/lane-counters")
    assert (missing.status_code, missing.json()) == (
        404,
        {"code": "champion_not_found", "params": {"champion": "Nobody"}},
    )
    missing_with_role = client.get("/api/champions/Nobody/lane-counters", params={"role": "mid"})
    assert (missing_with_role.status_code, missing_with_role.json()) == (
        404,
        {"code": "champion_not_found", "params": {"champion": "Nobody"}},
    )


def test_the_board_names_an_unknown_team(client: TestClient) -> None:
    body = {"teams": ["nobody", "beta"], "games": []}
    r = client.post("/api/draft/board", json=body)
    assert (r.status_code, r.json()) == (
        404,
        {"code": "team_not_found", "params": {"team": "nobody"}},
    )
