"""Site texts, for the web app to render."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.endpoints import public_limit
from app.core.database import get_db
from app.schemas.site import Landing
from app.services import site

router = APIRouter(dependencies=[Depends(public_limit)])


@router.get("/landing", response_model=Landing | None)
async def landing(db: AsyncSession = Depends(get_db)):
    return await site.read_landing(db)
