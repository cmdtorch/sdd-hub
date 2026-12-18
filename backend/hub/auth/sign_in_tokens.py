"""Single-use sign-in and invitation tokens: stored hashed, valid 24 hours (design.md, Tokens).

Both purposes share one letter address, `{HUB_BASE_URL}/login/link?token=<token>`, and one
consume flow (`POST /api/web/auth/email/consume`), so an invitation (task group 6) issues a token
with `purpose="invitation"` and sends `hub.mail.letters.send_invitation_letter`.
"""

import secrets
from datetime import timedelta
from typing import Literal
from urllib.parse import quote

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.models import SignInToken, User
from hub.settings import get_settings
from hub.tokens import hash_token

SIGN_IN_TOKEN_LIFETIME = timedelta(hours=24)
Purpose = Literal["sign_in", "invitation"]


def new_sign_in_token() -> str:
    return secrets.token_urlsafe(32)


def sign_in_url(token: str) -> str:
    """The address in the letter: the sign-in link page of the website."""
    return f"{get_settings().hub_base_url.rstrip('/')}/login/link?token={quote(token, safe='')}"


async def issue_sign_in_token(session: AsyncSession, user: User, purpose: Purpose) -> str:
    """Store a new token of `user` (hashed) and return the plain token. Flushes, no commit."""
    token = new_sign_in_token()
    now = clock.now()
    session.add(
        SignInToken(
            token_hash=hash_token(token),
            user_id=user.id,
            purpose=purpose,
            created_at=now,
            expires_at=now + SIGN_IN_TOKEN_LIFETIME,
        )
    )
    await session.flush()
    return token


async def consume_sign_in_token(session: AsyncSession, token: str) -> int | None:
    """Mark the token used and return its user id, when it is unused and not expired.

    One atomic update, so a token signs in only once even when opened twice at the same time.
    Flushes, does not commit."""
    now = clock.now()
    user_id = await session.scalar(
        update(SignInToken)
        .where(
            SignInToken.token_hash == hash_token(token),
            SignInToken.used_at.is_(None),
            SignInToken.expires_at > now,
        )
        .values(used_at=now)
        .returning(SignInToken.user_id)
    )
    return user_id
