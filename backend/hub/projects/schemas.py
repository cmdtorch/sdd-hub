"""Request bodies of the projects API (JSON keys in camelCase, ids as strings)."""

from pydantic import BaseModel, ConfigDict, Field, field_validator

NAME_MAX = 100
EMPTY_NAME = "Enter a project name"
LONG_NAME = f"A project name is at most {NAME_MAX} characters"


class _Body(BaseModel):
    model_config = ConfigDict(populate_by_name=True)


class CreateProjectRequest(_Body):
    name: str

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError(EMPTY_NAME)
        if len(value) > NAME_MAX:
            raise ValueError(LONG_NAME)
        return value


class ConfirmRequest(_Body):
    confirm: bool = False


class AddMemberRequest(_Body):
    user_id: str = Field(alias="userId")
