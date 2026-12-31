import pytest

from app.api import endpoints
from tests.test_notes import N

CHAT = "/api/v1/chat"


@pytest.fixture
def answers(monkeypatch):
    calls = []

    async def docs(message, db):
        return []

    async def answer(message, context, history, db=None):
        calls.append(history)
        return "hi"

    monkeypatch.setattr(endpoints, "search_similar_docs", docs)
    monkeypatch.setattr(endpoints, "generate_answer", answer)
    return calls


def ask(c, message="hi", history=None, **headers):
    return c.post(CHAT, json={"message": message, "history": history}, headers=headers).status_code


def test_chat_limit_is_not_fooled_by_forged_hops(visitor, answers):
    codes = [ask(visitor, **{"X-Forwarded-For": f"9.9.9.{i}, 1.1.1.1"}) for i in range(6)]
    assert codes == [200] * 5 + [429] and len(answers) == 5


def test_chat_has_a_ceiling_for_everyone_together(visitor, answers):
    codes = [ask(visitor, **{"CF-Connecting-IP": f"ip{i}"}) for i in range(31)]
    assert codes == [200] * 30 + [429]


def test_chat_input_is_bounded(visitor, answers):
    turn = {"role": "user", "content": "x"}
    assert ask(visitor, history=[turn] * 10) == 200 and answers == [[turn] * 10]
    assert ask(visitor, "x" * 2001) == 422
    assert ask(visitor, history=[turn] * 21) == 422
    assert ask(visitor, history=[{"role": "user"}]) == 422


def test_big_bodies_are_refused(visitor):
    assert visitor.post(N, content=b"x" * 200_000).status_code == 413
    pieces = lambda n: iter([b'{"body": "'] + [b"x" * 1000] * n + [b'"}'])  # noqa: E731
    headers = {"Content-Type": "application/json"}
    assert visitor.post(N, content=pieces(1), headers=headers).status_code == 201
    assert visitor.post(N, content=pieces(200), headers=headers).status_code == 400
