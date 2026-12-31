"""Tells open pages that something changed; they fetch it the usual way.

No note is ever sent down these streams. There is one API process, so memory is
enough to connect whoever changes something with whoever is waiting.
"""
import asyncio
import time
from collections import Counter

from fastapi import HTTPException, Request
from fastapi.responses import StreamingResponse

from app.core.security import client_ip

OWNER = "owner"
# Cloudflare drops a connection that says nothing for 100 seconds.
PING_SECONDS = 25
# Pages reconnect after this, so a signed-out device doesn't listen for ever.
LIFE_SECONDS = 600
PER_CLIENT = 6
# Visitors only: a crowd can never keep the owner out.
VISITORS = 300

_listeners: dict[str, set[asyncio.Event]] = {}
_open: Counter[tuple[bool, str]] = Counter()


def thread_topic(thread_id: int) -> str:
    return f"thread:{thread_id}"


def publish(*topics: str) -> None:
    for topic in topics:
        for changed in _listeners.get(topic, ()):
            changed.set()


def stream(request: Request, topic: str) -> StreamingResponse:
    owner = topic == OWNER
    who = (owner, client_ip(request))
    crowd = 0 if owner else sum(n for (is_owner, _), n in _open.items() if not is_owner)
    if _open[who] >= PER_CLIENT or crowd >= VISITORS:
        raise HTTPException(429, "too_many", headers={"Retry-After": "60"})

    async def events():
        changed = asyncio.Event()
        _open[who] += 1
        _listeners.setdefault(topic, set()).add(changed)
        try:
            # Sent at once, to catch up on anything missed while not connected.
            yield "data: changed\n\n"
            end = time.monotonic() + LIFE_SECONDS
            while (left := end - time.monotonic()) > 0:
                try:
                    await asyncio.wait_for(changed.wait(), min(PING_SECONDS, left))
                except TimeoutError:
                    yield ": ping\n\n"
                else:
                    changed.clear()
                    yield "data: changed\n\n"
        finally:
            _open[who] -= 1
            if not _open[who]:
                del _open[who]
            _listeners[topic].discard(changed)
            if not _listeners[topic]:
                del _listeners[topic]

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no"},
    )
