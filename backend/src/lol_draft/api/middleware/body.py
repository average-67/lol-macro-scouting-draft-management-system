from __future__ import annotations

from collections import deque
from contextlib import suppress
from typing import TYPE_CHECKING

from lol_draft.api.middleware.errors import error_response
from lol_draft.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from starlette.types import ASGIApp, Message, Receive, Scope, Send

MAX_BODY_BYTES = 65_536


class BodyLimit:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = dict(scope["headers"])
        length = self._content_length(headers.get(b"content-length"))
        if length > MAX_BODY_BYTES:
            await self._too_large(scope, receive, send)
            return
        if not self._has_body(scope, headers, length):
            await self.app(scope, receive, send)
            return

        messages = await self._read(scope, receive, send)
        if messages is None:
            return

        async def replay() -> Message:
            if messages:
                return messages.popleft()
            return await receive()

        await self.app(scope, replay, send)

    @staticmethod
    def _content_length(value: bytes | None) -> int:
        if value is None:
            return 0
        with suppress(ValueError):
            return int(value)
        return 0

    @staticmethod
    def _has_body(scope: Scope, headers: dict[bytes, bytes], length: int) -> bool:
        return (
            scope["method"] not in {"GET", "HEAD", "OPTIONS"}
            or length > 0
            or b"transfer-encoding" in headers
        )

    async def _read(self, scope: Scope, receive: Receive, send: Send) -> deque[Message] | None:
        messages: deque[Message] = deque()
        size = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return None
            size += len(message.get("body", b""))
            if size > MAX_BODY_BYTES:
                await self._too_large(scope, receive, send)
                return None
            messages.append(message)
            if not message.get("more_body", False):
                return messages

    @staticmethod
    async def _too_large(scope: Scope, receive: Receive, send: Send) -> None:
        response = error_response(ErrorCode.invalid_request, 413, {"max_bytes": MAX_BODY_BYTES})
        await response(scope, receive, send)
