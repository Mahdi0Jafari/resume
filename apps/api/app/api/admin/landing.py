"""Editing what the landing page says."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.site import Landing
from app.services import site

router = APIRouter()


@router.get("/landing", response_model=Landing | None)
async def read_landing(db: AsyncSession = Depends(get_db)):
    return await site.read_landing(db)


@router.put("/landing", response_model=Landing)
async def save_landing(data: Landing, db: AsyncSession = Depends(get_db)):
    await site.write(db, site.LANDING, data.model_dump_json())
    return data


@router.delete("/landing", status_code=204)
async def reset_landing(db: AsyncSession = Depends(get_db)):
    await site.write(db, site.LANDING, None)
