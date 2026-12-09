from collections import defaultdict
from typing import TYPE_CHECKING

from sqlalchemy import column, select, table, text

from lol_draft.dao.app_schema import metadata

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Engine


# every table the app database holds, whether the schema knows it or not: what the leak scan reads
class AppDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    # {table: {column: type}} of every table, columns in their order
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

    # rows as dicts; a table outside the schema comes back with its JSON as text
    def tables(self) -> Iterator[tuple[str, list[dict[str, object]]]]:
        with self.engine.connect() as db:
            for name, columns in self.types().items():
                known = metadata.tables.get(name)
                found = known if known is not None else table(name, *map(column, list(columns)))
                yield name, [dict(r) for r in db.execute(select(found)).mappings()]
