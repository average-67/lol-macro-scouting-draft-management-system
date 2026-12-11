import io
import re

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader

from lol_draft.api.app import create_app
from lol_draft.core.evidence import Rate
from lol_draft.schemas.enums import Unit
from lol_draft.schemas.sheet import SheetOut
from lol_draft.services.sheet_pdf import rate_text, render
from support.grid import exported_app, two_team_league

A, B = "alpha-esports", "beta"
URL = f"/api/teams/{A}/sheet.pdf"


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    grid = two_team_league(tmp_path_factory.mktemp("pdf"))
    return TestClient(create_app(exported_app(grid)))


def text_of(body: bytes) -> str:
    pages = PdfReader(io.BytesIO(body)).pages
    assert 1 <= len(pages) <= 2
    return "\n".join(p.extract_text() for p in pages)


def test_pdf_has_names_and_samples(client: TestClient) -> None:
    r = client.get(URL, params={"opponent": B, "window": "all"})
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert "attachment" in r.headers["content-disposition"]
    assert ".pdf" in r.headers["content-disposition"]
    assert r.content.startswith(b"%PDF")
    text = text_of(r.content)
    assert "Alpha Esports vs Beta" in text
    assert re.search(r"\d+/\d+ games", text)
    assert "isn't endorsed by Riot Games" in text
    assert "GRID" in text


def test_filters_pass_through(client: TestClient) -> None:
    text = text_of(client.get(URL, params={"opponent": B, "window": "all"}).content)
    assert "Window: all games" in text
    default = text_of(client.get(URL, params={"opponent": B}).content)
    assert "Window: all" not in default
    assert "Window: " in default
    assert "patches-" not in default


def test_same_errors_as_sheet(client: TestClient) -> None:
    for params in (
        {},
        {"opponent": A},
        {"opponent": "nobody"},
        {"opponent": B, "window": "nope"},
    ):
        want = client.get(f"/api/teams/{A}/sheet", params=params)
        got = client.get(URL, params=params)
        assert got.status_code == want.status_code != 200, params
        assert got.json() == want.json()
    unknown = client.get("/api/teams/nobody/sheet.pdf", params={"opponent": B})
    assert (
        unknown.status_code
        == client.get("/api/teams/nobody/sheet", params={"opponent": B}).status_code
    )


def test_empty_thin_and_names(client: TestClient) -> None:
    text = text_of(client.get(URL, params={"opponent": B, "window": "all"}).content)
    assert "0/0" not in text
    assert "no data" in text
    assert "Game 2" not in text
    names = {t["slug"]: t["name"] for t in client.get("/api/teams").json()}
    assert names[A] in text.splitlines()[0]
    assert names[B] in text.splitlines()[0]


def test_rate_words() -> None:
    def rate(x: int, n: int, *, hidden: bool = False) -> Rate:
        return Rate(x=x, n=n, unit=Unit.games, hidden=hidden)

    assert rate_text(rate(3, 4)) == "3/4 games (few games)"
    assert rate_text(rate(8, 10)) == "8/10 games"
    assert rate_text(rate(0, 0)) == "no data"
    assert rate_text(rate(0, 0, hidden=True)) == "hidden"


def test_long_names_wrap() -> None:
    sheet = SheetOut(
        players=[],
        priority_by_role={},
        first_bans=[],
        first_picks=[],
        bans_on_us=[],
        fearless_tracker=[],
    )
    long = "Very Long Display Name Of A Team " * 2
    body = render(sheet, long.strip(), long.strip(), "all", "cut")
    first = PdfReader(io.BytesIO(body)).pages[0].extract_text().splitlines()
    assert len(first) > 1
    assert f"{long.strip()} vs {long.strip()}" not in first
    assert max(len(line) for line in first[:4]) < 70
