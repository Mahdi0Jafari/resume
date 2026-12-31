from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, StringConstraints

MAX_NOTE = 2000


def no_nul(value: str) -> str:
    if "\x00" in value:
        raise ValueError("invalid character")
    return value


NoteBody = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_NOTE),
    AfterValidator(no_nul),
]


class NoteIn(BaseModel):
    body: NoteBody
    # Hidden field; people leave it empty, form-filling bots don't.
    website: str = ""


class MessageOut(BaseModel):
    sender: Literal["visitor", "owner"]
    body: str
    created_at: datetime


class VisitorThread(BaseModel):
    messages: list[MessageOut]
    unread: bool
    closed: bool


class NoteCreated(VisitorThread):
    key: str | None = None
