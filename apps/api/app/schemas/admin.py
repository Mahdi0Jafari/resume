from datetime import datetime, timezone
from typing import Annotated

from pydantic import AfterValidator, BaseModel, Field, SecretStr

from app.schemas.notes import MessageOut, NoteBody

# github_stats keeps UTC times without saying so.
NaiveUtc = Annotated[
    datetime, AfterValidator(lambda t: t if t.tzinfo else t.replace(tzinfo=timezone.utc))
]


# Guessing is slowed down by the sign-in limit, so no rules about symbols.
NewPassword = Annotated[SecretStr, Field(min_length=8, max_length=128)]
TypedPassword = Annotated[SecretStr, Field(max_length=256)]


class LoginIn(BaseModel):
    password: TypedPassword


class PasswordState(BaseModel):
    is_set: bool


class PasswordSetup(BaseModel):
    password: NewPassword


class PasswordChange(BaseModel):
    current: TypedPassword
    password: NewPassword


class ReplyIn(BaseModel):
    body: NoteBody


class ThreadPatch(BaseModel):
    archived: bool | None = None
    blocked: bool | None = None


class ThreadSummary(BaseModel):
    id: int
    last: MessageOut
    waiting: bool
    seen: bool
    archived: bool
    blocked: bool


class ThreadPage(BaseModel):
    threads: list[ThreadSummary]
    next_before: int | None


class OwnerThread(BaseModel):
    id: int
    messages: list[MessageOut]
    seen: bool
    archived: bool
    blocked: bool


class TelegramTokenIn(BaseModel):
    token: SecretStr


class TelegramPatch(BaseModel):
    enabled: bool | None = None
    include_text: bool | None = None


class TelegramOut(BaseModel):
    configured: bool
    needs_token: bool = False
    bot_username: str | None = None
    chat_name: str | None = None
    connected: bool = False
    enabled: bool = False
    include_text: bool = False


class TelegramLink(BaseModel):
    url: str


class DeviceOut(BaseModel):
    id: int
    name: str
    last_used_at: datetime
    current: bool


class Overview(BaseModel):
    waiting: int
    this_week: int
    total: int
    # The newest few that wait for an answer.
    next: list[ThreadSummary]
    telegram: TelegramOut
    projects: int
    projects_synced_at: NaiveUtc | None


class ProjectOut(BaseModel):
    name: str
    description: str
    stars: int
    url: str | None


class StudioOut(BaseModel):
    projects: list[ProjectOut]
    synced_at: NaiveUtc | None
    syncing: bool
    failed: bool
    bio: str
