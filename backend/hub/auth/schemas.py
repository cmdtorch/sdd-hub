"""Request and response bodies of the sign-in API."""

import re
from typing import Literal

from pydantic import BaseModel, field_validator

from hub.auth.admin import normalize_email
from hub.models import User

_EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")


class EmailLinkRequest(BaseModel):
    email: str
    language: Literal["ru", "en", "az"] | None = None

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        value = normalize_email(value)
        if len(value) > 320 or not _EMAIL.fullmatch(value):
            raise ValueError("Enter an email address")
        return value


class EmailLinkSent(BaseModel):
    email: str


class ConsumeRequest(BaseModel):
    token: str


class Me(BaseModel):
    id: str
    name: str | None
    email: str
    role: Literal["admin", "developer"]

    @classmethod
    def of(cls, user: User) -> "Me":
        return cls(id=str(user.id), name=user.name or None, email=user.email, role=user.role)


class SignedIn(Me):
    redirect: str
