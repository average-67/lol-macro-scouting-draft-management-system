from collections import Counter
from typing import TYPE_CHECKING, NamedTuple

from grid_loader.read.draft import draft_of
from grid_loader.read.feed import events as feeds
from grid_loader.read.items import RUNE_BEHIND, Catalog
from grid_loader.read.roles import roles_of
from grid_loader.read.sources import final_state
from grid_loader.rows.timeline import Timeline

if TYPE_CHECKING:
    from pathlib import Path

    from grid_loader.read.feed.events import GameFeed
    from grid_loader.read.models import Game, Json, Numbers, Player, Team
    from grid_loader.rows.numbers import Ids
    from grid_loader.rows.tables import Rows

COUNTED = {
    "dragons": "dragon",
    "barons": "baron",
    "grubs": "grubs",
    "heralds": "herald",
    "atakhans": "atakhan",
}


class Job(NamedTuple):
    feed: Path
    games: list[Game]
    ids: Ids


class ReadGame(NamedTuple):
    game: Game
    rows: Rows
    items: frozenset[str]


def read(job: Job) -> list[ReadGame]:
    found, last_state = feeds.read(job.feed)
    finals = {game["id"]: game for game in last_state.get("games") or []}
    items = Catalog.load()
    out = []
    for game in job.games:
        feed = found[game.grid_id]
        game.best_of = final_state.best_of(last_state.get("format"))
        game.seconds = feed.state["clock"]["currentSeconds"]
        game.draft = draft_of(feed)
        timeline = Timeline(game, feed, job.ids)
        _Numbers(game, feed, timeline, finals.get(game.grid_id) or {}).fill()
        names = set(feed.item_names.values()).union(*feed.held.values())
        out.append(ReadGame(game, timeline.rows(items), frozenset(names & items.keys())))
    return out


class _Numbers:
    def __init__(self, game: Game, feed: GameFeed, timeline: Timeline, final: Json) -> None:
        self.game, self.feed, self.timeline = game, feed, timeline
        self.final_teams = {t["id"]: t for t in final.get("teams") or []}
        self.final_players = {
            p["id"]: p for t in self.final_teams.values() for p in t.get("players") or []
        }
        self.sent = {p["id"]: p for t in feed.teams for p in t.get("players") or []}
        self.kills: Counter[str] = Counter()
        self.deaths: Counter[str] = Counter()
        self.helped: Counter[str] = Counter()

    def fill(self) -> None:
        for (_, victim), same in self.timeline.kills.items():
            self.kills[same[0].killer] += 1
            self.deaths[victim] += 1
            for helper in same[0].helpers:
                self.helped[helper] += 1
                self.game.assists[same[0].killer, helper] += 1
        roles: dict[str, str] = {}
        for team in self.feed.teams:
            played = [
                p["id"] for p in team.get("players") or [] if (p.get("character") or {}).get("name")
            ]
            roles |= roles_of(played, self.feed)
        for player in self.game.players:
            player.role = roles.get(player.grid_id)
            self._player(player)
        for team in self.game.teams:
            self._team(team)

    def _player(self, player: Player) -> None:
        pid, sent = player.grid_id, self.sent.get(player.grid_id, {})
        final = self.final_players.get(pid)
        twice = sum(len(same) - 1 for (_, v), same in self.timeline.kills.items() if v == pid)
        numbers: Numbers = final_state.player_numbers(final) if final else {}
        deaths = numbers.get("deaths")
        player.numbers = numbers | {
            "kills": self.kills[pid],
            "deaths": self.deaths[pid] if deaths is None else deaths - twice,
            "assists": self.helped[pid],
            "vision_score": sent.get("visionScore"),
            "wards_destroyed": final_state.counted(sent, "unitKills").get("ward") or 0,
            "item_runes": self._runes(pid),
        }
        player.stats = final_state.stats(final) if final else None

    def _runes(self, player: str) -> list[str]:
        moves = (*self.feed.bought, *self.feed.sold, *self.feed.lost)
        moved = {self.feed.item_names.get(m.item) for m in moves if m.player == player}
        held = self.feed.held.get(player, set()) | moved
        return sorted(rune for item, rune in RUNE_BEHIND.items() if item in held)

    def _team(self, team: Team) -> None:
        final = self.final_teams.get(team.grid_id)
        done = Counter(o.kind for o in self.timeline.objectives if o.team == team.grid_id)
        nexus = sum(not t.turret.startswith(team.side) for t in self.feed.nexus)
        if final:
            numbers = final_state.team_numbers(final)
            numbers["baron_buff_gold"] = final_state.baron_buff_gold(final)
            team.stats = final_state.stats(final)
        else:
            numbers = {column: done[kind] for column, kind in COUNTED.items()}
            numbers["kills"] = sum(
                self.kills[p.grid_id] for p in self.game.players if p.team == team.grid_id
            )
        counted = {"inhibitors": done["inhibitor"], "towers": done["tower"] + nexus}
        team.numbers = numbers | counted
