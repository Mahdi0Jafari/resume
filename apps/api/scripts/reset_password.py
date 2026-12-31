"""Forgot the panel's password? Run on the server, then open /admin to choose a new one:

    python -m scripts.reset_password
"""
import asyncio

from sqlalchemy import delete

from app.core.database import SessionLocal
from app.models.notes import AdminPassword, AdminSession


async def reset() -> None:
    async with SessionLocal() as db:
        await db.execute(delete(AdminPassword))
        await db.execute(delete(AdminSession))
        await db.commit()


if __name__ == "__main__":
    asyncio.run(reset())
    print("Done. Open /admin now and choose a new password.")
