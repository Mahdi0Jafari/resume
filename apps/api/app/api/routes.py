from fastapi import APIRouter
from app.api import admin, endpoints, notes, site

router = APIRouter()

router.include_router(endpoints.chat_router, prefix="/chat", tags=["Agent Chat"])
router.include_router(endpoints.github_router, prefix="/github", tags=["GitHub Stats"])
router.include_router(notes.router, prefix="/notes", tags=["Notes"])
router.include_router(site.router, prefix="/site", tags=["Site"])
router.include_router(admin.router, prefix="/admin", tags=["Panel"])
