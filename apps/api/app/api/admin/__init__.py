"""The owner's panel.

Every section is a module with a `router`. Add a new one to SECTIONS and it is
behind the sign-in, uncached and closed to other sites, like the rest.
"""
from fastapi import APIRouter, Depends

from app.api.admin import auth, landing, live, notes, overview, studio, telegram

SECTIONS = (auth, overview, notes, landing, studio, telegram)

router = APIRouter(dependencies=[Depends(auth.guard)])
router.include_router(auth.public)
router.include_router(live.public)

private = APIRouter(dependencies=[Depends(auth.owner)])
for section in SECTIONS:
    private.include_router(section.router)
router.include_router(private)
