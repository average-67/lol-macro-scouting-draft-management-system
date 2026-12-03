from datetime import datetime
from math import comb
from statistics import fmean

import polars as pl
from pydantic import BaseModel

from lol_draft.engine.evidence import Rate, percent, shrink_mean, wilson
from lol_draft.engine.roster import current_roster
from lol_draft.engine.tables import Tables

# 11 M2-M4, 14-wards: pseudo-games of the league x split mean
K = {"dragon": 20, "gd15": 12, "vision": 22, "wards": 19}
GD15_WORD_GOLD = 500
GD15_WORD_GAMES = 10
START_SIDE_MIN = 15  # 11 M1: a start-side word needs 15+ games and BH q < 0.05
FDR = 0.05
EVEN = 0.5
MIN_MINUTES = 10  # 14-wards: games of 10:00 or longer
SIDES = ("blue", "red")
FIRSTS = {
    "first_tower": "first tower",
    "first_herald": "first herald",
    "first_dragon": "first dragon",
    "first_blood": "first blood",
    "first_grubs": "first grubs",
}
GRUBS_2026 = "first grubs no longer tracks winning in 2026"  # 11 M5: 211/443
GRUBS_SEASON = 2026
WARDS_NOTE = "wards cleared per minute; ward placement is not in the data"


class MacroLine(BaseModel):
    team: float  # season-to-date mean
    league: float  # league x split mean (league x event for wards)
    shrunk: float
    games: Rate
    word: str | None = None
    text: str = ""


class StartSide(BaseModel):
    league: Rate  # top-half starts in the league x split on this map side
    jungler: Rate  # the current jungler's top-half starts this season on this side
    word: str | None


class FirstFact(BaseModel):
    text: str
    rate: Rate


class Macro(BaseModel):
    start_side: dict[str, StartSide]
    dragon_share: MacroLine
    gd15: MacroLine
    vision: MacroLine
    wards_cleared: MacroLine
    firsts: list[FirstFact]
    side: list[FirstFact]


def bh(pvalues: list[float]) -> list[float]:
    """Benjamini-Hochberg q-values, in input order."""
    m = len(pvalues)
    order = sorted(range(m), key=lambda i: pvalues[i])
    q = [0.0] * m
    running = 1.0
    for rank in range(m, 0, -1):
        i = order[rank - 1]
        running = min(running, pvalues[i] * m / rank)
        q[i] = running
    return q


def binom_two_sided(x: int, n: int, p: float) -> float:
    """Exact two-sided binomial p-value: outcomes no more likely than x."""
    probs = [comb(n, k) * p**k * (1 - p) ** (n - k) for k in range(n + 1)]
    return min(1.0, sum(q for q in probs if q <= probs[x] * (1 + 1e-9)))


def _rows(t: Tables, as_of: datetime) -> pl.DataFrame:
    """Team-games of 10+ minutes before as_of with their league, split, event and season."""
    before = t.before(as_of)
    return (
        before.teams.join(
            before.games.select("game", "series", "league", "split", "event", "season"), on="game"
        )
        .filter(pl.col("minutes") >= MIN_MINUTES)
        .with_columns(
            gd15=2 * pl.col("gold_15") - pl.col("gold_15").sum().over("game"),
            dragon_share=pl.when(pl.col("dragons_total") > 0).then(
                pl.col("dragons") / pl.col("dragons_total")
            ),
            vision_pm=pl.col("vision_score") / pl.col("minutes"),
            wards_pm=pl.col("wards_cleared") / pl.col("minutes"),
        )
    )


def _line(
    mine: pl.DataFrame, league: pl.DataFrame, column: str, k: int, *, total: int
) -> MacroLine:
    values = mine[column].drop_nulls().to_list()
    base = league[column].drop_nulls().to_list()
    prior = fmean(base) if base else 0.0
    mean = fmean(values) if values else prior
    return MacroLine(
        team=round(mean, 4),
        league=round(prior, 4),
        shrunk=round(shrink_mean(mean, len(values), prior, k), 4),
        games=Rate(x=len(values), n=total, unit="games"),
    )


def _start_side(t: Tables, rows: pl.DataFrame, team: str, as_of: datetime) -> dict[str, StartSide]:
    mine = rows.filter(pl.col("team") == team).sort("started_at")
    last = mine.row(-1, named=True)
    split = rows.filter(pl.col("split") == last["split"]).drop_nulls("jungle_top_start")
    junglers = (
        t.before(as_of)
        .players.filter(pl.col("game_role") == "jungle")
        .select("game", "team", "name")
        .join(rows.drop_nulls("jungle_top_start"), on=["game", "team"])
    )
    jungler = next(
        (p.name for p in current_roster(t, team, as_of).players if p.role == "jungle"), None
    )
    word = _start_word(junglers, jungler, last["league"], last["season"])
    out = {}
    for side in SIDES:
        cell = split.filter(pl.col("side") == side)["jungle_top_start"]
        own = junglers.filter(
            (pl.col("name") == jungler)
            & (pl.col("season") == last["season"])
            & (pl.col("side") == side)
        )["jungle_top_start"]
        out[side] = StartSide(
            league=Rate(x=int(cell.sum()), n=cell.len(), unit="team-games"),
            jungler=Rate(x=int(own.sum()), n=own.len(), unit="games"),
            word=word,
        )
    return out


def _start_word(junglers: pl.DataFrame, name: str | None, league: str, season: int) -> str | None:
    """BH over jungler x league x season cells with 15+ games against the league-season rate."""
    base = junglers.group_by("league", "season").agg(p=pl.col("jungle_top_start").mean())
    cells = (
        junglers.group_by("name", "league", "season")
        .agg(x=pl.col("jungle_top_start").sum(), n=pl.len())
        .filter(pl.col("n") >= START_SIDE_MIN)
        .join(base, on=["league", "season"])
    )
    if cells.is_empty():
        return None
    keys = list(cells.select("name", "league", "season").iter_rows())
    rows = list(cells.select("x", "n", "p").iter_rows())
    q = bh([binom_two_sided(int(x), int(n), float(p)) for x, n, p in rows])
    for key, (x, n, p), qv in zip(keys, rows, q, strict=True):
        if key == (name, league, season) and qv < FDR:
            more = "top" if x / n > p else "bottom"
            return f"starts {more} more often than the league ({x}/{n} games, league {percent(p)})"
    return None


def _firsts(rows: pl.DataFrame, league: str, season: int) -> list[FirstFact]:
    cell = rows.filter((pl.col("league") == league) & (pl.col("season") == season))
    out = []
    for column, label in FIRSTS.items():
        had = cell.filter(pl.col(column))
        rate = Rate(x=int(had["win"].sum()), n=had.height, unit="games")
        text = f"Winner had {label} in {rate.label} ({league} {season})"
        if column == "first_grubs" and season >= GRUBS_SEASON:
            text += f"; {GRUBS_2026}"
        out.append(FirstFact(text=text, rate=rate))
    return out


def _sides(rows: pl.DataFrame, league: str, season: int) -> list[FirstFact]:
    """Blue wins per league x season, judged on series count (games in a series are not
    independent; 11 M6), plus one pooled fact. Never a per-split edge."""
    blue = rows.filter(pl.col("side") == "blue")
    cell = blue.filter((pl.col("league") == league) & (pl.col("season") == season))
    rate = Rate(x=int(cell["win"].sum()), n=cell.height, unit="games")
    series = cell["series"].n_unique()
    low, high = wilson(round((rate.share or 0) * series), series)
    leader = "blue" if (rate.share or 0) >= EVEN else "red"
    verdict = "small edge, within chance" if low <= EVEN <= high else f"{leader} edge beyond chance"
    pooled = Rate(x=int(blue["win"].sum()), n=blue.height, unit="games")
    return [
        FirstFact(text=f"Blue won {rate.label} in {league} {season}: {verdict}", rate=rate),
        FirstFact(
            text=f"Across all leagues, blue won {pooled.label} ({percent(pooled.share)})",
            rate=pooled,
        ),
    ]


def build_macro(t: Tables, team: str, as_of: datetime) -> Macro | None:
    rows = _rows(t, as_of)
    mine = rows.filter(pl.col("team") == team).sort("started_at")
    if mine.is_empty():
        return None
    last = mine.row(-1, named=True)
    season = mine.filter(pl.col("season") == last["season"])
    split = rows.filter(pl.col("split") == last["split"])
    event = rows.filter(pl.col("event") == last["event"])
    total = season.height
    gd15 = _line(season, split, "gd15", K["gd15"], total=total)
    gd15.league = 0.0  # a gold lead is zero-sum: the league mean is 0
    gd15.shrunk = round(shrink_mean(gd15.team, gd15.games.x, 0.0, K["gd15"]), 4)
    if gd15.games.x >= GD15_WORD_GAMES and abs(gd15.shrunk) > GD15_WORD_GOLD:
        gd15.word = "ahead at 15" if gd15.shrunk > 0 else "behind at 15"
    wards = _line(season, event, "wards_pm", K["wards"], total=total)
    wards.text = WARDS_NOTE
    return Macro(
        start_side=_start_side(t, rows, team, as_of),
        dragon_share=_line(season, split, "dragon_share", K["dragon"], total=total),
        gd15=gd15,
        vision=_line(season, split, "vision_pm", K["vision"], total=total),
        wards_cleared=wards,
        firsts=_firsts(rows, last["league"], last["season"]),
        side=_sides(rows, last["league"], last["season"]),
    )
