import base64
import json
from typing import TYPE_CHECKING

import httpx2 as httpx

from lol_draft.export.leak.payload import Known, payload
from support.server import CONTRACT, answers, server
from support.urls import GETS, POSTS, SERIES

if TYPE_CHECKING:
    from pathlib import Path


def test_the_served_contract_is_the_committed_one(app_db: Path) -> None:
    with server(app_db, "0") as url:
        served = httpx.get(url + "/openapi.json").json()
    assert served == json.loads(CONTRACT.read_text())


def test_the_demo_page_and_every_feature_endpoint_answer_for_one_team(app_db: Path) -> None:
    with server(app_db, "0") as url:
        assert "Draft prep" in httpx.get(url + "/").text
        for path in GETS:
            assert httpx.get(url + path).status_code == 200, path
        for path in POSTS:
            assert httpx.post(url + path, json=SERIES).status_code == 200, path


def test_every_answer_is_the_same_under_any_hash_seed(app_db: Path) -> None:
    runs = []
    for seed in ("1", "2", "3"):
        with server(app_db, seed) as url:
            runs.append(answers(url))
            players = url + "/api/teams/alpha-esports/players?game_number=1&side=red"
            assert httpx.get(players).status_code == 422
    assert runs[0] == runs[1] == runs[2]


def test_the_password_guards_every_path_of_the_real_server(app_db: Path) -> None:
    with server(app_db, "0", password="sky") as url:  # noqa: S106
        for path in ["/", "/api/teams", "/openapi.json", "/docs"]:
            assert httpx.get(url + path).status_code == 401
        token = base64.b64encode(b"coach:sky").decode()
        r = httpx.get(url + "/api/teams", headers={"Authorization": f"Basic {token}"})
        assert r.status_code == 200


# the JSON the real server sends passes the same checks as the stored answers
def test_every_served_answer_passes_the_json_leak_checks(app_db: Path, known: Known) -> None:
    with server(app_db, "0") as url:
        served = answers(url)
    assert set(served) == {*GETS, *POSTS}
    for path, body in served.items():
        assert payload("served", path, body, known) == [], path
