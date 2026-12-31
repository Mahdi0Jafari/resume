from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime

class ChatTurn(BaseModel):
    role: str = Field(max_length=20)
    content: str = Field(max_length=8000)

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    history: list[ChatTurn] | None = Field(None, max_length=20)

class ChatResponse(BaseModel):
    response: str
    tokens_used: int = 0
    
class GitHubStatResponse(BaseModel):
    repo_name: str
    stars: int
    commits: int
    last_updated: datetime

    model_config = ConfigDict(from_attributes=True)
