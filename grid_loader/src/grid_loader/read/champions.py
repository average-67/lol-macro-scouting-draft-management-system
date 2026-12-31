import json
from typing import TYPE_CHECKING, Any
from urllib.request import urlopen

from grid_loader.read.names import slug
from grid_loader.rows.tables import ChampionRow

if TYPE_CHECKING:
    from collections.abc import Callable

DATA_DRAGON = "https://ddragon.leagueoflegends.com"

type Fetch = Callable[[], list[ChampionRow]]


def newest() -> list[ChampionRow]:
    version = _ask("api/versions.json")[0]
    found = _ask(f"cdn/{version}/data/en_US/champion.json")["data"].values()
    return [
        ChampionRow(int(c["key"]), slug(c["name"]), c["name"], c["id"], c["tags"]) for c in found
    ]


def _ask(path: str) -> Any:
    with urlopen(f"{DATA_DRAGON}/{path}", timeout=60) as answer:
        return json.load(answer)
