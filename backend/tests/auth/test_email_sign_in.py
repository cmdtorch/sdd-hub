"""Sign-in by an email link (developer-access spec)."""

from datetime import timedelta

from sqlalchemy import select

from hub.models import SignInToken, User
from hub.tokens import hash_token
from tests.auth.helpers import (
    ACCESS_DENIED,
    LINK_EXPIRED,
    SESSION_COOKIE,
    count,
    link_token,
    me,
    open_link,
    request_link,
    sessions_of,
)


# @scenario developer-access :: Email link requested
async def test_email_link_requested(client, factory, smtp_sink):
    igor = await factory.user(email="igor@lumen.dev", name="Igor Smirnov")

    response = await request_link(client, "igor@lumen.dev", language="en")

    assert response.status_code == 200, response.text
    assert response.json() == {"email": "igor@lumen.dev"}
    assert len(smtp_sink.messages) == 1
    letter = smtp_sink.messages[0]
    assert letter.recipients == ["igor@lumen.dev"]
    token = link_token(letter)
    assert token
    # Requesting a link does not sign in by itself.
    assert (await me(client)).status_code == 401
    assert igor.id


# @scenario developer-access :: Email link signs in once
async def test_email_link_signs_in_once(client, other_client, factory, smtp_sink, frozen_clock, db):
    igor = await factory.user(email="igor@lumen.dev", name="Igor Smirnov")
    await request_link(client, "igor@lumen.dev", language="en")
    token = link_token(smtp_sink.to("igor@lumen.dev")[0])

    frozen_clock.advance(timedelta(hours=23, minutes=59))
    response = await open_link(client, token)

    assert response.status_code == 200, response.text
    assert response.json() == {
        "id": str(igor.id),
        "name": "Igor Smirnov",
        "email": "igor@lumen.dev",
        "role": "developer",
        "redirect": "/projects",
    }
    signed_in = await me(client)
    assert signed_in.status_code == 200
    assert signed_in.json()["email"] == "igor@lumen.dev"

    # The same link again, in another browser: refused, no session.
    again = await open_link(other_client, token)
    assert again.status_code == 400
    assert again.json()["error"]["code"] == "link_expired"
    assert again.json()["error"]["message"] == LINK_EXPIRED
    assert SESSION_COOKIE not in again.cookies
    assert (await me(other_client)).status_code == 401
    assert await sessions_of(db, igor) == 1


# @scenario developer-access :: Email link expired
async def test_email_link_expired(client, factory, smtp_sink, frozen_clock, db):
    igor = await factory.user(email="igor@lumen.dev")
    await request_link(client, "igor@lumen.dev", language="en")
    token = link_token(smtp_sink.to("igor@lumen.dev")[0])

    frozen_clock.advance(timedelta(hours=24, minutes=1))
    response = await open_link(client, token)

    assert response.status_code == 400
    assert response.json()["error"] == {"code": "link_expired", "message": LINK_EXPIRED}
    assert (await me(client)).status_code == 401
    assert await sessions_of(db, igor) == 0


# @scenario developer-access :: Email link for an unknown address
async def test_email_link_for_an_unknown_address(client, factory, smtp_sink, db):
    await factory.user(email="igor@lumen.dev")

    response = await request_link(client, "stranger@mail.com", language="en")

    assert response.status_code == 403
    assert response.json()["error"] == {"code": "access_denied", "message": ACCESS_DENIED}
    assert smtp_sink.messages == []
    assert await count(db, User) == 1
    assert await count(db, SignInToken) == 0


async def test_link_token_is_stored_hashed_for_24_hours(
    client, factory, smtp_sink, frozen_clock, db
):
    await factory.user(email="igor@lumen.dev")
    await request_link(client, "igor@lumen.dev")
    token = link_token(smtp_sink.messages[0])

    row = await db.scalar(select(SignInToken))
    assert row.token_hash == hash_token(token)
    assert token not in row.token_hash
    assert row.purpose == "sign_in"
    assert row.expires_at == frozen_clock() + timedelta(hours=24)


async def test_email_is_matched_without_case(client, factory, smtp_sink):
    await factory.user(email="igor@lumen.dev")

    response = await request_link(client, "  Igor@Lumen.DEV ")

    assert response.status_code == 200
    assert response.json() == {"email": "igor@lumen.dev"}
    assert len(smtp_sink.to("igor@lumen.dev")) == 1


async def test_closed_user_gets_no_letter(client, factory, smtp_sink):
    await factory.user(email="elena@lumen.dev", access="closed")

    response = await request_link(client, "elena@lumen.dev")

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "access_denied"
    assert smtp_sink.messages == []


async def test_link_of_a_user_closed_after_sending_does_not_sign_in(client, factory, smtp_sink, db):
    elena = await factory.user(email="elena@lumen.dev")
    await request_link(client, "elena@lumen.dev")
    token = link_token(smtp_sink.messages[0])
    elena.access = "closed"
    await db.commit()

    response = await open_link(client, token)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "access_denied"
    assert (await me(client)).status_code == 401


async def test_unknown_token_is_refused(client, factory):
    response = await open_link(client, "not-a-token")

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "link_expired"


async def test_malformed_email_is_refused(client, smtp_sink):
    response = await request_link(client, "not an email")

    assert response.status_code == 422
    assert smtp_sink.messages == []
