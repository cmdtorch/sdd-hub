"""Sessions of the developer and admin pages (design.md, Tokens and secrets).

The browser holds `hub_session`: a signed, HTTP-only cookie with a random session secret; the
database keeps only its SHA-256 hash (`sessions.id`). A session lasts 30 days and ends at
sign-out, when the user's access closes (`revoke_user_sessions`) or when it expires.

Routes that need a signed-in user take `user: CurrentUser` (401 `unauthorized` otherwise).
"""

import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import Depends, Request, Response
from itsdangerous import BadSignature, URLSafeSerializer
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.auth.admin import ensure_configured_admin, is_configured_admin
from hub.auth.cookies import secure_cookies
from hub.auth.errors import unauthorized
from hub.db import get_session
from hub.models import Session, User
from hub.settings import get_settings
from hub.tokens import hash_token

SESSION_COOKIE = "hub_session"
SESSION_LIFETIME = timedelta(days=30)
DbSession = Annotated[AsyncSession, Depends(get_session)]


def _serializer() -> URLSafeSerializer:
    return URLSafeSerializer(get_settings().session_secret, salt="hub-session")


def _session_key(request: Request) -> str | None:
    """The session secret of the request's cookie, when its signature is good."""
    value = request.cookies.get(SESSION_COOKIE)
    if not value:
        return None
    try:
        key = _serializer().loads(value)
    except BadSignature:
        return None
    return key if isinstance(key, str) else None


async def new_session_cookie(session: AsyncSession, user: User) -> str:
    """Create a session of `user`, record the sign-in time and return the signed value of the
    `hub_session` cookie. Flushes, does not commit."""
    key = secrets.token_urlsafe(32)
    now = clock.now()
    session.add(
        Session(
            id=hash_token(key), user_id=user.id, created_at=now, expires_at=now + SESSION_LIFETIME
        )
    )
    user.last_sign_in_at = now
    await session.flush()
    return _serializer().dumps(key)


async def start_session(session: AsyncSession, user: User, response: Response) -> None:
    """Create a session of `user`, record the sign-in time and set the cookie on `response`.
    Flushes, does not commit."""
    response.set_cookie(
        SESSION_COOKIE,
        await new_session_cookie(session, user),
        max_age=int(SESSION_LIFETIME.total_seconds()),
        path="/",
        httponly=True,
        samesite="lax",
        secure=secure_cookies(),
    )


async def end_session(session: AsyncSession, request: Request, response: Response) -> None:
    """Sign out: revoke the request's session and delete the cookie. Flushes, no commit."""
    key = _session_key(request)
    if key is not None:
        await session.execute(
            update(Session)
            .where(Session.id == hash_token(key), Session.revoked_at.is_(None))
            .values(revoked_at=clock.now())
        )
    response.delete_cookie(SESSION_COOKIE, path="/", httponly=True, samesite="lax")


async def revoke_user_sessions(session: AsyncSession, user_id: int) -> None:
    """End every session of a user at once (closing access). Flushes, does not commit."""
    await session.execute(
        update(Session)
        .where(Session.user_id == user_id, Session.revoked_at.is_(None))
        .values(revoked_at=clock.now())
    )


async def optional_user(request: Request, session: DbSession) -> User | None:
    """The signed-in user of the request, or `None`."""
    key = _session_key(request)
    if key is None:
        return None
    row = await session.get(Session, hash_token(key))
    if row is None or row.revoked_at is not None or row.expires_at <= clock.now():
        return None
    user = await session.get(User, row.user_id)
    if user is None:
        return None
    if is_configured_admin(user):
        if user.role != "admin" or user.access != "open":
            await ensure_configured_admin(session)
            await session.commit()
        return user
    if user.access != "open":
        return None
    return user


async def current_user(user: Annotated[User | None, Depends(optional_user)]) -> User:
    """FastAPI dependency: the signed-in user; `401 unauthorized` without a session."""
    if user is None:
        raise unauthorized()
    return user


CurrentUser = Annotated[User, Depends(current_user)]
