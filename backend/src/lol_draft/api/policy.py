from dataclasses import dataclass
from typing import TYPE_CHECKING

from lol_draft.core.errors import InvalidInput, NotFound
from lol_draft.core.windows import ALL, one_spelling
from lol_draft.schemas.enums import ErrorCode, OpponentReason

if TYPE_CHECKING:
    from lol_draft.schemas.window import Window
    from lol_draft.services.live.catalog import Catalog


@dataclass(frozen=True)
class Filters:
    team: str
    window: str
    opponent: str | None
    games: int
    named: Window


@dataclass(frozen=True)
class Matchup:
    team: str
    window: str
    opponent: str
    games: int
    named: Window


class RequestPolicy:
    def __init__(self, catalog: Catalog) -> None:
        self.catalog = catalog

    def team(self, team: str) -> str:
        if team not in self.catalog.slugs:
            raise NotFound(ErrorCode.team_not_found, team=team)
        return team

    def filters(self, team: str, window: str | None, opponent: str | None = None) -> Filters:
        self.team(team)
        if opponent is not None:
            self._other(team, opponent)
        chosen = one_spelling(window or ALL)
        if not self.catalog.has_window(team, chosen):
            raise NotFound(ErrorCode.window_not_found, window=chosen)
        games = self.catalog.games(team, chosen)
        if games == 0:
            raise NotFound(ErrorCode.no_games_in_window, team=team, window=chosen)
        if opponent is not None and not self.catalog.games(opponent, chosen):
            raise InvalidInput(
                ErrorCode.invalid_opponent,
                team=opponent,
                window=chosen,
                reason=OpponentReason.no_games_in_window,
            )
        return Filters(team, chosen, opponent, games, self.catalog.window(team, chosen))

    def pair(self, team: str, opponent: str) -> str:
        self._other(team, opponent)
        return opponent

    def _other(self, team: str, opponent: str) -> None:
        if opponent == team:
            raise InvalidInput(ErrorCode.same_team, team=opponent)
        self.team(opponent)

    def matchup(self, team: str, opponent: str, window: str | None = None) -> Matchup:
        f = self.filters(team, window, opponent)
        return Matchup(f.team, f.window, opponent, f.games, f.named)
