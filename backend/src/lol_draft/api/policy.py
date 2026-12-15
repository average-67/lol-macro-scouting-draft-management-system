from dataclasses import dataclass
from typing import TYPE_CHECKING

from lol_draft.core.errors import InvalidInput, NotFound
from lol_draft.core.windows import ALL, is_last
from lol_draft.schemas.enums import ErrorCode, OpponentReason

if TYPE_CHECKING:
    from lol_draft.dao.catalog import Catalog


@dataclass(frozen=True)
class Filters:
    team: str
    window: str
    opponent: str | None = None
    games: int = 0  # the team's games in the window


@dataclass(frozen=True)
class Matchup:
    team: str
    window: str
    opponent: str
    games: int = 0


class RequestPolicy:
    def __init__(self, catalog: Catalog) -> None:
        self.catalog = catalog

    def team(self, team: str) -> str:
        if team not in self.catalog.slugs:
            raise NotFound(ErrorCode.team_not_found, team=team)
        return team

    # with no window: the latest season, or with `meta` (every team route) the meta window when
    # the opponent has it too. An opponent the route cannot pair is a 422 that names the window and
    # why: the team itself, a last-N window, or no games of the opponent in the window.
    def filters(
        self, team: str, window: str | None, opponent: str | None, *, meta: bool = False
    ) -> Filters:
        self.team(team)
        if opponent is not None and opponent != team:
            self.team(opponent)
        keys = [w.key for w in self.catalog.windows(team)]
        chosen = (
            self.catalog.resolve(team, window)
            if window
            else self._default(team, keys, opponent, meta=meta)
        )
        if chosen not in keys:
            raise NotFound(ErrorCode.window_not_found, window=chosen)
        games = self.catalog.games(team, chosen)
        if games == 0:
            raise NotFound(ErrorCode.no_games_in_window, team=team, window=chosen)
        if opponent is not None and (reason := self._unpaired(team, opponent, chosen)):
            raise InvalidInput(
                ErrorCode.invalid_opponent, team=opponent, window=chosen, reason=reason
            )
        return Filters(team, chosen, opponent, games)

    # an opponent the history cut may name: a known team other than `team`
    def pair(self, team: str, opponent: str) -> str:
        self.team(opponent)
        if opponent == team:
            raise InvalidInput(
                ErrorCode.invalid_opponent,
                team=opponent,
                window=self.catalog.resolve(team, ALL),
                reason=OpponentReason.same_team,
            )
        return opponent

    def _unpaired(self, team: str, opponent: str, window: str) -> str | None:
        if opponent == team:
            return OpponentReason.same_team
        if is_last(window):
            return OpponentReason.last_window
        if not self.catalog.shares_window(team, opponent, window):
            return OpponentReason.no_games_in_window
        return None

    def _default(self, team: str, keys: list[str], opponent: str | None, *, meta: bool) -> str:
        found = self.catalog.meta(team) if meta else None
        if found in keys and (
            opponent is None or self.catalog.shares_window(team, opponent, found)
        ):
            return str(found)
        return max((k for k in keys if k.isdigit()), key=int, default="all")

    def matchup(
        self, team: str, opponent: str, window: str | None = None, *, meta: bool = False
    ) -> Matchup:
        f = self.filters(team, window, opponent, meta=meta)
        return Matchup(f.team, f.window, opponent, f.games)
