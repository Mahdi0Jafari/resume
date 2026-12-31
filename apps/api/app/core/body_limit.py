"""Refuses big request bodies before anything reads them into memory."""
from starlette.responses import JSONResponse

MAX_BYTES = 128 * 1024


class BodyLimit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        length = headers.get(b"content-length", b"0")
        if not length.isdigit() or int(length) > MAX_BYTES:
            return await JSONResponse({"detail": "too_large"}, 413)(scope, receive, send)

        # A body sent in pieces doesn't say its length first, so count along.
        seen = 0

        async def counted():
            nonlocal seen
            message = await receive()
            seen += len(message.get("body", b""))
            return message if seen <= MAX_BYTES else {"type": "http.disconnect"}

        await self.app(scope, counted, send)
