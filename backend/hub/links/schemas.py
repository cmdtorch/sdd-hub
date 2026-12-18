"""Request bodies of the links API (JSON keys in camelCase)."""

from pydantic import BaseModel, ConfigDict, Field, field_validator

NAME_MAX = 120
EMPTY_NAME = "Enter a link name"
LONG_NAME = f"A link name is at most {NAME_MAX} characters"
NO_QUESTION = "Choose at least one question"


class _Body(BaseModel):
    model_config = ConfigDict(populate_by_name=True)


class CreateLinkRequest(_Body):
    name: str
    questions: list[int] = Field(default_factory=list, validate_default=True)
    files: list[str] = Field(default_factory=list)

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError(EMPTY_NAME)
        if len(value) > NAME_MAX:
            raise ValueError(LONG_NAME)
        return value

    @field_validator("questions")
    @classmethod
    def _questions(cls, value: list[int]) -> list[int]:
        value = list(dict.fromkeys(value))
        if not value:
            raise ValueError(NO_QUESTION)
        return value

    @field_validator("files")
    @classmethod
    def _files(cls, value: list[str]) -> list[str]:
        return list(dict.fromkeys(value))


class ConfirmRequest(_Body):
    confirm: bool = False
