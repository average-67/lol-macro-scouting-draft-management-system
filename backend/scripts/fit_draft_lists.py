"""Fit the weights of the draft lists on the games before a day.

    uv run --with numpy python backend/scripts/fit_draft_lists.py BUILD [--until 2026-01-01]
        [--check 2025-09-01] [--write]

Each step of a draft is one choice among the champions still open, so the weights are those of a
conditional logit. Only the hackathon's own GRID games are read. `--check` fits on the games before that day and scores the ones after it.
"""

import argparse
import tempfile
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path
from unittest.mock import patch

import numpy as np  # ty: ignore[import-not-found]

from lol_draft.core import draft_weights
from lol_draft.core.settings import GRID
from lol_draft.dao.build_reads.drafts import seen
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.engine import connect
from lol_draft.evaluate import draft_walk
from lol_draft.evaluate.draft_lists import seats_of, steps_of
from lol_draft.services.draft.inputs import BAN_INPUTS, PICK_INPUTS

START = datetime(2025, 2, 1, tzinfo=UTC)  # the first month only fills the counts
BY_STEP = "ban1"  # the only group whose steps gain from weights of their own
SHOWN = (1, 3, 5)
TOP = 240  # room for every champion


def day(text: str) -> datetime:
    return datetime.fromisoformat(text).replace(tzinfo=UTC)


# every step's inputs, written as they come: a season does not fit in memory
class Steps:
    def __init__(self, folder: Path) -> None:
        self.folder, self.files, self.meta = folder, {}, defaultdict(list)
        self.at = 0.0  # when the game of the steps now added started

    def add(self, drafter, played, _score) -> None:
        teams = list(dict.fromkeys(a["team"] for a in played.draft))
        for i, s in steps_of(played, seats_of(played.draft, played.lineup, teams)):
            a = played.draft[i]
            if not a["champion"] or a["champion"] in s.gone:
                continue
            if s.kind == "pick" and a["role"] not in s.lineups[s.team]:
                continue
            rows = drafter.inputs.bans(s) if s.kind == "ban" else drafter.inputs.picks(s, a["role"])
            if a["champion"] not in rows:
                continue
            x = np.full((TOP, len(next(iter(rows.values())))), np.nan, np.float16)
            x[: len(rows)] = list(rows.values())
            group = f"{s.kind}{s.phase}"
            if group not in self.files:
                self.files[group] = (self.folder / group).open("wb")
            self.files[group].write(x.tobytes())
            self.meta[group].append((list(rows).index(a["champion"]), s.seq, self.at))

    def read(self, group: str):
        self.files[group].flush()
        names = BAN_INPUTS if group[:3] == "ban" else PICK_INPUTS
        meta = np.array(self.meta[group], np.int64)
        return meta, np.memmap(
            self.folder / group, np.float16, "r", shape=(len(meta), TOP, len(names))
        )


def batch(x, rows):
    out = np.asarray(x[np.sort(rows)], np.float32)
    shut = np.isnan(out[:, :, 0])
    return np.nan_to_num(out, copy=False), shut


def fit(meta, x, rows, start=None, epochs=20, rate=0.05, pull=0.003, size=256):
    rng = np.random.default_rng(0)
    some, shut = batch(x, rng.choice(rows, min(2000, len(rows)), replace=False))
    spread = some[~shut].std(0)
    used = spread > 1e-4
    spread = np.where(used, spread, 1.0)
    first = np.zeros(x.shape[2]) if start is None else start * spread
    w, a, b, i = first.copy(), np.zeros_like(first), np.zeros_like(first), 0
    for epoch in range(epochs):
        order = rng.permutation(rows)
        for s in range(0, len(order), size):
            now = np.sort(order[s : s + size])
            v, shut = batch(x, now)
            v = v / spread * used
            z = v @ w
            z[shut] = -1e9
            z = np.exp(z - z.max(1, keepdims=True))
            z /= z.sum(1, keepdims=True)
            taken = v[np.arange(len(now)), meta[now, 0]].sum(0)
            g = (np.einsum("ij,ijk->k", z, v) - taken) / len(now) + pull * (w - first)
            i += 1
            a, b = 0.9 * a + 0.1 * g, 0.999 * b + 0.001 * g * g
            step = rate * 0.1 ** (epoch / max(epochs - 1, 1))
            w -= step * (a / (1 - 0.9**i)) / (np.sqrt(b / (1 - 0.999**i)) + 1e-8)
    return w * used / spread


def places(meta, x, rows, weights):
    out = []
    for s in range(0, len(rows), 512):
        now = np.sort(rows[s : s + 512])
        v, shut = batch(x, now)
        w = np.stack([weights.get(int(q), weights.get(0)) for q in meta[now, 1]])
        z = np.einsum("ijk,ik->ij", v, w)
        z[shut] = -1e9
        out.append((z > z[np.arange(len(now)), meta[now, 0]][:, None]).sum(1))
    return np.concatenate(out)


def main() -> None:
    ask = argparse.ArgumentParser()
    ask.add_argument("build", type=Path)
    ask.add_argument("--until", type=day, default=day("2026-01-01"))
    ask.add_argument("--check", type=day)
    ask.add_argument("--write", action="store_true")
    args = ask.parse_args()
    Sources.use(
        (GRID,), START.date().replace(month=1)
    )  # Open Access terms (8.3) allow no fit on it
    found: dict[str, list[float]] = {}
    with tempfile.TemporaryDirectory() as folder:
        steps = Steps(Path(folder))

        def read(conn):
            return seen(conn, args.until)

        def add(drafter, played, score) -> None:
            steps.at = when[played.draft[0]["game"]]
            steps.add(drafter, played, score)

        engine = connect(args.build, read_only=True)
        with engine.connect() as conn:
            when = {g["game"]: g["started_at"].timestamp() for g in read(conn).games}
        with patch.object(draft_walk, "seen", read), patch.object(draft_walk, "score_game", add):
            draft_walk.evaluate(engine, START)
        cut = (args.check or args.until).timestamp()
        for group in ("ban1", "pick1", "ban2", "pick2"):
            meta, x = steps.read(group)
            early, late = np.where(meta[:, 2] < cut)[0], np.where(meta[:, 2] >= cut)[0]
            weights = {0: fit(meta, x, early)}
            if group == BY_STEP:
                for q in np.unique(meta[:, 1]):
                    own = early[meta[early, 1] == q]
                    weights[int(q)] = fit(
                        meta, x, own, weights[0], epochs=4, rate=0.01, pull=0.003, size=128
                    )
            if len(late):
                at = places(meta, x, late, weights)
                print(group, len(late), *(f"top{k} {(at < k).mean():.3f}" for k in SHOWN))
            for q, w in weights.items():
                found[f"{group}_{q}" if q else group] = [round(float(v), 3) for v in w]
    if args.write:
        lines = [f"    {k!r}: {tuple(v)!r}," for k, v in found.items()]
        head = "# Written by scripts/fit_draft_lists.py: the weights of the inputs by list, or by its step."
        body = "WEIGHTS: dict[str, tuple[float, ...]] = {\n" + "\n".join(lines) + "\n}\n"
        Path(draft_weights.__file__).write_text(f"{head}\n{body}".replace("'", '"'))


if __name__ == "__main__":
    main()
