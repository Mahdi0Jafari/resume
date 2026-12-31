"""Tells the owner about new notes through their own bot."""
import logging

import httpx

from app.core import security
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.notes import TelegramSettings

logger = logging.getLogger(__name__)


class TelegramError(Exception):
    """`code` is safe to show; it never contains the token."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


async def call(token: str, method: str, **params):
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            res = await client.post(
                f"{settings.TELEGRAM_API_BASE}/bot{token}/{method}", json=params
            )
            data = res.json()
    except (httpx.HTTPError, ValueError):
        # `from None`: the original error carries the URL, and so the token.
        raise TelegramError("unreachable") from None
    if data.get("ok"):
        return data["result"]
    raise TelegramError(
        {401: "bad_token", 404: "bad_token", 409: "bot_in_use", 403: "bot_blocked"}.get(
            data.get("error_code"), "rejected"
        )
    )


async def send(config: TelegramSettings, text: str, path: str) -> None:
    token = security.decrypt(config.token_encrypted)
    if not token:
        raise TelegramError("needs_token")
    if not config.chat_id:
        raise TelegramError("not_connected")
    # No parse_mode: visitors' text must stay plain text.
    await call(
        token,
        "sendMessage",
        chat_id=config.chat_id,
        text=text,
        link_preview_options={"is_disabled": True},
        reply_markup={
            "inline_keyboard": [[{"text": "باز کردن و جواب دادن", "url": f"{settings.SITE_URL}{path}"}]]
        },
    )


async def notify_new_note(thread_id: int, body: str) -> None:
    """Background task: a Telegram problem must never affect the visitor."""
    try:
        async with SessionLocal() as db:
            config = await db.get(TelegramSettings, 1)
        if not config or not config.enabled or not config.chat_id:
            return
        text = "یه یادداشت جدید داری"
        if config.include_text:
            text += f"\n\n{body}"
        await send(config, text, f"/admin/notes/{thread_id}")
    except TelegramError as error:
        logger.warning("Telegram notification failed: %s", error.code)
    except Exception as error:
        logger.error("Telegram notification failed: %s", type(error).__name__)
