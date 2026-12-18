"""The dependency of every kit request: the API version first, then the bearer token."""

import re
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.db import get_session
from hub.kit.errors import MIN_API_VERSION, unauthorized, upgrade_required
from hub.models import Project
from hub.tokens import hash_token

VERSION_HEADER = "X-SDD-Hub-API"
_WHOLE_NUMBER = re.compile(r"[0-9]+")
DbSession = Annotated[AsyncSession, Depends(get_session)]
_BEARER = re.compile(r"Bearer[ \t]+(\S+)[ \t]*", re.IGNORECASE)


def check_api_version(request: Request) -> int:
    """Serve version 1 and later with the version 1 API; refuse the rest with `426`."""
    value = (request.headers.get(VERSION_HEADER) or "").strip()
    if not _WHOLE_NUMBER.fullmatch(value) or int(value) < MIN_API_VERSION:
        raise upgrade_required()
    return int(value)


def bearer_token(request: Request) -> str | None:
    match = _BEARER.fullmatch(request.headers.get("Authorization") or "")
    return match.group(1) if match else None


async def kit_project(request: Request, session: DbSession) -> Project:
    """The project of the request's token. Never logs or returns the token."""
    check_api_version(request)
    token = bearer_token(request)
    if token is None:
        raise unauthorized()
    project = await session.scalar(select(Project).where(Project.token_hash == hash_token(token)))
    if project is None:
        raise unauthorized()
    return project
