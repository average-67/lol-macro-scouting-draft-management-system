from collections import Counter
from typing import TYPE_CHECKING, NamedTuple

from lol_draft.core.numbers.order import ranked
from lol_draft.core.windows import ALL, patch_ends, patch_version, scope_parts
from lol_draft.dao.reads.games import games_of
from lol_draft.dao.store import kept
from lol_draft.schemas.catalog import ValueGames, WindowGames
from lol_draft.services.matches.rows import player_rows_by
from lol_draft.services.windows.markers import markers

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.dao.reads.games import Row
    from lol_draft.dao.store import Store
    from lol_draft.schemas.catalog import Marker


class TeamWindows(NamedTuple):
    seasons: list[WindowGames]
    events: list[WindowGames]
    patches: list[WindowGames]
    names: dict[str, str]
    leagues: list[ValueGames]
    players: list[ValueGames]
    markers: list[Marker]

    def has(self, key: str) -> bool:
        known = {w.value for w in (*self.seasons, *self.events)}
        ends = set(patch_ends(key) or ())
        return scope_parts(key) <= known and ends <= {w.value for w in self.patches}


def _counted(played: Iterable[Row], column: str) -> list[WindowGames]:
    every, detail = Counter[str](), Counter[str]()
    for g in played:
        if name := g[column]:
            every[str(name)] += 1
            detail[str(name)] += g["detail"]
    return [WindowGames(value=v, games=n, detail=detail[v]) for v, n in every.items()]


def patches_of(played: Iterable[Row]) -> list[WindowGames]:
    return sorted(_counted(played, "patch"), key=lambda w: patch_version(w.value), reverse=True)


def _most_first(found: Counter[str]) -> list[ValueGames]:
    return [ValueGames(value=value, games=n) for value, n in ranked(found)]


@kept
def team_windows(store: Store, team: str) -> TeamWindows:
    played = games_of(store)[team][::-1]
    seats = player_rows_by(store, ALL, "team")[team]
    return TeamWindows(
        seasons=_counted(played, "season"),
        events=_counted(played, "event_key"),
        patches=patches_of(played),
        names={g["event_key"]: g["event"] for g in played},
        leagues=_most_first(Counter(g["league"] for g in played)),
        players=_most_first(Counter(name for _, name in {(s["game"], s["name"]) for s in seats})),
        markers=markers(played[::-1], seats),
    )
