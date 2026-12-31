"""Visitor side: leave a note, come back for the answer. No account needed."""
import secrets

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import RateLimit, sha256
from app.models.notes import NoteMessage, NoteThread
from app.schemas.notes import MessageOut, NoteCreated, NoteIn, VisitorThread
from app.services import live
from app.services.telegram import notify_new_note

router = APIRouter()

write_limit = RateLimit(per_client=6, overall=120, seconds=600)
read_limit = RateLimit(per_client=60, overall=3000, seconds=60)
# Notes in a row without an answer, per thread.
MAX_WAITING = 10
live_limit = RateLimit(per_client=30, overall=1200, seconds=60)
KEY_COOKIE = "note_key"


def _keep_key(response: Response, key: str) -> None:
    """A second copy of the visitor's key, for the page to read back.

    Safari empties localStorage after a week without a visit, but not cookies
    set by the server. The API itself never accepts the cookie, only the
    X-Note-Key header, so another site can't act through it.
    """
    response.set_cookie(
        KEY_COOKIE, key, max_age=365 * 24 * 3600, path="/",
        httponly=False, secure=True, samesite="strict",
    )


async def _find(db: AsyncSession, key: str | None, lock: bool = False) -> NoteThread:
    query = select(NoteThread).where(NoteThread.key_hash == sha256(key or ""))
    thread = (await db.execute(query.with_for_update() if lock else query)).scalar_one_or_none()
    if not thread:
        raise HTTPException(404, "not_found")
    return thread


async def load_messages(db: AsyncSession, thread_id: int) -> list[NoteMessage]:
    query = select(NoteMessage).where(NoteMessage.thread_id == thread_id).order_by(NoteMessage.id)
    return list((await db.execute(query)).scalars())


def to_out(message: NoteMessage) -> MessageOut:
    return MessageOut(sender=message.sender, body=message.body, created_at=message.created_at)


def last_owner_id(messages: list[NoteMessage]) -> int:
    return max((m.id for m in messages if m.sender == "owner"), default=0)


def _view(thread: NoteThread, messages: list[NoteMessage]) -> dict:
    return {
        "messages": [to_out(m) for m in messages],
        "unread": last_owner_id(messages) > thread.seen_message_id,
        "closed": thread.blocked,
    }


@router.post("", response_model=NoteCreated, status_code=201, dependencies=[Depends(write_limit)])
async def leave_note(
    note: NoteIn,
    response: Response,
    background: BackgroundTasks,
    x_note_key: str | None = Header(None),
    db: AsyncSession = Depends(get_db),
):
    response.headers["Cache-Control"] = "no-store"
    if note.website:
        raise HTTPException(400, "rejected")

    key = None
    if x_note_key:
        thread = await _find(db, x_note_key, lock=True)
        if thread.blocked:
            raise HTTPException(403, "closed")
        recent = await db.execute(
            select(NoteMessage.sender)
            .where(NoteMessage.thread_id == thread.id)
            .order_by(NoteMessage.id.desc())
            .limit(MAX_WAITING)
        )
        senders = list(recent.scalars())
        if len(senders) == MAX_WAITING and "owner" not in senders:
            raise HTTPException(429, "waiting")
        thread.archived = False
    else:
        key = secrets.token_urlsafe(24)
        thread = NoteThread(key_hash=sha256(key))
        db.add(thread)
        await db.flush()

    db.add(NoteMessage(thread_id=thread.id, sender="visitor", body=note.body))
    await db.commit()
    live.publish(live.OWNER, live.thread_topic(thread.id))
    _keep_key(response, key or x_note_key)
    background.add_task(notify_new_note, thread.id, note.body)
    return {**_view(thread, await load_messages(db, thread.id)), "key": key}


@router.get("", response_model=VisitorThread, dependencies=[Depends(read_limit)])
async def read_notes(
    response: Response,
    x_note_key: str | None = Header(None),
    db: AsyncSession = Depends(get_db),
):
    response.headers["Cache-Control"] = "no-store"
    thread = await _find(db, x_note_key)
    _keep_key(response, x_note_key)
    return _view(thread, await load_messages(db, thread.id))


@router.get("/live", dependencies=[Depends(live_limit)])
async def listen(
    request: Request,
    x_note_key: str | None = Header(None),
    # Given back before the stream starts, not when it ends.
    db: AsyncSession = Depends(get_db, scope="function"),
):
    thread = await _find(db, x_note_key)
    return live.stream(request, live.thread_topic(thread.id))


@router.post("/seen", status_code=204, dependencies=[Depends(read_limit)])
async def mark_seen(
    x_note_key: str | None = Header(None), db: AsyncSession = Depends(get_db)
):
    thread = await _find(db, x_note_key, lock=True)
    messages = await load_messages(db, thread.id)
    thread.seen_message_id = last_owner_id(messages)
    await db.commit()
    live.publish(live.OWNER)
