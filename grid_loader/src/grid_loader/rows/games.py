from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any

from grid_loader.rows.lists import patch_id
from grid_loader.rows.tables import (
    AssistPairRow,
    DraftStepRow,
    GameRow,
    PlayerGameRow,
    PlayerStatsRow,
    TeamGameRow,
    TeamStatsRow,
)

if TYPE_CHECKING:
    from grid_loader.read.models import Game, Player
    from grid_loader.rows.numbers import Ids
    from grid_loader.rows.tables import Rows

WRONG_JUNGLER = ("Malrang", {"Rell", "Karma"}, 2025)


def numbers_in_match(games: list[Game]) -> dict[str, int]:
    by_match: dict[str, list[Game]] = defaultdict(list)
    for game in sorted(games, key=lambda g: g.number):
        by_match[game.match].append(game)
    return {g.grid_id: i for same in by_match.values() for i, g in enumerate(same, 1)}


def game_rows(game: Game, number: int, match_id: int, ids: Ids, champions: dict[str, int]) -> Rows:
    game_id = ids.games[game.grid_id]
    players = {p.grid_id: ids.players[p.grid_id] for p in game.players}
    teams = [(ids.teams[t.grid_id], t) for t in game.teams]
    pairs: Counter[tuple[int, int]] = Counter()
    for (killer, helper), kills in game.assists.items():
        if killer in players and helper in players:
            pairs[players[killer], players[helper]] += kills
    return {
        GameRow: [
            GameRow(
                id=game_id,
                match_id=match_id,
                game_number=number,
                patch_id=patch_id(game.patch) if game.patch else None,
                started_at=game.started_at,
                duration_seconds=game.seconds,
                source="hackathon" if game.is_hackathon else "open access",
            )
        ],
        TeamGameRow: [
            TeamGameRow(
                game_id=game_id,
                team_id=team_id,
                opponent_id=opponent_id,
                side=team.side,
                is_winner=team.is_winner,
                **_filled(TeamGameRow, 5, team.numbers),
            )
            for (team_id, team), (opponent_id, _) in zip(teams, reversed(teams), strict=True)
        ],
        PlayerGameRow: [
            PlayerGameRow(
                game_id=game_id,
                player_id=players[player.grid_id],
                team_id=ids.teams[player.team],
                role=_role(player, game),
                champion_id=champions[player.champion],
                **_filled(PlayerGameRow, 5, player.numbers),
            )
            for player in game.players
        ],
        DraftStepRow: [
            DraftStepRow(
                game_id,
                number,
                step.action,
                ids.teams[step.team or ""],
                champions.get(step.champion or ""),
            )
            for number, step in game.draft.items()
        ],
        AssistPairRow: [AssistPairRow(game_id, *pair, kills) for pair, kills in pairs.items()],
        TeamStatsRow: [TeamStatsRow(game_id, i, team.stats) for i, team in teams if team.stats],
        PlayerStatsRow: [
            PlayerStatsRow(game_id, players[player.grid_id], player.stats)
            for player in game.players
            if player.stats
        ],
    }


def _filled(row: type[Any], known: int, numbers: dict) -> dict:
    return {column: numbers.get(column) for column in row._fields[known:]}


def _role(player: Player, game: Game) -> str | None:
    name, champions, year = WRONG_JUNGLER
    is_wrong = player.name == name and player.champion in champions
    return "support" if is_wrong and game.started_at.year == year else player.role
