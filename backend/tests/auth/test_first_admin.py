"""The first administrator from the configuration (developer-access spec)."""

from sqlalchemy import select

from hub.models import User
from tests.auth.helpers import count, github_sign_in, link_token, me, open_link, request_link


# @scenario developer-access :: Configured administrator signs in on an empty Hub
async def test_configured_administrator_signs_in_on_an_empty_hub(client, db, smtp_sink):
    assert await count(db, User) == 0

    response = await request_link(client, "oleg@lumen.dev", language="en")

    assert response.status_code == 200, response.text
    letters = smtp_sink.to("oleg@lumen.dev")
    assert len(letters) == 1
    signed_in = await open_link(client, link_token(letters[0]))
    assert signed_in.status_code == 200, signed_in.text
    current = await me(client)
    assert current.status_code == 200
    assert current.json()["email"] == "oleg@lumen.dev"
    # The "Administration" section is shown to administrators.
    assert current.json()["role"] == "admin"


async def test_configured_administrator_is_matched_without_case(client, db, smtp_sink, monkeypatch):
    from hub.settings import get_settings

    monkeypatch.setenv("ADMIN_EMAIL", " Oleg@Lumen.dev ")
    get_settings.cache_clear()

    response = await request_link(client, "OLEG@lumen.dev")

    assert response.status_code == 200
    assert len(smtp_sink.to("oleg@lumen.dev")) == 1
    user = await db.scalar(select(User))
    assert (user.email, user.role, user.access) == ("oleg@lumen.dev", "admin", "open")


async def test_configured_administrator_signs_in_with_github_on_an_empty_hub(client, db, github):
    github.account("oleg@lumen.dev")

    response = await github_sign_in(client)

    assert response.headers["location"] == "/projects"
    assert (await me(client)).json()["role"] == "admin"
    assert await count(db, User) == 1


async def test_configured_administrator_keeps_the_role_and_access(client, factory, smtp_sink, db):
    # A stored row that lost the role or the access is put right on sign-in.
    await factory.user(email="oleg@lumen.dev", role="developer", access="closed")

    response = await request_link(client, "oleg@lumen.dev")
    assert response.status_code == 200
    await open_link(client, link_token(smtp_sink.messages[0]))

    assert (await me(client)).json()["role"] == "admin"
    db.expire_all()
    user = await db.scalar(select(User))
    assert (user.role, user.access) == ("admin", "open")


async def test_without_configured_administrator_nobody_new_gets_in(
    client, db, smtp_sink, monkeypatch
):
    from hub.settings import get_settings

    monkeypatch.setenv("ADMIN_EMAIL", "")
    get_settings.cache_clear()

    response = await request_link(client, "oleg@lumen.dev")

    assert response.status_code == 403
    assert smtp_sink.messages == []
    assert await count(db, User) == 0
