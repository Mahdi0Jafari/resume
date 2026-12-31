import logging

import httpx
import pytest

from app.core import security
from app.services import telegram
from tests.conftest import PASSWORD, client, sql

N, I = "/api/v1/notes", "/api/v1/admin"
TOKEN = "123456789:" + "A" * 35


def leave(c, body="سلام", key=None, **headers):
    if key:
        headers["X-Note-Key"] = key
    return c.post(N, json={"body": body}, headers=headers)


def test_note_answer_and_seen(visitor, me):
    created = leave(visitor, "  سلام مهدی  ")
    assert created.status_code == 201
    assert created.headers["cache-control"] == "no-store"
    key = created.json()["key"]
    assert created.json()["messages"][0]["body"] == "سلام مهدی"

    row = me.get(f"{I}/threads").json()["threads"][0]
    assert row["waiting"] and row["last"]["body"] == "سلام مهدی"

    answered = me.post(f"{I}/threads/{row['id']}/replies", json={"body": "مرسی"})
    assert answered.status_code == 201 and answered.json()["seen"] is False

    h = {"X-Note-Key": key}
    assert visitor.get(N, headers=h).json()["unread"] is True
    assert visitor.post(f"{N}/seen", headers=h).status_code == 204
    assert visitor.get(N, headers=h).json()["unread"] is False
    assert me.get(f"{I}/threads/{row['id']}").json()["seen"] is True

    again = leave(visitor, "باز هم سلام", key)
    assert again.json()["key"] is None and len(again.json()["messages"]) == 3
    assert len(me.get(f"{I}/threads").json()["threads"]) == 1


def test_key_is_not_stored_and_wrong_key_finds_nothing(visitor):
    key = leave(visitor).json()["key"]
    assert sql("SELECT key_hash FROM note_threads")[0][0] == security.sha256(key)
    assert visitor.get(N).status_code == 404
    assert visitor.get(N, headers={"X-Note-Key": "nope"}).status_code == 404
    assert leave(visitor, key="nope").status_code == 404


def test_key_cookie_is_kept_but_never_trusted(visitor):
    created = leave(visitor)
    key = created.json()["key"]
    cookie = created.headers["set-cookie"].lower()
    assert f"note_key={key}".lower() in cookie
    assert "secure" in cookie and "samesite=strict" in cookie and "max-age=31536000" in cookie
    # Reading renews it; the cookie alone opens nothing.
    assert "note_key=" in visitor.get(N, headers={"X-Note-Key": key}).headers["set-cookie"]
    assert visitor.get(N, headers={"Cookie": f"note_key={key}"}).status_code == 404
    assert "set-cookie" not in visitor.get(N, headers={"X-Note-Key": "nope"}).headers


@pytest.mark.parametrize("body", ["", "   ", "x" * 2001, "a\x00b"])
def test_bad_notes_are_refused(visitor, body):
    assert leave(visitor, body).status_code == 422


def test_honeypot(visitor):
    assert visitor.post(N, json={"body": "buy", "website": "http://x"}).status_code == 400
    assert sql("SELECT count(*) FROM note_threads")[0][0] == 0


def test_rate_limit_is_per_client_and_not_fooled_by_forged_hops(visitor):
    for i in range(6):
        assert leave(visitor, **{"X-Forwarded-For": f"9.9.9.{i}, 1.1.1.1"}).status_code == 201
    assert leave(visitor, **{"X-Forwarded-For": "8.8.8.8, 1.1.1.1"}).status_code == 429
    assert leave(visitor, **{"CF-Connecting-IP": "2.2.2.2"}).status_code == 201


def test_too_many_unanswered(visitor):
    key = leave(visitor, **{"CF-Connecting-IP": "ip0"}).json()["key"]
    codes = [leave(visitor, key=key, **{"CF-Connecting-IP": f"ip{i}"}).status_code for i in range(1, 11)]
    assert codes == [201] * 9 + [429]


def test_sign_in(me):
    c = client()
    assert c.post(f"{I}/session", json={"password": "wrong"}).status_code == 401
    res = c.post(f"{I}/session", json={"password": PASSWORD})
    cookie = res.headers["set-cookie"].lower()
    assert all(flag in cookie for flag in ("httponly", "secure", "samesite=strict"))
    stolen = c.cookies["admin_session"]
    assert stolen not in str(sql("SELECT token_hash FROM admin_sessions"))
    assert c.delete(f"{I}/session").status_code == 204
    # Signing out ends the session on the server, not only in this browser.
    assert client().get(f"{I}/threads", headers={"Cookie": f"admin_session={stolen}"}).status_code == 401


def test_sign_in_attempts_are_limited(me):
    c = client()
    codes = [c.post(f"{I}/session", json={"password": "x"}).status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]


def test_expired_session(me):
    sql("UPDATE admin_sessions SET expires_at = now() - interval '1 second'")
    assert me.get(f"{I}/threads").status_code == 401


def test_other_sites_cannot_act_as_owner(visitor, me):
    leave(visitor)
    evil = {"Origin": "https://evil.example"}
    assert me.delete(f"{I}/threads/1", headers=evil).status_code == 403
    assert me.patch(f"{I}/threads/1", json={"archived": True}, headers={"Origin": "https://mahdijafari.ir"}).status_code == 200


def test_archive_block_delete(visitor, me):
    key = leave(visitor).json()["key"]
    me.patch(f"{I}/threads/1", json={"archived": True})
    assert me.get(f"{I}/threads").json()["threads"] == []
    assert len(me.get(f"{I}/threads?view=archived").json()["threads"]) == 1
    leave(visitor, "دوباره", key)
    assert len(me.get(f"{I}/threads").json()["threads"]) == 1

    me.patch(f"{I}/threads/1", json={"blocked": True})
    assert leave(visitor, "x", key).status_code == 403
    assert visitor.get(N, headers={"X-Note-Key": key}).json()["closed"] is True

    assert me.delete(f"{I}/threads/1").status_code == 204
    assert sql("SELECT count(*) FROM note_messages")[0][0] == 0
    assert visitor.get(N, headers={"X-Note-Key": key}).status_code == 404


def test_paging(me):
    sql("INSERT INTO note_threads (key_hash, created_at, archived, blocked, seen_message_id) SELECT i::text, now(), false, false, 0 FROM generate_series(1, 55) i")
    sql("INSERT INTO note_messages (thread_id, sender, body, created_at) SELECT id, 'visitor', 'x', now() FROM note_threads ORDER BY id")
    first = me.get(f"{I}/threads").json()
    rest = me.get(f"{I}/threads?before={first['next_before']}").json()
    ids = [t["id"] for t in first["threads"] + rest["threads"]]
    assert len(first["threads"]) == 50 and sorted(ids) == list(range(1, 56)) and rest["next_before"] is None


@pytest.fixture
def bot(monkeypatch):
    state = {"sent": [], "updates": [], "username": "my_bot", "fail": None}

    async def call(token, method, **params):
        if state["fail"]:
            raise telegram.TelegramError(state["fail"])
        if method == "getMe":
            return {"username": state["username"]}
        if method == "getUpdates":
            return state["updates"]
        state["sent"].append(params)

    monkeypatch.setattr(telegram, "call", call)
    return state


def connect(me, bot):
    assert me.put(f"{I}/telegram", json={"token": TOKEN}).status_code == 200
    url = me.post(f"{I}/telegram/link").json()["url"]
    code = url.split("start=")[1]
    chat = {"id": 42, "type": "private", "first_name": "Mahdi"}
    bot["updates"] = [{"message": {"text": f"/start {code}", "chat": chat}}]
    return me.post(f"{I}/telegram/link/check").json()


def test_telegram(visitor, me, bot):
    assert me.get(f"{I}/telegram").json()["configured"] is False
    assert me.put(f"{I}/telegram", json={"token": "junk"}).status_code == 422
    saved = me.put(f"{I}/telegram", json={"token": TOKEN})
    assert TOKEN not in saved.text and TOKEN not in me.get(f"{I}/telegram").text
    assert TOKEN not in sql("SELECT token_encrypted FROM telegram_settings")[0][0]

    # A stranger's plain /start must not connect them.
    me.post(f"{I}/telegram/link")
    bot["updates"] = [{"message": {"text": "/start", "chat": {"id": 666, "type": "private"}}}]
    assert me.post(f"{I}/telegram/link/check").json()["connected"] is False
    assert connect(me, bot)["connected"] is True

    leave(visitor, "راز")
    assert bot["sent"][-1]["chat_id"] == 42 and "راز" not in bot["sent"][-1]["text"]
    assert bot["sent"][-1]["reply_markup"]["inline_keyboard"][0][0]["url"].endswith("/admin/notes/1")
    me.patch(f"{I}/telegram", json={"include_text": True})
    leave(visitor, "راز")
    assert "راز" in bot["sent"][-1]["text"]
    me.patch(f"{I}/telegram", json={"enabled": False})
    count = len(bot["sent"])
    leave(visitor)
    assert len(bot["sent"]) == count
    assert me.post(f"{I}/telegram/test").status_code == 204 and len(bot["sent"]) == count + 1

    # Another bot has to be connected again; removing forgets everything.
    bot["username"] = "other_bot"
    assert me.put(f"{I}/telegram", json={"token": TOKEN}).json()["connected"] is False
    assert me.delete(f"{I}/telegram").status_code == 204
    assert me.get(f"{I}/telegram").json()["configured"] is False


def test_telegram_down_never_hurts_the_visitor(visitor, me, bot):
    connect(me, bot)
    bot["fail"] = "unreachable"
    assert leave(visitor).status_code == 201
    assert me.post(f"{I}/telegram/test").json()["detail"] == "unreachable"


def test_changed_admin_token_asks_for_bot_token_again(me, bot, monkeypatch):
    connect(me, bot)
    monkeypatch.setattr(security.settings, "ADMIN_TOKEN", "another")
    assert me.get(f"{I}/telegram").json()["needs_token"] is True


def test_token_never_reaches_logs_or_errors(monkeypatch, caplog):
    import asyncio

    real = httpx.AsyncClient

    def broken(request):
        raise httpx.ConnectError(f"no route to {request.url}")

    monkeypatch.setattr(telegram.httpx, "AsyncClient", lambda **k: real(transport=httpx.MockTransport(broken)))
    caplog.set_level(logging.INFO)
    with pytest.raises(telegram.TelegramError) as error:
        asyncio.run(telegram.call(TOKEN, "getMe"))
    assert error.value.code == "unreachable" and TOKEN not in str(error.value)
    monkeypatch.setattr(telegram.httpx, "AsyncClient", lambda **k: real(transport=httpx.MockTransport(lambda r: httpx.Response(200, json={"ok": True, "result": 1}))))
    asyncio.run(telegram.call(TOKEN, "getMe"))
    assert TOKEN not in caplog.text
