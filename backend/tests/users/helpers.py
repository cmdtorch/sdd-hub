"""Helpers of the users tests: sign-in without letters, CSRF headers and the admin API."""

import re

import httpx
from fastapi import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.auth.sessions import SESSION_COOKIE, start_session
from hub.models import User
from tests.auth.helpers import csrf_headers

ADMIN_EMAIL = "oleg@lumen.dev"
LINK = re.compile(r"http://testserver/login/link\?token=([A-Za-z0-9_\-]+)")


async def sign_in(db: AsyncSession, client: httpx.AsyncClient, user: User) -> None:
    """Give `client` a session of `user`, as a finished sign-in would."""
    response = Response()
    await start_session(db, user, response)
    await db.commit()
    cookie = response.headers["set-cookie"].split(";", 1)[0]
    name, _, value = cookie.partition("=")
    assert name == SESSION_COOKIE
    client.cookies.set(name, value.strip('"'))


async def post(client: httpx.AsyncClient, path: str, body: dict | None = None, **kwargs):
    headers = await csrf_headers(client)
    headers.update(kwargs.pop("headers", {}))
    return await client.post(path, json=body or {}, headers=headers, **kwargs)


async def put(client: httpx.AsyncClient, path: str, body: dict, **kwargs):
    return await client.put(path, json=body, headers=await csrf_headers(client), **kwargs)


async def invite(
    client: httpx.AsyncClient,
    email: str,
    name: str | None = None,
    role: str = "developer",
    teams=(),
    language: str | None = None,
    **kwargs,
) -> httpx.Response:
    body: dict = {"email": email, "role": role, "teamIds": [str(t.id) for t in teams]}
    if name is not None:
        body["name"] = name
    if language is not None:
        body["language"] = language
    return await post(client, "/api/web/admin/users", body, **kwargs)


async def set_role(client: httpx.AsyncClient, user: User, role: str) -> httpx.Response:
    return await put(client, f"/api/web/admin/users/{user.id}/role", {"role": role})


async def set_teams(client: httpx.AsyncClient, user: User, teams) -> httpx.Response:
    return await put(
        client, f"/api/web/admin/users/{user.id}/teams", {"teamIds": [str(t.id) for t in teams]}
    )


async def close_access(
    client: httpx.AsyncClient, user: User, confirm: bool | None = True
) -> httpx.Response:
    body = {} if confirm is None else {"confirm": confirm}
    return await post(client, f"/api/web/admin/users/{user.id}/close-access", body)


async def user_page(client: httpx.AsyncClient, user: User) -> httpx.Response:
    return await client.get(f"/api/web/admin/users/{user.id}")


async def users_page(client: httpx.AsyncClient) -> httpx.Response:
    return await client.get("/api/web/admin/users")


async def reload_user(db: AsyncSession, email: str) -> User | None:
    """The user as stored now (refreshes only that row in `db`)."""
    query = select(User).where(User.email == email).execution_options(populate_existing=True)
    return await db.scalar(query)


def invitation_token(letter) -> str:
    match = LINK.search(letter.text)
    assert match, f"no sign-in link in the letter:\n{letter.text}"
    return match.group(1)


def row_of(page: dict, email: str) -> dict:
    return next(u for u in page["users"] if u["email"] == email)
