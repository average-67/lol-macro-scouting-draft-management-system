from collections import Counter
from typing import TYPE_CHECKING, Any

from lol_draft.core.colour import ink_on
from lol_draft.core.draft.counters import GOAL_GAMES, GOALS
from lol_draft.core.game import INTERNATIONAL
from lol_draft.core.numbers.evidence import Share
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.games import games_of, team_facts, tracked_teams
from lol_draft.dao.reads.seats import detail_team_rows
from lol_draft.schemas.catalog import TeamEntry

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from lol_draft.services.live.logos import Logos

type Row = dict[str, Any]

CUPS = frozenset(
    {*INTERNATIONAL, "LTA Cross-Conference", "EMEA Masters", "KeSPA Cup", "DCGI", "LCP P&R"}
)


def home_league(newest_first: list[str]) -> str:
    home = (league for league in newest_first if league not in CUPS)
    return next(home, newest_first[0] if newest_first else "")


def _series_won(games: list[Row], team: str) -> Share:
    lead: Counter[int] = Counter()
    for g in games:
        lead[g["series"]] += 1 if g["winner"] == team else -1
    return Share(count=sum(ahead > 0 for ahead in lead.values()), total=len(lead))


def _with_detail(store: Store) -> frozenset[str]:
    return frozenset(r["team"] for r in detail_team_rows(store, ALL))


def team_entries(store: Store, logos: Logos) -> list[TeamEntry]:
    detail = _with_detail(store)
    out = []
    for team, about in team_facts(store).items():
        games = games_of(store)[team]
        season = games[-1]["season"]
        colour = about["colour"]
        out.append(
            TeamEntry(
                slug=team,
                name=about["name"],
                tag=about["tag"],
                country=about["country"],
                region=about["region"],
                colour=colour,
                ink=ink_on(colour) if colour else None,
                competition=home_league([g["league"] for g in reversed(games)]),
                games=sum(g["season"] == season for g in games),
                season=season,
                all_games=len(games),
                series=_series_won(games, team),
                detail=team in detail,
                **logos.of(team),
            )
        )
    return sorted(out, key=lambda e: (e.name.lower(), e.slug))


def goal_rows(store: Store) -> list[Row]:
    latest: dict[str, list[Row]] = {team: [] for team in tracked_teams(store)}
    for r in detail_team_rows(store, ALL):
        if r["team"] in latest:
            latest[r["team"]].append(r)
    return [
        {"team": team, "goal": goal, "x": sum(bool(r[column]) for r in recent), "n": len(recent)}
        for team, rows in latest.items()
        if (recent := rows[-GOAL_GAMES:])
        for goal, column in GOALS.items()
    ]
