# The data has no player roles, so the inferred ones are only checked against things the data does
# have: the player's own other games of the series, and what the league usually plays on a
# champion. Neither is ground truth: a role swap inside a series or an off-meta pick counts as a
# miss.

from collections import Counter, defaultdict
from dataclasses import dataclass
from itertools import pairwise
from typing import TYPE_CHECKING, Any

from lol_draft.dao.build_reads import seen
from lol_draft.schemas.enums import Unit

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Engine

MIN_OTHER_GAMES = 10  # a champion needs this many other games to have a usual role

type Row = dict[str, Any]
type Pick = Callable[[Row], str | None]


@dataclass(frozen=True)
class Check:
    name: str
    agree: int
    total: int
    unit: str

    def render(self) -> str:
        return f"{self.agree}/{self.total} {self.unit}"


@dataclass(frozen=True)
class RoleAccuracy:
    coverage: Check
    rule_vs_vote: Check
    series: dict[str, Check]
    champion: dict[str, Check]


class _Count:
    def __init__(self) -> None:
        self.agree = 0
        self.total = 0

    def add(self, *, agree: bool) -> None:
        self.agree += agree
        self.total += 1

    def check(self, name: str, unit: str) -> Check:
        return Check(name, self.agree, self.total, unit)


def from_build(build: Engine) -> RoleAccuracy:
    with build.connect() as conn:
        t = seen(conn)
    return role_accuracy(t.games, t.players)


def role_accuracy(games: list[Row], players: list[Row]) -> RoleAccuracy:
    where = {g["game"]: (g["series"], g["game_number"]) for g in games}
    mine = [p for p in players if p["game"] in where]
    covered = sum(p["game_role"] is not None for p in mine)
    both = [p for p in mine if p["game_role"] is not None and p["role"] is not None]
    rule_vs_vote = _Count()
    for p in both:
        rule_vs_vote.add(agree=p["game_role"] == p["role"])
    columns: dict[str, Pick] = {
        "rule": lambda p: p["game_role"],
        "vote": lambda p: p["role"],
    }
    return RoleAccuracy(
        coverage=Check("coverage", covered, len(mine), str(Unit.player_games)),
        rule_vs_vote=rule_vs_vote.check("rule_vs_vote", str(Unit.player_games)),
        series={k: _series(mine, where, pick) for k, pick in columns.items()},
        champion={k: _champion(mine, pick) for k, pick in columns.items()},
    )


# a player's role against the same player's previous game of the series
def _series(mine: list[Row], where: dict[str, tuple[str, int]], pick: Pick) -> Check:
    by_player: dict[tuple[str, str], list[tuple[int, str | None]]] = defaultdict(list)
    for p in mine:
        series, number = where[p["game"]]
        by_player[series, p["player"]].append((number, pick(p)))
    count = _Count()
    for games in by_player.values():
        games.sort()
        for (_, before), (_, after) in pairwise(games):
            if before is not None and after is not None:
                count.add(agree=before == after)
    return count.check("series", "pairs of games")


# a player's role against the champion's most common role in every other game, a tie counts
def _champion(mine: list[Row], pick: Pick) -> Check:
    played = [(p["champion"], pick(p)) for p in mine if p["champion"]]
    seen_roles = [(champion, role) for champion, role in played if role is not None]
    roles: dict[str, Counter[str]] = defaultdict(Counter)
    for champion, role in seen_roles:
        roles[champion][role] += 1
    count = _Count()
    for champion, role in seen_roles:
        others = roles[champion].copy()
        others[role] -= 1
        if sum(others.values()) >= MIN_OTHER_GAMES:
            count.add(agree=others[role] == max(others.values()))
    return count.check("champion", str(Unit.player_games))


def to_markdown(r: RoleAccuracy) -> str:
    return "\n".join(
        [
            "## Role accuracy: how well the inferred roles hold",
            "",
            (
                "GRID has no player roles. Each game's role comes from a rule over the first ten "
                "minutes (the rule), and the app uses the role a player's event games vote for "
                "(the vote). Neither is checked against a true label, because there is none. The "
                "two checks below are agreement with things the data does have, so a miss may be "
                "a real role swap or an off-meta pick, not only a wrong guess. The champion check "
                "is partly circular for the rule, since the usual role is itself made of "
                "rule roles, and the vote keeps a player's role by design, so its series "
                "agreement is high by construction."
            ),
            "",
            (
                f"Player-games with a rule role: {r.coverage.render()}. The rest are teams without "
                "five distinct players."
            ),
            "",
            "| Check | Rule | Vote |",
            "| -- | -- | -- |",
            (
                "| Same player, same role as in the previous game of the series "
                f"| {r.series['rule'].render()} | {r.series['vote'].render()} |"
            ),
            (
                f"| The champion's most common role in all other games (at least {MIN_OTHER_GAMES} "
                f"other games) | {r.champion['rule'].render()} | {r.champion['vote'].render()} |"
            ),
            "",
            f"The vote equals the rule of the same game in {r.rule_vs_vote.render()}.",
            "",
        ]
    )
