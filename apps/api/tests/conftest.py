"""Needs an empty, migrated Postgres:

    TEST_DATABASE_URL=postgresql+asyncpg://... pytest
"""
import os

import pytest

TEST_DB = os.environ.get("TEST_DATABASE_URL")
if not TEST_DB:
    pytest.exit("Set TEST_DATABASE_URL to a throwaway database.", returncode=2)
os.environ["DATABASE_URL"] = TEST_DB
os.environ["ADMIN_TOKEN"] = "test-admin-token"

import asyncio  # noqa: E402

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402
from sqlalchemy.ext.asyncio import create_async_engine  # noqa: E402
from sqlalchemy.pool import NullPool  # noqa: E402

from app.api import endpoints, notes  # noqa: E402
from app.api.admin import auth  # noqa: E402
from app.core.database import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402

engine = create_async_engine(TEST_DB, poolclass=NullPool)
SessionLocal.configure(bind=engine)


def sql(query: str, **params):
    async def run():
        async with engine.begin() as connection:
            result = await connection.execute(text(query), params)
            return result.all() if result.returns_rows else None

    return asyncio.run(run())


@pytest.fixture(autouse=True)
def clean():
    sql(
        "TRUNCATE note_threads, note_messages, admin_sessions, admin_password, telegram_settings,"
        " site_settings, github_stats RESTART IDENTITY"
    )
    for limit in (notes.write_limit, notes.read_limit, notes.live_limit, auth.login_limit, endpoints.chat_limit, endpoints.public_limit):
        limit.reset()


def client():
    # No `with`: skips the startup GitHub sync.
    return TestClient(app, base_url="https://testserver")


PASSWORD = "یه رمز بلند برای تست"


@pytest.fixture
def visitor():
    return client()


@pytest.fixture
def me():
    c = client()
    assert c.put("/api/v1/admin/password", json={"password": PASSWORD}).status_code == 204
    auth.login_limit.reset()
    return c
