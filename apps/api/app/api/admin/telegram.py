"""Setting up Telegram notifications."""
import re
import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from app.core.database import get_db
from app.models.notes import TelegramSettings, utcnow
from app.schemas.admin import TelegramLink, TelegramOut, TelegramPatch, TelegramTokenIn
from app.services import telegram

LINK_MINUTES = 15
TOKEN_SHAPE = re.compile(r"\d{5,}:[A-Za-z0-9_-]{30,}")

router = APIRouter()


def telegram_view(config: TelegramSettings | None) -> TelegramOut:
    if not config:
        return TelegramOut(configured=False)
    return TelegramOut(
        configured=True,
        needs_token=security.decrypt(config.token_encrypted) is None,
        bot_username=config.bot_username,
        chat_name=config.chat_name,
        connected=config.chat_id is not None,
        enabled=config.enabled,
        include_text=config.include_text,
    )


async def _config(db: AsyncSession = Depends(get_db)) -> TelegramSettings:
    config = await db.get(TelegramSettings, 1)
    if not config:
        raise HTTPException(404, "not_configured")
    return config


@router.get("/telegram", response_model=TelegramOut)
async def read_telegram(db: AsyncSession = Depends(get_db)):
    return telegram_view(await db.get(TelegramSettings, 1))


@router.put("/telegram", response_model=TelegramOut)
async def save_token(data: TelegramTokenIn, db: AsyncSession = Depends(get_db)):
    if not security.server_key_configured():
        raise HTTPException(503, "not_configured")
    token = data.token.get_secret_value().strip()
    if not TOKEN_SHAPE.fullmatch(token):
        raise HTTPException(422, "bad_token")
    try:
        bot = await telegram.call(token, "getMe")
    except telegram.TelegramError as error:
        raise HTTPException(502, error.code) from None
    config = await db.get(TelegramSettings, 1)
    if not config:
        config = TelegramSettings(id=1, enabled=True, include_text=False)
        db.add(config)
    elif config.bot_username != bot["username"]:
        # A different bot can't write to the old chat until it is started there.
        config.chat_id = config.chat_name = None
    config.token_encrypted = security.encrypt(token)
    config.bot_username = bot["username"]
    await db.commit()
    return telegram_view(config)


@router.patch("/telegram", response_model=TelegramOut)
async def update_telegram(
    data: TelegramPatch,
    config: TelegramSettings = Depends(_config),
    db: AsyncSession = Depends(get_db),
):
    for name, value in data.model_dump(exclude_none=True).items():
        setattr(config, name, value)
    await db.commit()
    return telegram_view(config)


@router.delete("/telegram", status_code=204)
async def remove_telegram(db: AsyncSession = Depends(get_db)):
    await db.execute(delete(TelegramSettings))
    await db.commit()


@router.post("/telegram/link", response_model=TelegramLink)
async def start_link(
    config: TelegramSettings = Depends(_config), db: AsyncSession = Depends(get_db)
):
    """One-time code, so that only the owner's /start can connect."""
    config.link_code = secrets.token_urlsafe(16)
    config.link_expires_at = utcnow() + timedelta(minutes=LINK_MINUTES)
    await db.commit()
    return TelegramLink(url=f"https://t.me/{config.bot_username}?start={config.link_code}")


@router.post("/telegram/link/check", response_model=TelegramOut)
async def check_link(
    config: TelegramSettings = Depends(_config), db: AsyncSession = Depends(get_db)
):
    if not config.link_code or config.link_expires_at <= utcnow():
        raise HTTPException(410, "link_expired")
    token = security.decrypt(config.token_encrypted)
    if not token:
        raise HTTPException(409, "needs_token")
    try:
        updates = await telegram.call(
            token, "getUpdates", offset=-100, timeout=0, allowed_updates=["message"]
        )
    except telegram.TelegramError as error:
        raise HTTPException(502, error.code) from None
    for update in updates:
        message = update.get("message") or {}
        chat = message.get("chat") or {}
        if message.get("text") == f"/start {config.link_code}" and chat.get("type") == "private":
            config.chat_id = chat["id"]
            config.chat_name = (chat.get("first_name") or chat.get("username") or "")[:256]
            config.link_code = config.link_expires_at = None
            await db.commit()
            break
    return telegram_view(config)


@router.post("/telegram/test", status_code=204)
async def send_test(config: TelegramSettings = Depends(_config)):
    try:
        await telegram.send(config, "این یه خبر آزمایشیه.", "/admin")
    except telegram.TelegramError as error:
        raise HTTPException(502, error.code) from None
