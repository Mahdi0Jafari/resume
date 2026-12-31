from fastapi import APIRouter, Depends

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.security import RateLimit
from app.schemas.schemas import ChatRequest, ChatResponse
from app.models import GitHubStat
from app.services.ai_engine import search_similar_docs, generate_answer

# ── Chat ─────────────────────────────────────────────────────────────────────

chat_router = APIRouter()

# Every answer costs AI quota, so there is a ceiling for all visitors together too.
chat_limit = RateLimit(per_client=5, overall=30, seconds=60)
public_limit = RateLimit(per_client=120, overall=6000, seconds=60)

@chat_router.post("", response_model=ChatResponse, dependencies=[Depends(chat_limit)])
async def chat_with_agent(request: ChatRequest, db: AsyncSession = Depends(get_db)):

    # 1. Retrieve related context (RAG)
    docs = await search_similar_docs(request.message, db)
    context = "\n".join([str(d.content) for d in docs]) if docs else "No relevant local architectural context found."
    
    # 2. Forward to Gemini for synthesis with dynamic bio retrieval
    answer = await generate_answer(request.message, context, [turn.model_dump() for turn in request.history or []], db=db)
    
    return ChatResponse(response=answer, tokens_used=0)


# ── GitHub ────────────────────────────────────────────────────────────────────

github_router = APIRouter(dependencies=[Depends(public_limit)])

@github_router.get("/stats")
async def get_github_stats(db: AsyncSession = Depends(get_db)):
    """Legacy endpoint – returns raw GitHubStat rows."""
    result = await db.execute(select(GitHubStat))
    return result.scalars().all()

@github_router.get("/projects")
async def get_projects(db: AsyncSession = Depends(get_db)):
    """
    Returns all GitHub projects ordered by stars (descending).
    The frontend calls this endpoint — no direct GitHub API call needed.
    """
    result = await db.execute(
        select(GitHubStat).order_by(GitHubStat.stars.desc())
    )
    return result.scalars().all()
