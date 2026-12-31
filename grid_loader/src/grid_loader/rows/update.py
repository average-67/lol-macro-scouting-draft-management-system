import json
import re
from bisect import bisect_right
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, field, replace
from typing import TYPE_CHECKING

from grid_loader.read import champions
from grid_loader.read.items import Catalog
from grid_loader.read.names import league_of, slug
from grid_loader.read.roles import Played, RoleHistory, role_until_then
from grid_loader.rows import hackathon_match, identity, lists, matches
from grid_loader.rows.games import game_rows, numbers_in_match
from grid_loader.rows.numbers import GAMES, HACKATHON_MATCH, PLAYERS, TEAMS, Ids
from grid_loader.rows.tables import (
    ChampionRow,
    ItemRow,
    LeagueRow,
    MatchRow,
    PatchRow,
    PlayerRow,
    TeamRow,
    TournamentRow,
)

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from grid_loader.read.models import Game, Listing, Player, State
    from grid_loader.read.sources.hackathon import Lists
    from grid_loader.rows.numbers import Numbers
    from grid_loader.rows.tables import Rows

MATCH, LEAGUE, TOURNAMENT = "match", "league", "tournament"
WORKERS = 4
KNOWN_OBJECTIVES = re.compile(
    r"increaseLevel|destroy(Tower|Fortifier|Nexus|TurretPlate(Top|Mid|Bot)[123]?)"
    r"|slay(Baron|Dragon|ElderDragon|RiftHerald|VoidGrub|RiftScuttler(Top|Bot)"
    r"|(Infernal|Mountain|Cloud|Ocean|Hextech|Chemtech)Drake"
    r"|(Voracious|Ruinous|Thornbound)Atakhan)"
)


@dataclass(slots=True)
class Found:
    games: list[Game]
    listings: dict[str, Listing]
    states: dict[str, State | None]
    checked_at: datetime
    hackathon: Lists | None = None
    said: list[str] = field(default_factory=list)


@dataclass(slots=True)
class Before:
    champions: list[ChampionRow] = field(default_factory=list)
    roles: RoleHistory = field(default_factory=RoleHistory)
    patches: list[tuple[datetime, str]] = field(default_factory=list)
    team_names: frozenset[str] = frozenset()
    ours: frozenset[str] = frozenset()
    near: frozenset[str] = frozenset()


class Update:
    def __init__(
        self, found: Found, before: Before, numbers: Numbers, add: Callable[[Rows], None]
    ) -> None:
        self.found, self.before, self.numbers, self.add = found, before, numbers, add
        self.said = found.said
        self.is_full = found.hackathon is not None

    def lists(self) -> Rows:
        games = self.found.games
        identity.real_names(games)
        teams = identity.seen_teams(games)
        self._number_teams_and_players(teams)
        every_match = self._matches()
        self._number_matches(every_match)
        items = self._read_feeds()
        self._seat()
        self._fill_patches()
        champion_rows = self._champions()
        self._add_games(every_match, {c.name: c.id for c in champion_rows})
        self._tell_new_objectives()
        ids, by_kind = self.numbers.ids(), self.numbers.by_kind
        return {
            TeamRow: lists.team_rows(teams, ids.teams),
            PlayerRow: lists.player_rows(games, ids.players),
            LeagueRow: lists.league_rows(
                by_kind[LEAGUE], {league_of(m.event) for m in every_match}
            ),
            TournamentRow: lists.tournament_rows(every_match, by_kind[TOURNAMENT], by_kind[LEAGUE]),
            PatchRow: lists.patch_rows(games),
            ChampionRow: champion_rows,
            ItemRow: lists.item_rows(items, Catalog.load()),
        }

    def _number_teams_and_players(self, teams: dict[str, identity.SeenTeam]) -> None:
        if self.is_full:
            self.numbers.assign(TEAMS, identity.squads(teams))
            self.numbers.assign(PLAYERS, identity.same_players(self.found.games))
            return
        known = {slug(name) for name in self.before.team_names}
        for team in sorted(teams.values(), key=lambda t: t.name):
            if team.grid_id not in self.numbers.by_kind[TEAMS] and slug(team.name) in known:
                self.said.append(
                    f"NEW TEAM WITH A KNOWN NAME: {team.name}. Saved as another team; "
                    "a full load decides if they are one"
                )
        players = {p.grid_id for g in self.found.games for p in g.players}
        for kind, seen in ((TEAMS, teams), (PLAYERS, players)):
            self.numbers.assign(kind, identity.left_alone(seen, self.numbers.by_kind[kind]))

    def _matches(self) -> list[matches.Match]:
        found, hackathon = self.found, self.found.hackathon
        known_leagues = lists.leagues().keys()
        seen = {league_of(g.event) for g in found.games}
        for league in sorted(seen - known_leagues):
            self.said.append(
                f"NEW LEAGUE: {league}. Saved as it is; "
                "add its tier and region to grid_loader/data/leagues.json"
            )
        groups = {sid: listing.group for sid, listing in found.listings.items()}
        ours, near = self.before.ours, self.before.near
        known = frozenset(self.numbers.by_kind[TEAMS])
        if hackathon:
            groups = hackathon.groups | groups
            ours = hackathon.teams
            near = matches.met(found.games, ours)
            known = frozenset(t.grid_id for g in found.games for t in g.teams)
        played = matches.played(found.games, groups)
        leagues = seen | known_leagues
        others = matches.without_games(
            {k: v for k, v in found.listings.items() if k not in {m.grid_id for m in played}},
            found.states,
            matches.Scope(known, ours, near),
            found.checked_at,
            leagues,
        )
        if hackathon:
            others |= matches.marked_wrong(hackathon.wrong, others, known, leagues)
        return [*played, *(replace(m, group=groups.get(m.grid_id)) for m in others.values())]

    def _number_matches(self, every_match: list[matches.Match]) -> None:
        by_kind = {
            LEAGUE: {league_of(m.event) for m in every_match},
            TOURNAMENT: {m.event for m in every_match},
            MATCH: {m.grid_id for m in every_match},
            GAMES: {g.grid_id for g in self.found.games},
        }
        for kind, seen in by_kind.items():
            self.numbers.assign(kind, {x: x for x in seen})
        if self.found.hackathon:
            self.numbers.remember(HACKATHON_MATCH, self.found.hackathon.feeds)

    def _read_feeds(self) -> list[tuple[Game, frozenset[str]]]:
        if self.found.hackathon is None:
            return []
        jobs = self._jobs(self.found.hackathon)
        read, items = {}, []
        with ProcessPoolExecutor(WORKERS) as pool:
            for games in pool.map(hackathon_match.read, jobs):
                for game, rows, names in games:
                    self.add(rows)
                    read[game.grid_id] = game
                    items.append((game, names))
        self.found.games = [read.get(g.grid_id, g) for g in self.found.games]
        return items

    def _jobs(self, hackathon: Lists) -> list[hackathon_match.Job]:
        ids = self.numbers.ids()
        by_match: dict[str, list[Game]] = {}
        for game in self.found.games:
            if game.is_hackathon:
                by_match.setdefault(game.match, []).append(game)
        jobs = []
        for sid, games in by_match.items():
            players = {p.grid_id: ids.players[p.grid_id] for g in games for p in g.players}
            teams = {t.grid_id: ids.teams[t.grid_id] for g in games for t in g.teams}
            own = Ids({g.grid_id: ids.games[g.grid_id] for g in games}, teams, players)
            jobs.append(hackathon_match.Job(hackathon.feeds[sid], games, own))
        return sorted(jobs, key=lambda job: -job.feed.stat().st_size)

    def _seat(self) -> None:
        history = self.before.roles
        seen = [(g, p) for g in self.found.games if g.is_hackathon for p in g.players]
        roles = role_until_then([Played(p.grid_id, g.event, g.started_at, p.role) for g, p in seen])
        for (_, player), role in zip(seen, roles, strict=True):
            player.role = role
            history.add(player)
        teams = [
            [p for p in game.players if p.team == team.grid_id]
            for game in self.found.games
            if not game.is_hackathon
            for team in game.teams
        ]
        self._seat_all(teams, history)
        for player in (p for team in teams for p in team):
            history.add(player)
        self._seat_all(teams, history)

    @staticmethod
    def _seat_all(teams: list[list[Player]], history: RoleHistory) -> None:
        for team in teams:
            history.seat(team)

    def _fill_patches(self) -> None:
        games = self.found.games
        known = sorted([*self.before.patches, *((g.started_at, g.patch) for g in games if g.patch)])
        for game in games:
            if game.patch is None and not game.is_hackathon:
                before = bisect_right(known, game.started_at, key=lambda x: x[0])
                game.patch = known[before - 1][1] if before else None

    def _champions(self) -> list[ChampionRow]:
        games = self.found.games
        played = {p.champion for g in games for p in g.players}
        played |= {s.champion for g in games for s in g.draft.values() if s.champion}
        found = self.before.champions
        if played - {c.name for c in found}:
            found = champions.newest()
        if unknown := played - {c.name for c in found}:
            self.said.append(f"UNKNOWN CHAMPION: {', '.join(sorted(unknown))}. Left out")
        for game in games:
            game.players = [p for p in game.players if p.champion not in unknown]
        return found

    def _add_games(self, every_match: list[matches.Match], champion_ids: dict[str, int]) -> None:
        ids, by_kind = self.numbers.ids(), self.numbers.by_kind
        best_of = {g.match: g.best_of for g in self.found.games}
        rows = (
            matches.match_row(
                replace(m, best_of=best_of.get(m.grid_id, m.best_of)),
                by_kind[MATCH],
                by_kind[TOURNAMENT],
                ids.teams,
            )
            for m in every_match
        )
        self.add({MatchRow: [row for row in rows if row]})
        number = numbers_in_match(self.found.games)
        batch: Rows = {}
        for game in self.found.games:
            match_id = by_kind[MATCH][game.match]
            new = game_rows(game, number[game.grid_id], match_id, ids, champion_ids)
            for kind, found in new.items():
                batch.setdefault(kind, []).extend(found)
        self.add(batch)

    def _tell_new_objectives(self) -> None:
        games: dict[str, set[str]] = {}
        for game in self.found.games:
            for team in game.teams:
                for name in json.loads(team.stats or "{}").get("objectives", {}):
                    if not KNOWN_OBJECTIVES.fullmatch(name):
                        games.setdefault(name, set()).add(game.grid_id)
        for name, where in sorted(games.items()):
            self.said.append(
                f"NEW NAME FROM GRID: {name}, in {len(where)} games. It is kept in "
                "raw.team_games; add it to grid_loader/read/final_state.py"
            )
