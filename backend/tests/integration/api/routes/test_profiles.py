from typing import TYPE_CHECKING

import pytest

from support.client import client_of
from support.world import A5, B5, Side, World

if TYPE_CHECKING:
    from conftest import Save

ASSETS = "https://assets.example"


@pytest.fixture(scope="module")
def url(save: Save) -> str:
    world = World(
        names={"cloud9": "Cloud9", "beta": "Beta"},
        facts={"cloud9": {"tag": "C9", "country": "us", "colour": "#ffffff"}},
        places={"blaber": {"country": "us", "region": "North America"}},
    )
    world.game(Side("cloud9", A5), Side("beta", B5))
    return save(world)


def test_a_team_carries_its_facts_and_its_logo(url: str) -> None:
    client = client_of(url, assets_url=ASSETS)
    teams = {t["slug"]: t for t in client.get("/api/teams").json()}
    cloud9, beta = teams["cloud9"], teams["beta"]
    assert (cloud9["tag"], cloud9["country"], cloud9["ink"]) == ("C9", "us", "#111111")
    assert cloud9["logo"] == f"{ASSETS}/logos/lol/cloud9.avif"
    assert (beta["country"], beta["ink"], beta["logo"]) == (None, None, None)


def test_the_places_of_players_carry_their_source(url: str) -> None:
    body = client_of(url).get("/api/players").json()
    assert "CC BY-SA" in body["source"]
    assert body["players"] == {"blaber": {"country": "us", "region": "North America"}}
