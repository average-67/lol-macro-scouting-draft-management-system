import json
import subprocess
import sys
from typing import TYPE_CHECKING

from support.server import server

if TYPE_CHECKING:
    from pathlib import Path


# the real `lol-draft mcp` in its own process, over the real server
def test_the_mcp_server_answers_over_stdio(app_db: Path) -> None:
    calls = [
        {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}},
        {"jsonrpc": "2.0", "method": "notifications/initialized"},
        {"jsonrpc": "2.0", "id": 2, "method": "tools/list"},
        {
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {"name": "get_history", "arguments": {"team": "alpha-esports"}},
        },
    ]
    with server(app_db, "0") as url:
        command = [sys.executable, "-c", "from lol_draft.cli import main; main()"]
        done = subprocess.run(  # noqa: S603
            [*command, "mcp", "--api", url],
            input="\n".join(json.dumps(c) for c in calls) + "\n",
            capture_output=True,
            text=True,
            check=True,
            timeout=60,
        )
    replies = [json.loads(line) for line in done.stdout.splitlines()]
    assert [r["id"] for r in replies] == [1, 2, 3]
    body = json.loads(replies[2]["result"]["content"][0]["text"])
    assert replies[2]["result"]["isError"] is False
    assert body["record"]["total"] == 24
