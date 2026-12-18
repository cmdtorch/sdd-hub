"""Helpers for the sign-in tests: CSRF header, email-link and GitHub sign-in flows."""

import re
from urllib.parse import parse_qs, urlsplit

import httpx
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.models import Session, User

ACCESS_DENIED = "You have no access to the Hub. Ask an administrator to invite you."
LINK_EXPIRED = "This sign-in link has expired or was already used"
SESSION_COOKIE = "hub_session"
CSRF_COOKIE = "hub_csrf"
LINK = re.compile(r"http://testserver/login/link\?token=([A-Za-z0-9_\-]+)")


async def csrf_headers(client: httpx.AsyncClient) -> dict[str, str]:
    """The CSRF header the website sends; a first GET gives the browser the cookie."""
    if CSRF_COOKIE not in client.cookies:
        await client.get("/api/web/me")
    return {"X-CSRF-Token": client.cookies[CSRF_COOKIE]}


async def request_link(
    client: httpx.AsyncClient, email: str, language: str | None = None, **kwargs
) -> httpx.Response:
    body: dict = {"email": email}
    if language is not None:
        body["language"] = language
    headers = await csrf_headers(client)
    headers.update(kwargs.pop("headers", {}))
    return await client.post("/api/web/auth/email", json=body, headers=headers, **kwargs)


def link_token(letter) -> str:
    match = LINK.search(letter.text)
    assert match, f"no sign-in link in the letter:\n{letter.text}"
    return match.group(1)


async def open_link(client: httpx.AsyncClient, token: str) -> httpx.Response:
    """What the sign-in link page does with the token of the address."""
    return await client.post(
        "/api/web/auth/email/consume", json={"token": token}, headers=await csrf_headers(client)
    )


async def github_sign_in(client: httpx.AsyncClient, code: str = "code-1") -> httpx.Response:
    """Press "Sign in with GitHub", let GitHub confirm the account and come back."""
    start = await client.get("/api/web/auth/github")
    assert start.status_code == 302, start.text
    location = urlsplit(start.headers["location"])
    assert f"{location.scheme}://{location.netloc}{location.path}" == (
        "https://github.com/login/oauth/authorize"
    )
    state = parse_qs(location.query)["state"][0]
    return await client.get("/api/web/auth/github/callback", params={"code": code, "state": state})


async def me(client: httpx.AsyncClient) -> httpx.Response:
    return await client.get("/api/web/me")


async def count(db: AsyncSession, model) -> int:
    db.expire_all()
    return await db.scalar(select(func.count()).select_from(model))


async def sessions_of(db: AsyncSession, user: User | None = None) -> int:
    """Sessions stored for `user` (or for anyone)."""
    user_id = user.id if user is not None else None
    db.expire_all()
    query = select(func.count()).select_from(Session)
    if user_id is not None:
        query = query.where(Session.user_id == user_id)
    return await db.scalar(query)
