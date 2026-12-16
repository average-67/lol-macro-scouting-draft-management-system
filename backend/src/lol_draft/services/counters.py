from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.counters import (
    FLAG_MIN_GAMES,
    FLAG_SHARE,
    PROTECT_MIN_PICKS,
    PROTECT_RECENT,
    PROTECT_TOP,
)
from lol_draft.core.evidence import THIN, Evidence, Rate
from lol_draft.core.order import ranked
from lol_draft.core.rules import SERVED
from lol_draft.schemas.common import Suggestion
from lol_draft.schemas.enums import CheckKey, FlagRule, SuggestionAction, Unit, WhyCode
from lol_draft.schemas.flags import Flag, FlagsOut
from lol_draft.schemas.protect import ProtectOut
from lol_draft.services.rows import TeamGame, league_rows, team_games

if TYPE_CHECKING:
    from sqlalchemy import Connection


# a ban count carries the series its games fall in: a ban repeats inside a series, a pick cannot
def ban_rate(games: list[TeamGame], n: int) -> Rate:
    return Rate(x=len(games), n=n, unit=Unit.games, series_count=len({r.series for r in games}))


def pick_rate(games: list[TeamGame], n: int) -> Rate:
    return Rate(x=len(games), n=n, unit=Unit.games)


KINDS = {"ban": (FlagRule.ban_line, ban_rate), "pick": (FlagRule.pick_line, pick_rate)}


# champions the team takes in FLAG_SHARE of its games or more, over FLAG_MIN_GAMES games at least
def flags(rows: list[TeamGame], team: str) -> list[Flag]:
    mine = [r for r in rows if r.team == team]
    if len(mine) < FLAG_MIN_GAMES:
        return []
    others = league_rows(rows, team)
    out = []
    for kind, (rule, rate) in KINDS.items():
        taken: dict[str, list[TeamGame]] = defaultdict(list)
        for r in mine:
            for c in r.named(kind):
                taken[c].append(r)
        league = Counter(c for r in others for c in r.named(kind))
        out += [
            Flag(
                evidence=SERVED[CheckKey.ban_flags] if kind == "ban" else Evidence.history,
                test=CheckKey.ban_flags if kind == "ban" else None,
                subject=c,
                why=rule,
                rate=rate(games, len(mine)),
                league=Rate(x=league[c], n=len(others), unit=Unit.teamgames),
                threshold=FLAG_SHARE,
            )
            for c, games in taken.items()
            if len(games) / len(mine) >= FLAG_SHARE
        ]
    return sorted(out, key=lambda f: (-f.rate.x, f.why != FlagRule.ban_line, f.subject))


# the team's most played picks of its latest games, with how often opponents ban them
def protect(rows: list[TeamGame], team: str) -> list[Suggestion]:
    mine = [r for r in rows if r.team == team]
    if len(mine) < THIN:
        return []
    by_game = {(r.game, r.team): r for r in rows}
    against = {r.game: by_game.get((r.game, r.opponent)) for r in mine}
    apart = [r for r in rows if team not in (r.team, r.opponent)]
    counts = Counter(c for r in mine[-PROTECT_RECENT:] for c in r.picks.values())
    top = [c for c, k in ranked(counts)[:PROTECT_TOP] if k >= PROTECT_MIN_PICKS]
    return [
        Suggestion(
            evidence=SERVED[CheckKey.protect],
            test=CheckKey.protect,
            subject=c,
            action=SuggestionAction.ban,
            why=WhyCode.most_played,
            rate=ban_rate(
                [r for r in mine if (o := against[r.game]) is not None and c in o.named("ban")],
                len(mine),
            ),
            league=Rate(
                x=sum(c in r.named("ban") for r in apart), n=len(apart), unit=Unit.teamgames
            ),
        )
        for c in top
    ]


def build_flags(conn: Connection, team: str, window: str) -> FlagsOut:
    return FlagsOut(flags=flags(team_games(conn, window), team))


def build_protect(conn: Connection, team: str, window: str) -> ProtectOut:
    return ProtectOut(suggestions=protect(team_games(conn, window), team))
