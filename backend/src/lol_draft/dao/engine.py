import tempfile
from typing import TYPE_CHECKING

from sqlalchemy import create_engine

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine


# a read-only reader (the API, possibly on a read-only disk) spills to the system temp folder; the
# writer spills next to its database. `limit` caps the connection's own memory (DuckDB defaults
# to 80% of the machine for each connection, so two workers and the parent would each take that).
BUILD_LIMIT = "1GB"


def connect(path: Path, *, read_only: bool, limit: str | None = None) -> Engine:
    temp = tempfile.gettempdir() if read_only else str(path.parent)
    config = {"temp_directory": temp} | ({"memory_limit": limit} if limit else {})
    return create_engine(
        f"duckdb:///{path}", connect_args={"read_only": read_only, "config": config}
    )
