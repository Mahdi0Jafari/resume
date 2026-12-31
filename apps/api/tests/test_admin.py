import asyncio

import httpx
from fastapi.routing import APIRoute

from app.api import admin
from app.api.admin import studio
from app.services import github_sync
from tests.conftest import PASSWORD, client, sql
from tests.test_notes import I, N, leave

LANDING = {
    "lines": [{"text": "  سلام  ", "mood": "hello"}, {"text": "Bye", "mood": "think"}],
    "reply_time": "a week",
}


PUBLIC = {("POST", "/session"), ("GET", "/password"), ("PUT", "/password")}


def test_every_section_is_private(visitor):
    """Walks the real routes, so a new section can't be left open by mistake."""
    routes = [r for r in admin.router.routes if isinstance(r, APIRoute)]
    checked = 0
    for route in routes:
        for method in route.methods:
            if (method, route.path) in PUBLIC:
                continue
            path = route.path.format(thread_id=1, device_id=1)
            res = visitor.request(method, I + path)
            assert res.status_code == 401, f"{method} {path}"
            checked += 1
    assert checked > 20


def test_old_open_doors_are_gone(visitor):
    assert visitor.post("/api/v1/github/sync").status_code == 404
    token = {"X-Admin-Token": "test-admin-token"}
    assert visitor.patch("/api/v1/admin/settings", json={}, headers=token).status_code == 404


def test_private_answers_are_not_cached(me):
    assert me.get(f"{I}/overview").headers["cache-control"] == "no-store"


def test_views_and_search(visitor, me):
    leave(visitor, "درباره‌ی معماری")
    leave(visitor, "100% خوب")
    leave(visitor, "سلام")
    ids = lambda query: [t["id"] for t in me.get(f"{I}/threads{query}").json()["threads"]]  # noqa: E731

    assert ids("") == [3, 2, 1]
    me.post(f"{I}/threads/1/replies", json={"body": "جواب"})
    assert ids("?view=waiting") == [3, 2] and ids("?view=answered") == [1]
    # Closing a conversation means it no longer waits.
    me.patch(f"{I}/threads/2", json={"blocked": True})
    assert ids("?view=waiting") == [3] and set(ids("?view=answered")) == {1, 2}
    me.patch(f"{I}/threads/3", json={"archived": True})
    assert ids("?view=waiting") == [] and ids("?view=archived") == [3]
    # Search covers older messages and every view; % is just a character.
    assert ids("?q=معماری") == [1] and ids("?q=سلام") == [3] and ids("?q=%25") == [2]
    assert me.get(f"{I}/threads?view=nope").status_code == 422


def test_overview(visitor, me):
    empty = me.get(f"{I}/overview").json()
    assert empty["waiting"] == 0 and empty["next"] == [] and empty["projects_synced_at"] is None
    for i in range(7):
        leave(visitor, f"n{i}", **{"CF-Connecting-IP": f"ip{i}"})
    me.post(f"{I}/threads/1/replies", json={"body": "ok"})
    sql("UPDATE note_messages SET created_at = now() - interval '8 days' WHERE thread_id = 2")
    sql("INSERT INTO github_stats (repo_name, stars, last_updated) VALUES ('a', 1, '2026-08-12 10:00')")
    data = me.get(f"{I}/overview").json()
    assert (data["waiting"], data["total"], data["this_week"]) == (6, 7, 6)
    assert [t["id"] for t in data["next"]] == [7, 6, 5, 4, 3]
    assert data["projects"] == 1 and data["projects_synced_at"] == "2026-08-12T10:00:00Z"


def test_devices(me):
    phone = client()
    agent = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile Safari/604.1"
    phone.post(f"{I}/session", json={"password": PASSWORD}, headers={"User-Agent": agent})
    devices = me.get(f"{I}/devices").json()
    other = next(d for d in devices if not d["current"])
    assert len(devices) == 2 and other["name"] == "Safari · iPhone"
    assert "token" not in str(devices)
    assert me.delete(f"{I}/devices/{other['id']}").status_code == 204
    assert phone.get(f"{I}/overview").status_code == 401 and me.get(f"{I}/overview").status_code == 200


def test_landing(visitor, me):
    public = "/api/v1/site/landing"
    assert visitor.get(public).json() is None
    assert me.put(f"{I}/landing", json=LANDING).status_code == 200
    shown = visitor.get(public).json()
    assert shown["lines"][0] == {"text": "سلام", "mood": "hello"} and shown["reply_time"] == "a week"
    for broken in (
        {**LANDING, "lines": []},
        {**LANDING, "lines": LANDING["lines"] * 4},
        {**LANDING, "lines": [{"text": " ", "mood": "hello"}]},
        {**LANDING, "lines": [{"text": "x", "mood": "angry"}]},
        {**LANDING, "reply_time": ""},
    ):
        assert me.put(f"{I}/landing", json=broken).status_code == 422
    # A value this version can't read must not break the page.
    sql("UPDATE site_settings SET value = '{\"lines\": 3}' WHERE key = 'landing'")
    assert visitor.get(public).json() is None
    me.delete(f"{I}/landing")
    assert sql("SELECT count(*) FROM site_settings")[0][0] == 0


def test_studio(me, monkeypatch):
    async def ok(db):
        return {"status": "success", "synced": 1}

    async def down(db):
        return {"error": "Network error"}

    async def crash(db):
        raise RuntimeError

    for sync, failed in ((down, True), (ok, False), (crash, True), (ok, False)):
        monkeypatch.setattr(studio, "sync_github_projects", sync)
        assert me.post(f"{I}/studio/sync").status_code == 202
        state = me.get(f"{I}/studio").json()
        assert state["syncing"] is False and state["failed"] is failed

    assert me.put(f"{I}/studio/bio", json={"bio": " من "}).status_code == 204
    assert me.put(f"{I}/studio/bio", json={"bio": "دوباره"}).status_code == 204
    assert me.get(f"{I}/studio").json()["bio"] == "دوباره"
    assert me.put(f"{I}/studio/bio", json={"bio": ""}).status_code == 422


def test_expired_github_token_does_not_stop_the_sync(monkeypatch):
    seen = []

    def github(request):
        seen.append(request.headers.get("Authorization"))
        return httpx.Response(401 if seen[-1] else 200, json=[])

    class Db:
        async def commit(self):
            pass

    real = httpx.AsyncClient
    monkeypatch.setattr(github_sync.settings, "GITHUB_TOKEN", "expired")
    monkeypatch.setattr(
        github_sync.httpx, "AsyncClient", lambda **k: real(transport=httpx.MockTransport(github))
    )
    assert asyncio.run(github_sync.sync_github_projects(Db()))["status"] == "success"
    assert seen == ["Bearer expired", None]
