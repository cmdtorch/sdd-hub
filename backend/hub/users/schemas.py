"""Request bodies of the users API (JSON keys in camelCase, ids as strings)."""

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from hub.auth.admin import normalize_email

_EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
INVALID_EMAIL = "Enter a valid email address"

Role = Literal["developer", "admin"]


class _Body(BaseModel):
    model_config = ConfigDict(populate_by_name=True)


class InviteRequest(_Body):
    email: str
    name: str | None = Field(default=None, max_length=200)
    role: Role = "developer"
    team_ids: list[str] = Field(default_factory=list, alias="teamIds")
    language: Literal["ru", "en", "az"] | None = None

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        value = normalize_email(value)
        if len(value) > 320 or not _EMAIL.fullmatch(value):
            raise ValueError(INVALID_EMAIL)
        return value

    @field_validator("name")
    @classmethod
    def _name(cls, value: str | None) -> str | None:
        value = (value or "").strip()
        return value or None


class RoleRequest(_Body):
    role: Role


class TeamsRequest(_Body):
    team_ids: list[str] = Field(alias="teamIds")


class CloseAccessRequest(_Body):
    confirm: bool = False
