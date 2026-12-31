import re
from datetime import datetime
from typing import TYPE_CHECKING

from grid_loader.read.models import DraftStep, Game, Listing, Player, State, Team
from grid_loader.read.names import tournament_name
from grid_loader.read.sources import final_state

if TYPE_CHECKING:
    from collections.abc import Iterable

    from grid_loader.read.models import Json

SIDES = {"blue", "red"}


def listing(node: Json) -> Listing | None:
    tournament = (node.get("tournament") or {}).get("name")
    if not tournament or not node.get("startTimeScheduled"):
        return None
    planned = re.search(r"[1-7]", (node.get("format") or {}).get("name") or "")
    return Listing(
        *tournament_name(tournament),
        best_of=int(planned[0]) if planned else None,
        starts_at=datetime.fromisoformat(node["startTimeScheduled"]),
        teams=tuple(team["baseInfo"]["id"] for team in node.get("teams") or []),
    )


def state(match: str, listed: Listing, answer: Json) -> State | None:
    found = (answer.get("data") or {}).get("seriesState")
    if not found:
        return None
    games = found.get("games") or []
    usable = bool(found.get("valid") and found.get("finished"))
    return State(
        is_valid=bool(found.get("valid")),
        is_finished=bool(found.get("finished")),
        scores={t["id"]: t["score"] for t in found.get("teams") or []},
        has_numbers=any(t.get("kills") for game in games for t in game["teams"]),
        games=[
            read
            for game in games
            if usable and (read := _game(match, listed, found, game)) is not None
        ],
    )


def wanted(games: list[Game], ours: frozenset[str], opponents_since: datetime) -> Iterable[Game]:
    recent = [g for g in games if g.started_at >= opponents_since]
    near = ours.union(*(g.team_ids for g in recent if ours & g.team_ids))
    return (
        g
        for g in games
        if ours & g.team_ids or (g.started_at >= opponents_since and near & g.team_ids)
    )


def _game(match: str, listed: Listing, series: Json, game: Json) -> Game | None:
    teams = game.get("teams") or []
    started_at = game.get("startedAt") or series.get("startedAt")
    if (
        not game.get("finished")
        or not started_at
        or {t.get("side") for t in teams} != SIDES
        or sum(bool(t.get("won")) for t in teams) != 1
    ):
        return None
    version = (game.get("titleVersion") or {}).get("name")
    return Game(
        grid_id=game["id"],
        match=match,
        number=game["sequenceNumber"],
        event=listed.event,
        stage=listed.stage,
        patch=".".join(version.split(".")[:2]) if version else None,
        started_at=datetime.fromisoformat(started_at),
        is_hackathon=False,
        teams=[_team(t) for t in teams],
        players=[_player(t, p) for t in teams for p in t.get("players") or [] if _has_played(p)],
        best_of=final_state.best_of(series.get("format")),
        seconds=(game.get("clock") or {}).get("currentSeconds") or None,
        draft={
            int(a["sequenceNumber"]): DraftStep(
                a["type"], a["drafter"]["id"], a["draftable"].get("name")
            )
            for a in game.get("draftActions") or []
        },
        assists=final_state.assists([p for t in teams for p in t.get("players") or []]),
    )


def _has_played(player: Json) -> bool:
    active = player.get("participationStatus", "active") == "active"
    return active and bool((player.get("character") or {}).get("name"))


def _team(team: Json) -> Team:
    return Team(
        grid_id=team["id"],
        name=(team.get("name") or "").strip() or None,
        side=team["side"],
        is_winner=bool(team.get("won")),
        numbers=final_state.team_numbers(team),
        stats=final_state.stats(team),
    )


def _player(team: Json, player: Json) -> Player:
    return Player(
        grid_id=player["id"],
        team=team["id"],
        name=(player.get("name") or "").strip() or None,
        champion=player["character"]["name"],
        numbers=final_state.player_numbers(player),
        stats=final_state.stats(player),
    )
