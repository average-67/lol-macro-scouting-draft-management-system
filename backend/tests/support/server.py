# the real `lol-draft serve` in a subprocess, for the e2e tier
import os
import socket
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from typing import TYPE_CHECKING, Any

import httpx2 as httpx
import pytest

from support.urls import GETS, POSTS, SERIES

if TYPE_CHECKING:
    from collections.abc import Generator

CONTRACT = Path(__file__).parents[3] / "contract" / "openapi.json"
STARTUP_S = 60


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@contextmanager
def server(app_db: Path, seed: str, password: str | None = None) -> Generator[str]:
    port = _free_port()
    env = {**os.environ, "PYTHONHASHSEED": seed}
    for name in ("LOL_DRAFT_PASSWORD", "LOL_DRAFT_APP_DB", "LOL_DRAFT_RATE_LIMIT"):
        env.pop(name, None)
    if password:
        env["LOL_DRAFT_PASSWORD"] = password
    command = [sys.executable, "-c", "from lol_draft.cli import main; main()"]
    args = ["serve", "--data", str(app_db), "--port", str(port)]
    process = subprocess.Popen([*command, *args], env=env)  # noqa: S603
    url = f"http://127.0.0.1:{port}"
    try:
        deadline = time.monotonic() + STARTUP_S
        while time.monotonic() < deadline:
            try:
                httpx.get(url + "/api/health", timeout=1)
                break
            except httpx.TransportError:
                time.sleep(0.2)
        else:
            pytest.fail("server did not start")
        yield url
    finally:
        process.terminate()
        process.wait(timeout=10)


def answers(url: str, gets: list[str] = GETS) -> dict[str, Any]:
    out: dict[str, Any] = {}
    with httpx.Client(base_url=url, timeout=30) as client:
        for path in gets:
            r = client.get(path)
            assert r.status_code == 200, (path, r.text)
            out[path] = r.json()
        for path in POSTS:
            r = client.post(path, json=SERIES)
            assert r.status_code == 200, (path, r.text)
            out[path] = r.json()
    return out
