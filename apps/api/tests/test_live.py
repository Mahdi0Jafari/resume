"""The live line says that something changed, and nothing else."""
import asyncio

import pytest

from app.services import live

from .conftest import client


@pytest.fixture(autouse=True)
def short(monkeypatch):
    # The test client only returns once a stream ends.
    monkeypatch.setattr(live, "LIFE_SECONDS", 0.2)


def topics(monkeypatch):
    seen = []
    monkeypatch.setattr(live, "publish", lambda *t: seen.extend(t))
    return seen


def test_only_the_key_holder_and_the_owner_can_listen(visitor, me):
    key = visitor.post("/api/v1/notes", json={"body": "secret words"}).json()["key"]
    mine = visitor.get("/api/v1/notes/live", headers={"X-Note-Key": key})
    owners = me.get("/api/v1/admin/live")
    for res in (mine, owners):
        assert res.status_code == 200
        assert res.headers["content-type"].startswith("text/event-stream")
        assert res.text.startswith("data: changed\n\n")
        assert "secret" not in res.text
    assert client().get("/api/v1/admin/live").status_code == 401
    assert visitor.get("/api/v1/notes/live", headers={"X-Note-Key": "x" * 32}).status_code == 404
    assert not live._open and not live._listeners


def test_each_change_is_announced_to_the_right_people(visitor, me, monkeypatch):
    seen = topics(monkeypatch)
    key = visitor.post("/api/v1/notes", json={"body": "hi"}).json()["key"]
    assert seen == ["owner", "thread:1"]
    for change in (
        lambda: me.post("/api/v1/admin/threads/1/replies", json={"body": "hello"}),
        lambda: me.patch("/api/v1/admin/threads/1", json={"archived": True}),
        lambda: me.delete("/api/v1/admin/threads/1"),
    ):
        seen.clear()
        assert change().is_success
        assert seen == ["thread:1", "owner"]


def test_a_change_reaches_an_open_line():
    class Caller:
        headers = {}
        client = None

    async def run():
        events = live.stream(Caller(), "thread:7").body_iterator
        await anext(events)
        waiting = asyncio.ensure_future(anext(events))
        await asyncio.sleep(0)
        live.publish("thread:8")
        await asyncio.sleep(0.02)
        assert not waiting.done()
        live.publish("thread:7")
        assert await asyncio.wait_for(waiting, 0.1) == "data: changed\n\n"
        await events.aclose()

    asyncio.run(run())
    assert not live._open and not live._listeners


def test_one_visitor_cannot_hold_every_line(visitor, monkeypatch):
    key = visitor.post("/api/v1/notes", json={"body": "hi"}).json()["key"]
    monkeypatch.setitem(live._open, (False, "testclient"), live.PER_CLIENT)
    assert visitor.get("/api/v1/notes/live", headers={"X-Note-Key": key}).status_code == 429
