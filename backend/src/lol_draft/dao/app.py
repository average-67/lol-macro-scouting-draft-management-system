from collections import defaultdict
from typing import TYPE_CHECKING

from sqlalchemy import column, literal_column, select, table, text

from lol_draft.core.share import shared
from lol_draft.dao.app_schema import metadata, unpack

if TYPE_CHECKING:
    from collections.abc import Collection, Iterator

    from sqlalchemy import Engine


# every table the app database holds, whether the schema knows it or not: what the leak scan reads
CHUNK = 2000


class AppDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def types(self) -> dict[str, dict[str, str]]:
        query = text(
            "SELECT table_name, column_name, data_type FROM information_schema.columns "
            "ORDER BY table_name, ordinal_position"
        )
        out: dict[str, dict[str, str]] = defaultdict(dict)
        with self.engine.connect() as db:
            for name, col, kind in db.execute(query):
                out[name][col] = kind
        return dict(out)

    # rows as dicts; a table outside the schema comes back with its JSON as text. `names` reads
    # only those tables; `share` (k, n) only the rows whose rowid is k modulo n, so n readers
    # split every table between them.
    def tables(
        self, names: Collection[str] | None = None, share: tuple[int, int] = (0, 1)
    ) -> Iterator[tuple[str, list[dict[str, object]]]]:
        k, n = share
        with self.engine.connect() as db:
            for name, columns in self.types().items():
                if names is not None and name not in names:
                    continue
                known = metadata.tables.get(name)
                found = known if known is not None else table(name, *map(column, list(columns)))
                query = select(found)
                if n > 1:
                    query = query.where(literal_column("rowid") % n == k)
                result = db.execute(query)
                keys = list(result.keys())
                # rows come in chunks and equal rates are one object: the whole table as plain
                # dicts is over 2 GB
                found = []
                while chunk := result.fetchmany(CHUNK):
                    found += [shared(dict(zip(keys, row, strict=True))) for row in chunk]
                # a packed column of a table the schema does not know is scanned as its text
                if known is None and (packed := [c for c, t in columns.items() if t == "BLOB"]):
                    found = [r | {c: unpack(r[c]) for c in packed} for r in found]
                yield name, found
