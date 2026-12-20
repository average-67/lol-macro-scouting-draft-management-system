import io
import json
import urllib.error
import urllib.request
from email.message import Message
from typing import TYPE_CHECKING, Any

from lol_draft.core.settings import CONTRACT
from lol_draft.mcp.server import ApiClient, Server
from lol_draft.mcp.tools import BY_NAME, TOOLS

if TYPE_CHECKING:
    import pytest


class FakeApi(ApiClient):
    def __init__(self) -> None:
        super().__init__("http://x")
        self.seen: list[tuple[str, dict[str, Any]]] = []
        self.answer: tuple[Any, bool] = ({"record": {"count": 1, "total": 2}}, True)

    def get(self, path: str, query: dict[str, Any]) -> tuple[Any, bool]:
        self.seen.append((path, query))
        return self.answer


def _call(server: Server, name: str, args: dict[str, Any]) -> dict[str, Any]:
    reply = server.handle(
        {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": {"name": name, "arguments": args},
        }
    )
    assert reply is not None
    return reply


def test_initialize_lists_tools_and_ignores_notifications() -> None:
    server = Server(FakeApi())
    init = server.handle({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
    assert init is not None
    assert init["result"]["capabilities"] == {"tools": {}}
    assert server.handle({"jsonrpc": "2.0", "method": "notifications/initialized"}) is None
    listed = server.handle({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    assert listed is not None
    assert [t["name"] for t in listed["result"]["tools"]] == [t.name for t in TOOLS]
    unknown = server.handle({"jsonrpc": "2.0", "id": 3, "method": "nope"})
    assert unknown is not None
    assert unknown["error"]["code"] == -32601


def test_a_call_is_one_get_with_the_team_in_the_path() -> None:
    api = FakeApi()
    reply = _call(Server(api), "get_history", {"team": "c9", "opponent": "tl", "patch": None})
    assert api.seen == [("/api/teams/c9/history", {"opponent": "tl"})]
    assert reply["result"]["isError"] is False
    assert json.loads(reply["result"]["content"][0]["text"])["record"]["total"] == 2


def test_an_api_error_is_a_tool_error_with_its_code() -> None:
    api = FakeApi()
    api.answer = ({"code": "team_not_found", "params": {"team": "x"}}, False)
    reply = _call(Server(api), "get_players", {"team": "x"})
    assert reply["result"]["isError"] is True
    assert json.loads(reply["result"]["content"][0]["text"])["code"] == "team_not_found"


def test_a_missing_required_argument_and_an_unknown_tool() -> None:
    server = Server(FakeApi())
    missing = _call(server, "get_matchup", {"team": "c9"})
    assert json.loads(missing["result"]["content"][0]["text"])["params"] == {
        "missing": ["opponent"]
    }
    assert _call(server, "nope", {})["error"]["code"] == -32602


def test_the_stdio_loop_answers_one_line_per_request() -> None:
    out = io.StringIO()
    lines = '{"jsonrpc":"2.0","id":1,"method":"ping"}\nnot json\n\n'
    Server(FakeApi()).serve(io.StringIO(lines), out)
    replies = [json.loads(line) for line in out.getvalue().splitlines()]
    assert replies[0]["result"] == {}
    assert replies[1]["error"]["code"] == -32700


# every tool is an endpoint of the contract and every property one of its query parameters
def test_every_tool_matches_the_contract() -> None:
    paths = json.loads(CONTRACT.read_text())["paths"]
    for tool in TOOLS:
        get = paths[tool.path]["get"]
        declared = {p["name"] for p in get.get("parameters", []) if p["in"] == "query"}
        assert set(tool.properties) - {"team", "series"} <= declared, tool.name
    assert len(BY_NAME) == len(TOOLS)


def test_get_presence_description_uses_plain_counts() -> None:
    description = BY_NAME["get_presence"].schema()["description"]

    assert isinstance(description, str)
    assert "plain game counts" in description
    assert "x of n" not in description
    assert "thin" not in description


class Page(io.BytesIO):
    status = 200


def _answer(monkeypatch: pytest.MonkeyPatch, status: int, body: bytes) -> None:
    def urlopen(*_: object, **__: object) -> Page:
        if status == 200:
            return Page(body)
        error = urllib.error.HTTPError("http://x", status, "bad", Message(), io.BytesIO(body))
        raise error

    monkeypatch.setattr(urllib.request, "urlopen", urlopen)


def test_a_non_json_error_body_is_the_status_and_a_short_text(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _answer(monkeypatch, 502, b"<html>\n<body>Bad   gateway</body></html>" + b"x" * 500)
    body, ok = ApiClient("http://x").get("/api/teams", {})
    assert ok is False
    assert body["code"] == "api_error"
    assert body["params"]["status"] == 502
    assert body["params"]["text"].startswith("<html> <body>Bad gateway")
    assert len(body["params"]["text"]) == 200


def test_a_non_json_success_body_is_a_tool_error(monkeypatch: pytest.MonkeyPatch) -> None:
    _answer(monkeypatch, 200, b"<html>login</html>")
    body, ok = ApiClient("http://x").get("/api/teams", {})
    assert (ok, body["params"]["status"]) == (False, 200)
