from datetime import datetime

import polars as pl

from lol_draft.engine.evidence import Rate
from lol_draft.engine.models import PoolEntry, Roster, RosterPlayer
from lol_draft.engine.tables import Tables
from lol_draft.order import ROLES

THIN_GAMES = 10  # 11 R3: the pool curve has no break; 10 is a convention
CORE_MIN_GAMES = 5
ALSO_PLAYED_GAMES = 5


def _player(rows: pl.DataFrame, player: str, role: str | None) -> RosterPlayer:
    """One player with their season pool: rows are this team's games before as_of."""
    mine = rows.filter(pl.col("player") == player)
    season = mine["season"].max()
    mine = mine.filter(pl.col("season") == season)
    games = mine.height
    counts = (
        mine.drop_nulls("champion")
        .group_by("champion")
        .len()
        .sort(["len", "champion"], descending=[True, False])
    )
    pool = [
        PoolEntry(champion=c, rate=Rate(x=n, n=games, unit="games")) for c, n in counts.iter_rows()
    ]
    thin = games < THIN_GAMES
    note = f"pool from {games} games; most of their picks will be outside it" if thin else None
    return RosterPlayer(
        name=mine["name"][-1], role=role, games=games, thin=thin, pool=pool, note=note
    )


def _with_season(t: Tables) -> pl.DataFrame:
    return t.players.join(t.games.select("game", "season", "event"), on="game")


def current_roster(
    t: Tables, team: str, as_of: datetime, lineup: list[str] | None = None
) -> Roster:
    """Per role, the player in the team's latest game there (11 R1); placeholders never."""
    t = t.before(as_of)
    rows = _with_season(t).filter((pl.col("team") == team) & ~pl.col("placeholder"))
    rows = rows.sort("started_at")
    if rows.is_empty():
        return Roster(players=[], kept=None)
    if lineup:
        chosen = (
            rows.filter(pl.col("name").is_in(lineup))
            .group_by("player")
            .agg(pl.col("role").drop_nulls().mode().first(), pl.col("started_at").max())
        )
        picks = list(chosen.select("player", "role").iter_rows())
    else:
        latest = (
            rows.drop_nulls("role")
            .group_by("role")
            .agg(pl.col("player").last(), pl.col("started_at").last())
        )
        # a player latest in two roles keeps the role of his latest game
        latest = latest.sort("started_at").unique("player", keep="last")
        picks = [(p, r) for r, p, _ in latest.iter_rows()]
    order = {role: i for i, role in enumerate(ROLES)}
    picks.sort(key=lambda pr: order.get(pr[1] or "", len(ROLES)))
    players = [_player(rows, p, r) for p, r in picks]
    return Roster(players=players, kept=roster_kept(t, team, as_of), note=_split_note(t, rows))


def _split_note(t: Tables, rows: pl.DataFrame) -> str | None:
    last = rows.row(-1, named=True)
    league = t.games.filter(pl.col("game") == last["game"])["league"]
    if league.is_empty():
        return None
    later = t.games.filter(
        (pl.col("league") == league[0]) & (pl.col("started_at") > last["started_at"])
    )["event"].unique()
    if later.is_empty() or later.to_list() == [last["event"]]:
        return None
    return f"lineup from {last['event']}; the league has played since: confirm before the series"


def _core(rows: pl.DataFrame) -> set[str]:
    counts = rows.group_by("player").len().sort(["len", "player"], descending=[True, False])
    return set(counts.head(5)["player"].to_list())


def roster_kept(t: Tables, team: str, as_of: datetime) -> int | None:
    """How many of the previous event's core five are in this event's core five (14-continuity)."""
    rows = _with_season(t.before(as_of)).filter((pl.col("team") == team) & ~pl.col("placeholder"))
    if rows.is_empty():
        return None
    events = (
        rows.group_by("event")
        .agg(pl.col("started_at").max(), games=pl.col("game").n_unique())
        .sort("started_at")
    )
    current = events["event"][-1]
    earlier = events.head(events.height - 1).filter(pl.col("games") >= CORE_MIN_GAMES)
    if earlier.is_empty():
        return None
    previous = earlier["event"][-1]
    now = _core(rows.filter(pl.col("event") == current))
    before = _core(rows.filter(pl.col("event") == previous))
    return len(now & before)


def also_played(t: Tables, team: str, as_of: datetime, roster: Roster) -> list[RosterPlayer]:
    """Players of the team's last five games who are not in the roster, labelled as such."""
    t = t.before(as_of)
    rows = _with_season(t).filter((pl.col("team") == team) & ~pl.col("placeholder"))
    recent = rows.select("game", "started_at").unique().sort("started_at").tail(ALSO_PLAYED_GAMES)
    names = {p.name for p in roster.players}
    others = rows.join(recent.select("game"), on="game", how="semi").filter(
        ~pl.col("name").is_in(list(names))
    )
    out = []
    for (player,), group in others.group_by("player"):
        roles = group["role"].drop_nulls().mode()
        entry = _player(rows, str(player), str(roles[0]) if roles.len() else None)
        out.append(entry.model_copy(update={"note": f"also played ({entry.games} games)"}))
    return out
