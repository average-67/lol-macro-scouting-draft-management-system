import io
import re

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader

from lol_draft.api.app import create_app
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
    assert A in text
    assert B in text
    assert re.search(r"\d+/\d+ games", text)
    assert "isn't endorsed by Riot Games" in text
    assert "GRID" in text


def test_filters_pass_through(client: TestClient) -> None:
    text = text_of(client.get(URL, params={"opponent": B, "window": "all"}).content)
    assert "Window: all" in text
    default = text_of(client.get(URL, params={"opponent": B}).content)
    assert "Window: all" not in default
    assert "Window: " in default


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
