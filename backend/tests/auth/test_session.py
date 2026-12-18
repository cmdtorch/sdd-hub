"""Sessions: developer pages need one, it lasts 30 days, sign-out ends it."""

from datetime import timedelta

import httpx
from fastapi import APIRouter
from sqlalchemy import select

from hub.auth import CurrentUser
from hub.main import create_app
from hub.models import Session
from tests.auth.helpers import (
    SESSION_COOKIE,
    csrf_headers,
    link_token,
    me,
    open_link,
    request_link,
)

PROJECT_DATA = "Lumen CRM secret project"


def app_with_a_project_page():
    """The app plus one developer API route that needs a session (as later pages will)."""
    app = create_app()
    router = APIRouter(prefix="/api/web")

    @router.get("/test-projects/lumen")
    async def project(user: CurrentUser) -> dict:
        return {"name": PROJECT_DATA, "viewer": user.email}

    app.include_router(router)
    return app


async def sign_in(client, smtp_sink, email="igor@lumen.dev"):
    await request_link(client, email)
    response = await open_link(client, link_token(smtp_sink.to(email)[-1]))
    assert response.status_code == 200, response.text
    return response


# @scenario developer-access :: Not signed in
async def test_not_signed_in(db, factory):
    await factory.user(email="igor@lumen.dev")
    transport = httpx.ASGITransport(app=app_with_a_project_page())
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as browser:
        page = await browser.get("/api/web/test-projects/lumen")
        current = await browser.get("/api/web/me")

    assert page.status_code == 401
    assert page.json() == {"error": {"code": "unauthorized", "message": "Sign in to continue"}}
    assert PROJECT_DATA not in page.text
    assert current.status_code == 401
    assert current.json()["error"]["code"] == "unauthorized"


async def test_signed_in_user_opens_a_developer_page(db, factory, smtp_sink):
    await factory.user(email="igor@lumen.dev")
    transport = httpx.ASGITransport(app=app_with_a_project_page())
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as browser:
        await sign_in(browser, smtp_sink)
        page = await browser.get("/api/web/test-projects/lumen")

    assert page.status_code == 200
    assert page.json() == {"name": PROJECT_DATA, "viewer": "igor@lumen.dev"}


async def test_session_cookie_is_signed_http_only_for_30_days(client, factory, smtp_sink, db):
    await factory.user(email="igor@lumen.dev")

    response = await sign_in(client, smtp_sink)

    cookie = next(
        h for h in response.headers.get_list("set-cookie") if h.startswith("hub_session=")
    )
    attributes = cookie.lower()
    assert "httponly" in attributes
    assert "max-age=2592000" in attributes
    assert "samesite=lax" in attributes
    assert "path=/" in attributes
    # The cookie carries a signed id; the database keeps only its hash.
    value = client.cookies[SESSION_COOKIE]
    row = await db.scalar(select(Session))
    assert row.id not in value


async def test_session_lasts_30_days(client, factory, smtp_sink, frozen_clock):
    await factory.user(email="igor@lumen.dev")
    await sign_in(client, smtp_sink)

    frozen_clock.advance(timedelta(days=29, hours=23))
    assert (await me(client)).status_code == 200

    frozen_clock.advance(timedelta(hours=1, minutes=1))
    assert (await me(client)).status_code == 401


async def test_tampered_cookie_is_not_a_session(client, factory, smtp_sink):
    await factory.user(email="igor@lumen.dev")
    await sign_in(client, smtp_sink)
    value = client.cookies[SESSION_COOKIE]
    client.cookies.set(SESSION_COOKIE, value[:-2] + ("AA" if not value.endswith("AA") else "BB"))

    assert (await me(client)).status_code == 401


async def test_sign_out_ends_the_session(client, factory, smtp_sink, db):
    await factory.user(email="igor@lumen.dev")
    await sign_in(client, smtp_sink)
    stolen = client.cookies[SESSION_COOKIE]

    response = await client.post("/api/web/auth/sign-out", headers=await csrf_headers(client))

    assert response.status_code == 204
    assert (await me(client)).status_code == 401
    # The old cookie value no longer works anywhere.
    client.cookies.set(SESSION_COOKIE, stolen)
    assert (await me(client)).status_code == 401
    row = await db.scalar(select(Session))
    assert row.revoked_at is not None


async def test_session_of_a_closed_user_ends(client, factory, smtp_sink, db):
    elena = await factory.user(email="elena@lumen.dev")
    await sign_in(client, smtp_sink, "elena@lumen.dev")
    elena.access = "closed"
    await db.commit()

    assert (await me(client)).status_code == 401


async def test_revoking_the_sessions_of_a_user(client, factory, smtp_sink, db):
    from hub.auth.sessions import revoke_user_sessions

    elena = await factory.user(email="elena@lumen.dev")
    await sign_in(client, smtp_sink, "elena@lumen.dev")

    await revoke_user_sessions(db, elena.id)
    await db.commit()

    assert (await me(client)).status_code == 401


async def test_sign_in_records_the_time(client, factory, smtp_sink, frozen_clock, db):
    igor = await factory.user(email="igor@lumen.dev")
    await sign_in(client, smtp_sink)

    await db.refresh(igor)
    assert igor.last_sign_in_at == frozen_clock()
