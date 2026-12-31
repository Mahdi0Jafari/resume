"""Reading and answering visitors' notes."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, delete, func, not_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.notes import last_owner_id, load_messages, to_out
from app.core.database import get_db
from app.models.notes import NoteMessage, NoteThread
from app.schemas.admin import OwnerThread, ReplyIn, ThreadPage, ThreadPatch, ThreadSummary
from app.services import live

PAGE = 50

router = APIRouter()


async def _thread(db: AsyncSession, thread_id: int) -> NoteThread:
    thread = await db.get(NoteThread, thread_id)
    if not thread:
        raise HTTPException(404, "not_found")
    return thread


async def _view(db: AsyncSession, thread: NoteThread) -> OwnerThread:
    messages = await load_messages(db, thread.id)
    return OwnerThread(
        id=thread.id,
        messages=[to_out(m) for m in messages],
        seen=last_owner_id(messages) <= thread.seen_message_id,
        archived=thread.archived,
        blocked=thread.blocked,
    )


View = Literal["waiting", "answered", "archived"]


async def find_threads(
    db: AsyncSession, view: View = "waiting", q: str = "", before: int | None = None, limit: int = PAGE
) -> ThreadPage:
    """Newest first. A search looks everywhere, whatever the view."""
    latest = (
        select(func.max(NoteMessage.id).label("id")).group_by(NoteMessage.thread_id).subquery()
    )
    query = (
        select(NoteThread, NoteMessage)
        .join(NoteMessage, NoteMessage.thread_id == NoteThread.id)
        .join(latest, latest.c.id == NoteMessage.id)
        .order_by(NoteMessage.id.desc())
        .limit(limit + 1)
    )
    needs_answer = and_(NoteMessage.sender == "visitor", NoteThread.blocked.is_(False))
    if q := q.strip():
        query = query.where(
            NoteThread.id.in_(
                select(NoteMessage.thread_id).where(NoteMessage.body.icontains(q, autoescape=True))
            )
        )
    elif view == "archived":
        query = query.where(NoteThread.archived.is_(True))
    else:
        query = query.where(
            NoteThread.archived.is_(False), needs_answer if view == "waiting" else not_(needs_answer)
        )
    if before:
        query = query.where(NoteMessage.id < before)
    rows = (await db.execute(query)).all()
    page = rows[:limit]
    return ThreadPage(
        threads=[
            ThreadSummary(
                id=thread.id,
                last=to_out(last),
                waiting=last.sender == "visitor" and not thread.blocked,
                seen=last.id <= thread.seen_message_id,
                archived=thread.archived,
                blocked=thread.blocked,
            )
            for thread, last in page
        ],
        next_before=page[-1][1].id if len(rows) > limit else None,
    )


@router.get("/threads", response_model=ThreadPage)
async def list_threads(
    view: View = "waiting",
    q: str = Query("", max_length=100),
    before: int | None = None,
    db: AsyncSession = Depends(get_db),
):
    return await find_threads(db, view, q, before)


@router.get("/threads/{thread_id}", response_model=OwnerThread)
async def read_thread(thread_id: int, db: AsyncSession = Depends(get_db)):
    return await _view(db, await _thread(db, thread_id))


@router.post("/threads/{thread_id}/replies", response_model=OwnerThread, status_code=201)
async def reply(thread_id: int, data: ReplyIn, db: AsyncSession = Depends(get_db)):
    thread = await _thread(db, thread_id)
    db.add(NoteMessage(thread_id=thread.id, sender="owner", body=data.body))
    await db.commit()
    live.publish(live.thread_topic(thread.id), live.OWNER)
    return await _view(db, thread)


@router.patch("/threads/{thread_id}", response_model=OwnerThread)
async def update_thread(thread_id: int, data: ThreadPatch, db: AsyncSession = Depends(get_db)):
    thread = await _thread(db, thread_id)
    for name, value in data.model_dump(exclude_none=True).items():
        setattr(thread, name, value)
    await db.commit()
    live.publish(live.thread_topic(thread.id), live.OWNER)
    return await _view(db, thread)


@router.delete("/threads/{thread_id}", status_code=204)
async def delete_thread(thread_id: int, db: AsyncSession = Depends(get_db)):
    await db.execute(delete(NoteThread).where(NoteThread.id == thread_id))
    await db.commit()
    live.publish(live.thread_topic(thread_id), live.OWNER)
