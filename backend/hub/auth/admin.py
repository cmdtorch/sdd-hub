"""The administrator named by `ADMIN_EMAIL` (developer-access, "First administrator").

It signs in without an invitation and never loses the administrator role or its access.
"""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.models import User
from hub.settings import get_settings


def normalize_email(email: str) -> str:
    return email.strip().lower()


def configured_admin_email() -> str | None:
    email = normalize_email(get_settings().admin_email)
    return email or None


def is_configured_admin(user: User) -> bool:
    """Whether `user` is the configured administrator (group 6 refuses to demote or close it)."""
    admin = configured_admin_email()
    return admin is not None and normalize_email(user.email) == admin


async def find_user(session: AsyncSession, email: str) -> User | None:
    return await session.scalar(
        select(User).where(func.lower(User.email) == normalize_email(email))
    )


async def ensure_configured_admin(session: AsyncSession) -> User | None:
    """The configured administrator's user, created or put right (role admin, access open).
    Flushes, does not commit. `None` when `ADMIN_EMAIL` is not set."""
    email = configured_admin_email()
    if email is None:
        return None
    user = await find_user(session, email)
    if user is None:
        user = User(email=email, name="", role="admin", access="open")
        session.add(user)
    else:
        user.role = "admin"
        user.access = "open"
        user.access_closed_at = None
    await session.flush()
    return user


async def user_who_may_sign_in(session: AsyncSession, email: str) -> User | None:
    """The user of `email` when they may sign in: an invited user with open access, or the
    configured administrator (created on first sign-in). Flushes, does not commit."""
    if configured_admin_email() == normalize_email(email):
        return await ensure_configured_admin(session)
    user = await find_user(session, email)
    if user is None or user.access != "open":
        return None
    return user
