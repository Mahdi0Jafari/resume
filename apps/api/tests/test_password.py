import asyncio
import unicodedata

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from scripts.reset_password import reset
from tests.conftest import PASSWORD, client, sql
from tests.test_notes import I

def setup(c, password=PASSWORD):
    return c.put(f"{I}/password", json={"password": password})


def test_first_password():
    c = client()
    assert c.get(f"{I}/password").json() == {"is_set": False}
    assert c.post(f"{I}/session", json={"password": PASSWORD}).status_code == 409
    assert setup(c).status_code == 204
    assert c.get(f"{I}/overview").status_code == 200
    assert c.get(f"{I}/password").json() == {"is_set": True}
    assert PASSWORD not in sql("SELECT hash FROM admin_password")[0][0]


def test_only_the_first_password_counts(me):
    stranger = client()
    assert setup(stranger, "a stranger's password").json()["detail"] == "already_set"
    assert stranger.get(f"{I}/overview").status_code == 401
    assert me.get(f"{I}/overview").status_code == 200
    assert client().post(f"{I}/session", json={"password": PASSWORD}).status_code == 204


def test_two_at_the_same_moment(me, monkeypatch):
    """The second one passes the first check, and is stopped by the database."""
    async def nothing(self, model, key):
        return None

    monkeypatch.setattr(AsyncSession, "get", nothing)
    assert setup(client(), "a stranger's password").status_code == 409


def test_reset_on_the_server(me):
    asyncio.run(reset())
    assert me.get(f"{I}/overview").status_code == 401
    assert setup(client(), "another long one").status_code == 204


def test_change_password(me):
    other = client()
    other.post(f"{I}/session", json={"password": PASSWORD})
    change = lambda current, new: me.post(f"{I}/password", json={"current": current, "password": new})  # noqa: E731
    assert change("wrong", "another long one").status_code == 403
    assert other.get(f"{I}/overview").status_code == 200
    assert change(PASSWORD, "another long one").status_code == 204
    assert me.get(f"{I}/overview").status_code == 200 and other.get(f"{I}/overview").status_code == 401


@pytest.mark.parametrize("password", ["x" * 7, "x" * 129])
def test_password_length(password):
    assert setup(client(), password=password).status_code == 422
    assert setup(client(), password="x" * 8).status_code == 204


@pytest.mark.parametrize("key", security.PLACEHOLDER_KEYS)
def test_bot_token_is_not_stored_under_a_public_key(me, monkeypatch, key):
    monkeypatch.setattr(security.settings, "ADMIN_TOKEN", key)
    assert me.put(f"{I}/telegram", json={"token": "1"}).status_code == 503


def test_other_sites_cannot_set_it():
    evil = {"Origin": "https://evil.example"}
    assert client().put(f"{I}/password", json={"password": PASSWORD}, headers=evil).status_code == 403


def test_same_letters_from_another_keyboard(me):
    typed = unicodedata.normalize("NFD", "é" * 12)
    assert me.post(f"{I}/password", json={"current": PASSWORD, "password": "é" * 12}).status_code == 204
    assert client().post(f"{I}/session", json={"password": typed}).status_code == 204
