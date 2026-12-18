# GRID's Riot Games Open Access API: GraphQL over HTTPS with a personal key (`x-api-key`).
# The key never leaves this module: no log line, error or file carries it (terms 3.3).

import json
import os
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import Any

type Json = dict[str, Any]

CENTRAL = "https://api-op.grid.gg/central-data/graphql"
STATE = "https://api-op.grid.gg/live-data-feed/series-state/graphql"
KEY_VAR = "LOL_DRAFT_KEY"  # each developer's own key: one account per person (terms 2.5)
REGISTER = "https://riot.grid.gg/register"
# requests a minute, under GRID's limits (Central Data 20, Series State 180)
PER_MINUTE = {CENTRAL: 18, STATE: 170}
RETRIES = 5
RETRY_CODES = frozenset({429, 500, 502, 503, 504})
DEPTH = 8  # nesting levels a generated selection reaches: a VALORANT round is at about 5

INTROSPECT = """
query {
  __schema {
    queryType { name }
    types {
      name kind
      fields { name args { type { kind } } type { ...T } }
      possibleTypes { name }
    }
  }
}
fragment T on __Type { kind name ofType { kind name ofType { kind name ofType { kind name } } } }
"""


class OpenAccessError(RuntimeError):
    pass


def _named(t: Json) -> tuple[str, str]:
    while t.get("ofType"):
        t = t["ofType"]
    return t["name"], t["kind"]


@dataclass(frozen=True, slots=True)
class Schema:
    types: dict[str, Json]
    root: str

    @classmethod
    def of(cls, introspection: Json) -> Schema:
        s = introspection["__schema"]
        return cls({t["name"]: t for t in s["types"]}, s["queryType"]["name"])

    # the type a field of `owner` returns (the query root by default)
    def child(self, field_name: str, owner: str | None = None) -> str:
        for f in self.types[owner or self.root]["fields"] or []:
            if f["name"] == field_name:
                return _named(f["type"])[0]
        msg = f"the API has no field {field_name} on {owner or self.root}"
        raise OpenAccessError(msg)

    # Every field a request can take without arguments, `depth` levels deep: the whole record,
    # whatever GRID adds later. An interface also selects each implementation's own fields.
    def selection(self, name: str, depth: int = DEPTH) -> str:
        t = self.types[name]
        parts = ["__typename"] if t.get("possibleTypes") else []
        for f in t.get("fields") or []:
            if any(a["type"]["kind"] == "NON_NULL" for a in f["args"]):
                continue
            inner, kind = _named(f["type"])
            if kind in {"SCALAR", "ENUM"}:
                parts.append(f["name"])
            elif depth > 1 and (sub := self.selection(inner, depth - 1)):
                parts.append(f"{f['name']} {{ {sub} }}")
        parts.extend(
            f"... on {p['name']} {{ {sub} }}"
            for p in t.get("possibleTypes") or []
            if (sub := self.selection(p["name"], depth))
        )
        return " ".join(parts)


@dataclass
class Client:
    key: str = field(repr=False)
    last: dict[str, float] = field(default_factory=dict)

    @classmethod
    def from_env(cls) -> Client:
        key = os.environ.get(KEY_VAR)
        if not key:
            msg = f"{KEY_VAR} is not set: register at {REGISTER} and export your own key"
            raise OpenAccessError(msg)
        return cls(key)

    def query(self, url: str, text: str) -> Json:
        body = json.dumps({"query": text}).encode()
        headers = {"Content-Type": "application/json", "x-api-key": self.key}
        for attempt in range(RETRIES):
            self._wait(url)
            request = urllib.request.Request(url, body, headers)  # noqa: S310 (fixed https URLs)
            try:
                with urllib.request.urlopen(request, timeout=60) as r:  # noqa: S310
                    out: Json = json.load(r)
            except urllib.error.HTTPError as e:
                if e.code not in RETRY_CODES or attempt == RETRIES - 1:
                    msg = f"{url}: HTTP {e.code}"
                    raise OpenAccessError(msg) from None
            except (urllib.error.URLError, TimeoutError) as e:
                if attempt == RETRIES - 1:
                    msg = f"{url}: {e}"
                    raise OpenAccessError(msg) from None
            else:
                if out.get("errors") and not out.get("data"):
                    msg = f"{url}: {out['errors'][0].get('message')}"
                    raise OpenAccessError(msg)
                return out
            time.sleep(5 * 2**attempt)
        msg = f"{url}: no answer after {RETRIES} tries"
        raise OpenAccessError(msg)

    def schema(self, url: str) -> Json:
        return self.query(url, INTROSPECT)["data"]

    def _wait(self, url: str) -> None:
        gap = 60 / PER_MINUTE[url]
        time.sleep(max(0.0, self.last.get(url, -gap) + gap - time.monotonic()))
        self.last[url] = time.monotonic()
