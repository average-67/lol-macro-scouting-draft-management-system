import json
from collections import Counter
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from pathlib import Path

type Row = dict[str, Any]


# what one ingest read and wrote: counts by name, kept in the build database (`ingest_report`) and
# beside it as json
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

    def rows(self) -> list[Row]:
        return [{"metric": k, "value": self.counts[k]} for k in sorted(self.counts)]

    def write(self, json_path: Path) -> None:
        json_path.write_text(json.dumps(dict(sorted(self.counts.items())), indent=2) + "\n")

    def lines(self) -> list[str]:
        width = max(map(len, self.counts), default=0)
        return [f"{k:<{width}}  {self.counts[k]:>10,}" for k in sorted(self.counts)]
