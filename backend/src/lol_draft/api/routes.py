import re
from datetime import datetime
from functools import cache
from typing import Annotated, Any

import polars as pl
from fastapi import APIRouter, HTTPException, Query

from lol_draft.api.models import (
    ChampionEntry,
    GameSummary,
    Health,
    SeriesSummary,
    TeamEntry,
)
from lol_draft.engine.board import Board, build_board
from lol_draft.engine.gate import GateRow, win_gate
from lol_draft.engine.ledger import Ledger, build_ledger
from lol_draft.engine.macro import Macro, build_macro
from lol_draft.engine.models import StrengthLine
from lol_draft.engine.replay import HitRow
from lol_draft.engine.report import Report, build_report
from lol_draft.engine.rules import GameIn, SeriesIn
from lol_draft.engine.strength import strength_line
from lol_draft.engine.tables import Tables, slug

# Data Dragon keys that are not the name with spaces and punctuation removed
ICON_KEYS = {
    "Bel'Veth": "Belveth",
    "Cho'Gath": "Chogath",
    "Kai'Sa": "Kaisa",
    "Kha'Zix": "Khazix",
    "LeBlanc": "Leblanc",
    "Nunu & Willump": "Nunu",
    "Renata Glasc": "Renata",
    "Vel'Koz": "Velkoz",
    "Wukong": "MonkeyKing",
}


def icon_key(name: str) -> str:
    return ICON_KEYS.get(name, re.sub(r"[^A-Za-z0-9]", "", name))


class Api:
    """The tables, the clock and the ID <-> slug mapping: no GRID ID leaves this class."""

    def __init__(
        self, tables: Tables, now: datetime, macro: dict[str, Macro] | None = None
    ) -> None:
        self.t = tables
        self.now = now
        self.macro = macro
        self.slugs = {team: slug(name) for team, name in tables.names.iter_rows()}

    def team(self, wanted: str) -> str:
        try:
            return self.t.team_by_slug(wanted)
        except KeyError:
            raise HTTPException(status_code=404, detail=f"unknown team: {wanted}") from None

    def public(self, value: object) -> object:
        """Team IDs, as values or keys (also `team:role` keys), become slugs."""
        if isinstance(value, dict):
            return {self._key(k): self.public(v) for k, v in value.items()}
        if isinstance(value, list):
            return [self.public(v) for v in value]
        if isinstance(value, str):
            return self.slugs.get(value, value)
        return value

    def public_text(self, text: str) -> str:
        """Team IDs inside free text (rule messages) become slugs."""
        return re.sub(r"[\w-]+", lambda m: self.slugs.get(m.group(), m.group()), text)

    def played(self, team: str) -> str:
        """The team ID, or 404 when it has no game before now."""
        before = self.t.before(self.now).teams
        if before.filter(pl.col("team") == team).is_empty():
            raise HTTPException(status_code=404, detail="no games before the data cut")
        return team

    def _key(self, key: str) -> str:
        head, sep, tail = key.partition(":")
        return self.slugs.get(head, head) + sep + tail

    def series(self, s: SeriesIn) -> SeriesIn:
        m = self.team
        return SeriesIn(
            teams=(m(s.teams[0]), m(s.teams[1])),
            best_of=s.best_of,
            game1_holder=m(s.game1_holder) if s.game1_holder else None,
            games=[
                GameIn(
                    blue=m(g.blue),
                    red=m(g.red),
                    first_pick=m(g.first_pick),
                    winner=m(g.winner) if g.winner else None,
                    actions=[a.model_copy(update={"team": m(a.team)}) for a in g.actions],
                )
                for g in s.games
            ],
        )

    def past_series(self, team: str) -> list[SeriesSummary]:
        t = self.t.before(self.now)
        games = t.games.filter((pl.col("blue") == team) | (pl.col("red") == team))
        draft = t.draft.join(games.select("game"), on="game", how="semi").sort("seq")
        out: list[SeriesSummary] = []
        seen: set[str] = set()
        for (_,), rows in games.sort("started_at", "game_number").group_by(
            "series", maintain_order=True
        ):
            first = rows.row(0, named=True)
            opponent = first["red"] if first["blue"] == team else first["blue"]
            names = sorted([self.slugs.get(team, team), self.slugs.get(opponent, opponent)])
            key = f"{first['started_at'].date()}-{names[0]}-{names[1]}"
            base, n = key, 1
            while key in seen:
                n += 1
                key = f"{base}-{n}"
            seen.add(key)
            out.append(
                SeriesSummary(
                    key=key,
                    date=first["started_at"].date(),
                    event=first["event"],
                    opponent=self.slugs.get(opponent, opponent),
                    games=[self._game(g, draft) for g in rows.iter_rows(named=True)],
                )
            )
        return out[::-1]

    def _game(self, g: dict[str, Any], draft: pl.DataFrame) -> GameSummary:
        rows = draft.filter(pl.col("game") == g["game"])
        sides = (g["blue"], g["red"])
        return GameSummary(
            number=g["game_number"],
            blue=self.slugs.get(g["blue"], g["blue"]),
            red=self.slugs.get(g["red"], g["red"]),
            winner=self.slugs.get(g["winner"], g["winner"]) if g["winner"] else None,
            picks={
                self.slugs.get(s, s): rows.filter(
                    (pl.col("team") == s) & (pl.col("kind") == "pick")
                )["champion"].to_list()
                for s in sides
            },
            bans={
                self.slugs.get(s, s): rows.filter(
                    (pl.col("team") == s) & (pl.col("kind") == "ban")
                )["champion"].to_list()
                for s in sides
            },
        )

    def teams(self) -> list[TeamEntry]:
        t = self.t.before(self.now)
        rows = t.teams.join(t.games.select("game", "season", "event"), on="game").sort("started_at")
        out = {}
        for team, name in self.t.names.iter_rows():
            mine = rows.filter(pl.col("team") == team)
            if mine.is_empty():
                continue
            season = mine["season"][-1]
            now = mine.filter(pl.col("season") == season)
            entry = TeamEntry(
                slug=slug(name),
                name=name,
                season=season,
                events=list(dict.fromkeys(now["event"].to_list())),
                games=now.height,
            )
            out[entry.slug] = entry  # one entry per slug: the latest-sorted ID wins
        return sorted(out.values(), key=lambda e: e.name.lower())


Team = Annotated[str, Query(description="team name slug")]


def data_router(api: Api) -> APIRouter:
    """Health, teams, champions, past series and the win gate."""
    r = APIRouter(prefix="/api")

    @cache
    def gate() -> list[GateRow]:
        return win_gate(api.t.before(api.now))

    @r.get("/health")
    def health() -> Health:
        dates = api.t.games["started_at"].sort().to_list()
        return Health(
            status="ok",
            games=api.t.games.height,
            teams=api.t.names.height,
            first=dates[0].date() if dates else None,
            last=dates[-1].date() if dates else None,
            as_of=api.now,
        )

    @r.get("/teams")
    def teams() -> list[TeamEntry]:
        return api.teams()

    @r.get("/champions")
    def champions() -> list[ChampionEntry]:
        names = sorted(api.t.draft["champion"].drop_nulls().unique().to_list())
        return [ChampionEntry(name=n, icon=icon_key(n)) for n in names]

    @r.get("/series")
    def series(team: Team) -> list[SeriesSummary]:
        return api.past_series(api.team(team))

    @r.get("/draft/win-gate")
    def win_gate_route() -> list[GateRow]:
        return gate()

    return r


def analysis_router(api: Api) -> APIRouter:
    """Strength, report, macro, board and ledger: team IDs in, slugs out."""
    r = APIRouter(prefix="/api")

    @r.get("/strength")
    def strength(team: Team, opponent: Team) -> StrengthLine:
        line = strength_line(api.t, api.team(team), api.team(opponent), api.now)
        return StrengthLine.model_validate(api.public(line.model_dump(mode="json")))

    @r.get("/report/{team}")
    def report(team: str, opponent: Annotated[str | None, Query()] = None) -> Report:
        scouted = api.played(api.team(team))
        out = build_report(api.t, scouted, api.now, api.team(opponent) if opponent else None)
        return Report.model_validate(api.public(out.model_dump(mode="json")))

    @r.get("/macro/{team}")
    def macro(team: str) -> Macro:
        wanted = api.team(team)
        out = (
            api.macro.get(wanted) if api.macro is not None else build_macro(api.t, wanted, api.now)
        )
        if out is None:
            raise HTTPException(status_code=404, detail=f"no games for {team}")
        return out

    @r.post("/draft/board")
    def board(s: SeriesIn) -> Board:
        out = build_board(api.t, api.series(s), api.now)
        return Board.model_validate(api.public(out.model_dump(mode="json")))

    @r.post("/series/ledger")
    def ledger(s: SeriesIn) -> Ledger:
        out = build_ledger(api.t, api.series(s), api.now)
        return Ledger.model_validate(api.public(out.model_dump(mode="json")))

    return r


def benchmark_router(rows: list[HitRow]) -> APIRouter:
    r = APIRouter(prefix="/api")

    @r.get("/benchmark")
    def benchmark() -> list[HitRow]:
        return rows

    return r
