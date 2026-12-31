"""What needs the owner's attention right now."""
from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.admin.notes import find_threads
from app.api.admin.telegram import telegram_view
from app.core.database import get_db
from app.models import GitHubStat
from app.models.notes import NoteMessage, NoteThread, TelegramSettings, utcnow
from app.schemas.admin import Overview

SHOWN = 5

router = APIRouter()


@router.get("/overview", response_model=Overview)
async def read_overview(db: AsyncSession = Depends(get_db)):
    last_sender = (
        select(NoteMessage.sender)
        .where(NoteMessage.thread_id == NoteThread.id)
        .order_by(NoteMessage.id.desc())
        .limit(1)
        .scalar_subquery()
    )
    waiting = await db.scalar(
        select(func.count())
        .select_from(NoteThread)
        .where(
            NoteThread.archived.is_(False), NoteThread.blocked.is_(False), last_sender == "visitor"
        )
    )
    this_week = await db.scalar(
        select(func.count())
        .select_from(NoteMessage)
        .where(
            NoteMessage.sender == "visitor", NoteMessage.created_at > utcnow() - timedelta(days=7)
        )
    )
    total = await db.scalar(select(func.count()).select_from(NoteThread))
    projects, synced_at = (
        await db.execute(select(func.count(), func.max(GitHubStat.last_updated)))
    ).one()
    return Overview(
        waiting=waiting,
        this_week=this_week,
        total=total,
        next=(await find_threads(db, "waiting", limit=SHOWN)).threads,
        telegram=telegram_view(await db.get(TelegramSettings, 1)),
        projects=projects,
        projects_synced_at=synced_at,
    )
