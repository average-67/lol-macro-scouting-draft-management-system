from collections import deque
from dataclasses import replace
from typing import TYPE_CHECKING

import pytest

from lol_draft.core.draft import ROLES
from lol_draft.dao import app_schema
from lol_draft.dao.build_reads.drafts import Seen
from lol_draft.dao.build_store import write
from lol_draft.dao.counters import CounterDao
from lol_draft.dao.engine import connect
from lol_draft.schemas.enums import WhyCode
from lol_draft.services.draft.counter_rows import _pool, counter_rows, tally_rows
from lol_draft.services.draft.counts import Counts
from lol_draft.services.draft.scoring import Drafter
from lol_draft.services.draft.situation import Seat, Situation
from support.drafts import OURS, START, THEIRS, THEM, US, counts, draft, lineup, situation

if TYPE_CHECKING:
    from pathlib import Path

HANDLES = {f"{t}-{r}": f"{t} {r}" for t in (US, THEM) for r in ROLES}


def stored(c: Counts, tmp_path: Path) -> CounterDao:
    out = tmp_path / "app.duckdb"
    teams = {US: US, THEM: THEM}
    rows = counter_rows(c, teams, HANDLES)
    rows["draft_tally"] = tally_rows(c.tallies(), teams, HANDLES)
    write(rows, out, app_schema.metadata)
    return CounterDao(connect(out, read_only=True))


def _by_handle(s: Situation) -> Situation:
    seats = {
        t: {r: Seat(x.name, x.name) for r, x in roles.items()} for t, roles in s.lineups.items()
    }
    return replace(s, lineups=seats)


def test_the_stored_counters_give_the_same_lists_by_handle(tmp_path: Path) -> None:
    c = counts()
    local, served = Drafter(c), Drafter(stored(c, tmp_path))
    for s in (situation("pick"), situation("ban"), situation("ban", phase=2)):
        mine, theirs = local.options(s), served.options(_by_handle(s))
        assert [(o.role, o.champion) for o in mine] == [(o.role, o.champion) for o in theirs]


def test_the_stored_counters_drop_groups_under_two_games() -> None:
    c = Counts()
    c.add(draft("g0", OURS, THEIRS, ["Zed"]), lineup())
    rows = counter_rows(c, {US: US, THEM: THEM}, {f"{US}-top": "us top"})
    assert rows["player_pool"] == []  # one game of the player
    assert rows["team_draft"] == []  # one game of the team
    assert rows["role_slots"] == []
    assert rows["role_answers"] == []  # every answer was made once
    assert rows["team_versus"] == []  # one meeting of the pair


def test_player_pool_merges_one_game_recency_buckets() -> None:
    c = Counts()
    history = ["Vi"] * 41
    for age in (10, 20, 40):
        history[-1 - age] = "Aatrox"
    history[-1] = "Jinx"
    c.player["player"] = deque(history)

    pool = _pool(c, {"player": "handle"})
    champions = {row["champion"]: row for row in pool}

    assert [champions["Aatrox"][f"b{i}"] for i in range(4)] == [0, 3, 0, 0]
    assert "Jinx" not in champions


def test_role_slots_drop_single_game_sequences() -> None:
    c = Counts()
    c.add(draft("g0", OURS, THEIRS, ["Zed"]), lineup())
    second = [
        action
        for action in draft("g1", OURS, THEIRS, ["Zed"])
        if not (action["team"] == US and action["seq"] == 7)
    ]
    c.add(second, lineup())
    rows = counter_rows(c, {US: US, THEM: THEM}, HANDLES)

    assert not any(row["team"] == US and row["seq"] == 7 for row in rows["role_slots"])


def test_counts_assign_same_role_picks_to_their_players() -> None:
    game = "game"
    seen = Seen(
        games=[{"game": game}],
        draft=[
            {
                "game": game,
                "team": US,
                "kind": "pick",
                "role": "top",
                "champion": "Aatrox",
                "phase": 1,
                "seq": 7,
                "started_at": START,
            },
            {
                "game": game,
                "team": US,
                "kind": "pick",
                "role": "top",
                "champion": "Jax",
                "phase": 1,
                "seq": 8,
                "started_at": START,
            },
        ],
        players=[
            {"game": game, "team": US, "player": "p1", "role": "top", "champion": "Aatrox"},
            {"game": game, "team": US, "player": "p2", "role": "top", "champion": "Jax"},
        ],
    )

    counts_ = Counts.of(seen)

    assert {player: list(history) for player, history in counts_.player.items()} == {
        "p1": ["Aatrox"],
        "p2": ["Jax"],
    }


def test_a_game_only_counts_what_came_before_it() -> None:
    c = counts(3)
    assert c.games() == 3
    assert c.shown_games("us-top", "Aatrox").count == 3
    assert c.answers("top", "Aatrox") == {"Gnar": 3}  # Gnar was picked into Aatrox
    assert c.pairs("Jinx")[("Nami", "support")] == 3
    assert c.slots_at(US, 7) == {"top": 3}


def test_ban_counts_keep_bans_against_meetings_of_the_season_and_a_decayed_share() -> None:
    c = Counts()
    for i, season in enumerate((2025, 2026, 2026)):
        c.add(draft(f"g{i}", OURS, THEIRS, ["Zed", "Yone", "Kayn"]), lineup(), season)
    against, n = c.bans_against(THEM, 1)
    assert (against.total(), n) == (9, 3)  # three phase-1 bans of the other team in each game
    met, n = c.versus_bans(US, THEM, 1)
    assert (met.total(), n) == (6, 2)  # the 2026 meetings only
    recent = c.tallies().of("bans", US, 1)
    share = sum(x.fast for x in recent.read().values()) / recent.fast_n
    assert share == pytest.approx(3.0)  # three bans in every game: all the weight
    assert not c.tallies().of("bans", "nobody", 1).read()

    rows = counter_rows(c, {US: US, THEM: THEM}, HANDLES)
    assert {(r["team"], r["opponent"], r["games"]) for r in rows["team_versus"]} == {
        (US, THEM, 2),
        (THEM, US, 2),
    }
    assert counter_rows(c, {US: US, THEM: THEM}, HANDLES, 2025)["team_versus"] == []


def test_the_stored_ban_terms_give_the_same_lists(tmp_path: Path) -> None:
    c = Counts()
    for i in range(4):
        bans = ["Zed", "Yone", "Kayn"] if i < 2 else ["Kayn", "Lux", "Nasus"]
        c.add(draft(f"g{i}", OURS, THEIRS, bans), lineup(), 2026)
    local, served = Drafter(c), Drafter(stored(c, tmp_path))
    s = situation("ban")
    mine, theirs = local.options(s), served.options(_by_handle(s))
    assert [(o.champion, o.why) for o in mine] == [(o.champion, o.why) for o in theirs]
    assert any(w.code == WhyCode.team_banned_versus for o in mine for w in o.why)
