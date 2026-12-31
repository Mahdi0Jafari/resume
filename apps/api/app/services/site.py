"""Texts of the site that the owner can change, kept in site_settings."""
from pydantic import ValidationError
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import SiteSetting
from app.schemas.site import Landing

LANDING = "landing"
BIO = "owner_bio"


async def read(db: AsyncSession, key: str) -> str | None:
    setting = await db.get(SiteSetting, key)
    return setting.value if setting else None


async def write(db: AsyncSession, key: str, value: str | None) -> None:
    """None goes back to the default."""
    if value is None:
        await db.execute(delete(SiteSetting).where(SiteSetting.key == key))
    else:
        await db.merge(SiteSetting(key=key, value=value))
    await db.commit()


async def read_landing(db: AsyncSession) -> Landing | None:
    """None means the page should use its own built-in lines."""
    try:
        return Landing.model_validate_json(await read(db, LANDING) or "")
    except ValidationError:
        return None
