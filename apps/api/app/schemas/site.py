from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, Field, StringConstraints

from app.schemas.notes import no_nul


def _text(limit: int):
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=limit),
        AfterValidator(no_nul),
    ]


class Line(BaseModel):
    text: _text(80)
    # Faces for each are in the web app, lib/landing.ts.
    mood: Literal["hello", "smile", "calm", "think", "surprised", "laugh"]


class Landing(BaseModel):
    lines: list[Line] = Field(min_length=1, max_length=6)
    # Finishes the sentence "Give me …".
    reply_time: _text(40)


class BioIn(BaseModel):
    bio: _text(4000)
