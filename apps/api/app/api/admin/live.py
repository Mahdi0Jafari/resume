"""Tells the panel when a note arrives."""
from fastapi import APIRouter, Cookie, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.admin.auth import owner
from app.core.database import get_db
from app.services import live

# Checks the sign-in itself: `owner` as a router dependency would hold a
# database connection for as long as the stream is open.
public = APIRouter()


@public.get("/live")
async def listen(
    request: Request,
    admin_session: str | None = Cookie(None),
    db: AsyncSession = Depends(get_db, scope="function"),
):
    await owner(admin_session, db)
    return live.stream(request, live.OWNER)
