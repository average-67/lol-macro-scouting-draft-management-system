from types import SimpleNamespace
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import update

from lol_draft.dao import tables as t
from lol_draft.dao.store import connect
from lol_draft.services.live import dataset as live
from lol_draft.services.live.dataset import Dataset
from support.client import client_of, live_of
from support.world import two_team_league

if TYPE_CHECKING:
    from fastapi.testclient import TestClient
    from sqlalchemy import Executable

    from conftest import Save


def _write(url: str, *statements: Executable) -> None:
    engine = connect(url, read_only=False)
    with engine.begin() as db:
        for statement in statements:
            db.execute(statement)
    engine.dispose()


def _names(client: TestClient) -> list[str]:
    return [team["name"] for team in client.get("/api/teams").json()]


def _renamed() -> Executable:
    return update(t.teams).where(t.teams.c.team == "beta").values(name="Gamma")


def test_a_new_load_is_read_and_drops_the_kept_answers(save: Save) -> None:
    url = save(two_team_league())
    client = client_of(url)
    data = live_of(client)
    assert _names(client) == ["Alpha Esports", "Beta"]

    _write(url, _renamed())
    assert data.refresh() is False
    assert _names(client) == ["Alpha Esports", "Beta"]

    _write(url, update(t.versions).values(load=2))
    assert data.refresh() is True
    assert _names(client) == ["Alpha Esports", "Gamma"]


def test_a_load_that_cannot_be_read_keeps_the_last_data(
    save: Save, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    url = save(two_team_league())
    client = client_of(url)
    data = live_of(client)
    before = data.current
    _write(url, _renamed(), update(t.versions).values(load=2))

    def unreadable(*_: object) -> None:
        msg = "unreadable"
        raise ValueError(msg)

    monkeypatch.setattr(Dataset, "load", unreadable)
    with pytest.raises(ValueError, match="unreadable"):
        data.refresh()

    class Stop(BaseException):
        pass

    waits = iter([None])

    def sleep(_: float) -> None:
        if next(waits, Stop) is Stop:
            raise Stop

    monkeypatch.setattr(live, "time", SimpleNamespace(sleep=sleep, perf_counter=lambda: 0.0))
    with pytest.raises(Stop):
        data._watch()  # noqa: SLF001

    assert "the last data stays" in caplog.text
    assert data.current is before
    assert _names(client) == ["Alpha Esports", "Beta"]
    assert client.get("/api/teams/beta/players").status_code == 200


def test_an_evaluation_of_another_version_leaves_the_accuracy_empty(save: Save) -> None:
    url = save(two_team_league())
    broken = t.evaluations.insert().values(id=1, result={"rows": "bad"})
    _write(url, broken, update(t.versions).values(evaluation=1))

    found = client_of(url).get("/api/accuracy")

    assert (found.status_code, found.json()["rows"]) == (200, [])
