import json
from collections import Counter
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from pathlib import Path

type Row = dict[str, Any]


# Hard Fearless: a champion picked in an earlier game of a series is locked for both teams.
def fearless_repeats(games: list[Row], draft: list[Row]) -> int:
    where = {g["game"]: (g["series"], g["game_number"]) for g in games}
    first: dict[tuple[str, str], int] = {}
    picks = [
        (*where[a["game"]], a["champion"])
        for a in draft
        if a["kind"] == "pick" and a["champion"] is not None and a["game"] in where
    ]
    for series, number, champion in picks:
        key = (series, champion)
        first[key] = min(first.get(key, number), number)
    return sum(number > first[series, champion] for series, number, champion in picks)


class IngestReport:
    def __init__(self) -> None:
        self.counts: Counter[str] = Counter()

    def add_catalog(self, series: int, games: list[Row], parsed: int) -> None:
        self.counts["series:listed"] = series
        self.counts["series:with_games"] = len({g["series"] for g in games})
        self.counts["games:valid"] = len(games)
        self.counts["games:parsed_from_feeds"] = parsed
        self.counts["games:without_feed"] = len(games) - parsed

    def add_tables(self, tables: dict[str, list[Row]]) -> None:
        for name, rows in tables.items():
            self.counts[f"rows:{name}"] = len(rows)

    def add_checks(self, draft_checks: list[str], tables: dict[str, list[Row]]) -> None:
        for status in draft_checks:
            self.counts[f"check:draft_{status}"] += 1
        self.counts["check:fearless_repeats"] = fearless_repeats(tables["games"], tables["draft"])

    def rows(self) -> list[Row]:
        return [{"metric": k, "value": self.counts[k]} for k in sorted(self.counts)]

    def write(self, json_path: Path) -> None:
        json_path.write_text(
            json.dumps(dict(sorted(self.counts.items())), indent=2) + "\n", encoding="utf-8"
        )

    def lines(self) -> list[str]:
        width = max(map(len, self.counts), default=0)
        return [f"{k:<{width}}  {self.counts[k]:>10,}" for k in sorted(self.counts)]
