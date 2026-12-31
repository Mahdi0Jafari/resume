"""The studio page: GitHub projects, and what the assistant knows."""
import logging

from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import SessionLocal, get_db
from app.models import GitHubStat
from app.schemas.admin import ProjectOut, StudioOut
from app.schemas.site import BioIn
from app.services import site
from app.services.github_sync import sync_github_projects

logger = logging.getLogger(__name__)
router = APIRouter()


class Sync:
    """One API process, so memory is enough to know if a sync is running."""
    running = False
    failed = False


async def _sync() -> None:
    try:
        async with SessionLocal() as db:
            result = await sync_github_projects(db)
        Sync.failed = "error" in result
    except Exception as error:
        logger.error("GitHub sync failed: %s", type(error).__name__)
        Sync.failed = True
    finally:
        Sync.running = False


@router.get("/studio", response_model=StudioOut)
async def read_studio(db: AsyncSession = Depends(get_db)):
    # Same order as the studio page, which shows the first three.
    rows = (await db.execute(select(GitHubStat).order_by(GitHubStat.stars.desc()))).scalars().all()
    return StudioOut(
        projects=[
            ProjectOut(name=r.repo_name, description=r.description or "", stars=r.stars or 0, url=r.url)
            for r in rows
        ],
        synced_at=max((r.last_updated for r in rows if r.last_updated), default=None),
        syncing=Sync.running,
        failed=Sync.failed,
        bio=await site.read(db, site.BIO) or "",
    )


@router.post("/studio/sync", status_code=202)
async def start_sync(background: BackgroundTasks):
    if not Sync.running:
        Sync.running, Sync.failed = True, False
        background.add_task(_sync)


@router.put("/studio/bio", status_code=204)
async def save_bio(data: BioIn, db: AsyncSession = Depends(get_db)):
    await site.write(db, site.BIO, data.bio)
