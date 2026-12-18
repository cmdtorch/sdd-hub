"""The upload body of `POST /api/v1/changes/{change}/upload` (docs/hub-api.md)."""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Sha256 = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]


class FileIn(BaseModel):
    path: Annotated[str, StringConstraints(min_length=1)]
    sha256: Sha256
    size: Annotated[int, Field(ge=0)]


class OptionIn(BaseModel):
    letter: str
    text: str


class QuestionIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    number: int
    round: Annotated[str, StringConstraints(max_length=200)] = ""
    text: str
    why: str | None = None
    multiple: bool = False
    options: list[OptionIn] = []
    recommended: str | None = None
    answer: str = ""
    follow_up_of: list[int] = Field(default=[], alias="followUpOf")


class UploadIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    branch: Annotated[str, StringConstraints(max_length=500)] | None = None
    schema_name: Annotated[str, StringConstraints(max_length=100)] | None = Field(
        default=None, alias="schema"
    )
    kit_version: Annotated[str, StringConstraints(max_length=50)] | None = Field(
        default=None, alias="kitVersion"
    )
    files: list[FileIn]
    questions: list[QuestionIn]

    @model_validator(mode="after")
    def _unique(self) -> "UploadIn":
        paths = [f.path for f in self.files]
        if len(set(paths)) != len(paths):
            raise ValueError("a file path is listed twice")
        numbers = [q.number for q in self.questions]
        if len(set(numbers)) != len(numbers):
            raise ValueError("a question number is listed twice")
        return self
