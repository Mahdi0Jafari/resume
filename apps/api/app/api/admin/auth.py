"""Signing in, and the devices that are signed in."""
import asyncio
import secrets
from datetime import timedelta

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from app.core.config import settings
from app.core.database import get_db
from app.models.notes import AdminPassword, AdminSession, utcnow
from app.schemas.admin import DeviceOut, LoginIn, PasswordChange, PasswordSetup, PasswordState

COOKIE = "admin_session"
COOKIE_PATH = f"{settings.API_V1_STR}/admin"
SESSION_DAYS = 30
TOUCH_EVERY = timedelta(minutes=10)

login_limit = security.RateLimit(per_client=5, overall=60, seconds=900)


async def guard(request: Request, response: Response) -> None:
    """Private answers are never cached, and other sites can't act as the owner."""
    response.headers["Cache-Control"] = "no-store"
    origin = request.headers.get("Origin")
    if request.method != "GET" and origin and origin not in settings.BACKEND_CORS_ORIGINS:
        raise HTTPException(403, "bad_origin")


async def owner(
    admin_session: str | None = Cookie(None), db: AsyncSession = Depends(get_db)
) -> AdminSession:
    query = select(AdminSession).where(
        AdminSession.token_hash == security.sha256(admin_session or "")
    )
    session = (await db.execute(query)).scalar_one_or_none()
    now = utcnow()
    if not session or session.expires_at <= now:
        raise HTTPException(401, "signed_out")
    if now - session.last_used_at > TOUCH_EVERY:
        session.last_used_at = now
        await db.commit()
    return session


def device_name(agent: str) -> str:
    """Enough for the owner to recognise their own devices."""
    systems = (
        ("iPhone", "iPhone"), ("iPad", "iPad"), ("Android", "Android"),
        ("Windows", "Windows"), ("Macintosh", "Mac"), ("Linux", "Linux"),
    )
    browsers = (
        ("Edg", "Edge"), ("OPR/", "Opera"), ("Firefox/", "Firefox"), ("FxiOS/", "Firefox"),
        ("CriOS/", "Chrome"), ("Chrome/", "Chrome"), ("Safari/", "Safari"),
    )
    found = [
        next((name for mark, name in options if mark in agent), None)
        for options in (browsers, systems)
    ]
    return " · ".join(name for name in found if name)


public = APIRouter()
router = APIRouter()


async def _sign_in(request: Request, response: Response, db: AsyncSession) -> None:
    token = secrets.token_urlsafe(32)
    life = timedelta(days=SESSION_DAYS)
    now = utcnow()
    await db.execute(delete(AdminSession).where(AdminSession.expires_at <= now))
    db.add(
        AdminSession(
            token_hash=security.sha256(token), device=device_name(request.headers.get("User-Agent", "")),
            created_at=now, last_used_at=now, expires_at=now + life,
        )
    )
    await db.commit()
    response.set_cookie(
        COOKIE, token, max_age=int(life.total_seconds()), path=COOKIE_PATH,
        httponly=True, secure=True, samesite="strict",
    )


async def _check(db: AsyncSession, password: str) -> None:
    saved = await db.get(AdminPassword, 1)
    if not saved:
        raise HTTPException(409, "no_password")
    if not await asyncio.to_thread(security.check_password, password, saved.hash):
        raise HTTPException(401, "wrong_password")


@public.get("/password", response_model=PasswordState)
async def password_state(db: AsyncSession = Depends(get_db)):
    return PasswordState(is_set=await db.get(AdminPassword, 1) is not None)


@public.put("/password", status_code=204, dependencies=[Depends(login_limit)])
async def set_password(
    data: PasswordSetup, request: Request, response: Response, db: AsyncSession = Depends(get_db)
):
    """Only the first one, by whoever opens the new panel first.

    Forgotten passwords are cleared on the server: scripts/reset_password.py
    """
    if await db.get(AdminPassword, 1):
        raise HTTPException(409, "already_set")
    hashed = await asyncio.to_thread(security.hash_password, data.password.get_secret_value())
    db.add(AdminPassword(id=1, hash=hashed))
    try:
        await db.flush()
    except IntegrityError:
        # Someone else was a moment faster; their password stays.
        raise HTTPException(409, "already_set") from None
    await db.execute(delete(AdminSession))
    await _sign_in(request, response, db)


@public.post("/session", status_code=204, dependencies=[Depends(login_limit)])
async def sign_in(
    data: LoginIn, request: Request, response: Response, db: AsyncSession = Depends(get_db)
):
    await _check(db, data.password.get_secret_value())
    await _sign_in(request, response, db)


@router.post("/password", status_code=204, dependencies=[Depends(login_limit)])
async def change_password(
    data: PasswordChange, session: AdminSession = Depends(owner), db: AsyncSession = Depends(get_db)
):
    """Signs every other device out."""
    try:
        await _check(db, data.current.get_secret_value())
    except HTTPException as error:
        # 401 would look like a lost session.
        raise HTTPException(403, error.detail) from None
    hashed = await asyncio.to_thread(security.hash_password, data.password.get_secret_value())
    await db.merge(AdminPassword(id=1, hash=hashed))
    await db.execute(delete(AdminSession).where(AdminSession.id != session.id))
    await db.commit()


@router.delete("/session", status_code=204)
async def sign_out(
    response: Response, session: AdminSession = Depends(owner), db: AsyncSession = Depends(get_db)
):
    await db.delete(session)
    await db.commit()
    response.delete_cookie(COOKIE, path=COOKIE_PATH, httponly=True, secure=True, samesite="strict")


@router.get("/devices", response_model=list[DeviceOut])
async def list_devices(
    current: AdminSession = Depends(owner), db: AsyncSession = Depends(get_db)
):
    query = (
        select(AdminSession)
        .where(AdminSession.expires_at > utcnow())
        .order_by(AdminSession.last_used_at.desc())
    )
    return [
        DeviceOut(id=s.id, name=s.device, last_used_at=s.last_used_at, current=s.id == current.id)
        for s in (await db.execute(query)).scalars()
    ]


@router.delete("/devices/{device_id}", status_code=204)
async def sign_out_device(device_id: int, db: AsyncSession = Depends(get_db)):
    await db.execute(delete(AdminSession).where(AdminSession.id == device_id))
    await db.commit()
