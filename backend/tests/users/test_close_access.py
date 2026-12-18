"""Closing a user's access (developer-access "Closing a user's access")."""

import pytest
from sqlalchemy import select

from hub.links_lifetime import is_open
from hub.models import Link, Session
from tests.auth.helpers import (
    ACCESS_DENIED,
    LINK_EXPIRED,
    github_sign_in,
    link_token,
    me,
    open_link,
    request_link,
    sessions_of,
)
from tests.client.helpers import answer, link_page, send
from tests.kit.helpers import get_pending
from tests.links.helpers import change_page
from tests.users.helpers import close_access, reload_user, user_page


@pytest.fixture
async def elena(factory):
    return await factory.user(email="elena@lumen.dev", name="Elena Sokolova")


# @scenario developer-access :: Closed user is signed out
@pytest.mark.parametrize("closer", ["oleg", "pavel"])
async def test_closed_user_is_signed_out(
    browser,
    db,
    oleg,
    pavel,
    elena,
    github,
    smtp_sink,
    closer,
):
    elena_browser = await browser(elena)
    assert (await me(elena_browser)).status_code == 200
    admin = await browser({"oleg": oleg, "pavel": pavel}[closer])

    response = await close_access(admin, elena)

    assert response.status_code == 200, response.text
    assert response.json()["access"] == "closed"
    assert (await me(elena_browser)).status_code == 401
    elena_now = await reload_user(db, "elena@lumen.dev")
    assert elena_now.access == "closed"
    assert elena_now.access_closed_at is not None

    fresh = await browser()
    denied = await request_link(fresh, "elena@lumen.dev")
    assert denied.status_code == 403
    assert denied.json()["error"]["message"] == ACCESS_DENIED
    assert smtp_sink.to("elena@lumen.dev") == []

    github.account("elena@lumen.dev")
    callback = await github_sign_in(fresh)
    assert callback.headers["location"] == "/login?error=access_denied"
    assert (await me(fresh)).status_code == 401


async def test_closing_ends_every_session_and_unused_link(browser, db, oleg, elena, smtp_sink):
    elena_id = elena.id
    first = await browser(elena)
    second = await browser(elena)
    await request_link(await browser(), "elena@lumen.dev")
    unused = link_token(smtp_sink.to("elena@lumen.dev")[0])

    await close_access(await browser(oleg), elena)

    assert (await me(first)).status_code == 401
    assert (await me(second)).status_code == 401
    assert await sessions_of(db, elena) == 2
    revoked = await db.scalars(select(Session.revoked_at).where(Session.user_id == elena_id))
    assert all(at is not None for at in revoked)
    opened = await open_link(await browser(), unused)
    assert opened.status_code == 400
    assert opened.json()["error"]["message"] == LINK_EXPIRED


# @scenario developer-access :: Closing needs confirmation
@pytest.mark.parametrize("confirm", [None, False])
async def test_closing_needs_confirmation(browser, db, oleg, elena, confirm):
    elena_browser = await browser(elena)
    admin = await browser(oleg)

    response = await close_access(admin, elena, confirm=confirm)

    assert response.status_code == 422, response.text
    assert response.json()["error"]["code"] == "confirmation_required"
    assert (await reload_user(db, "elena@lumen.dev")).access == "open"
    assert (await me(elena_browser)).status_code == 200


# @scenario developer-access :: Links of a closed user keep working
async def test_links_of_a_closed_user_keep_working(browser, client, db, factory, oleg, elena):
    project = await factory.project("Landing", owner=elena)
    change = await factory.change(project, "landing-texts", questions=2)
    link = await factory.link(change, questions=[1, 2], name="Landing texts", author=elena)

    assert (await close_access(await browser(oleg), elena)).status_code == 200

    query = select(Link).where(Link.id == link.id).execution_options(populate_existing=True)
    link = await db.scalar(query)
    assert is_open(link)
    opened = await link_page(client, link.token)
    assert opened.status_code == 200, opened.text
    assert opened.json()["link"]["status"] == "open"

    # The client answers and sends on "Landing texts" through the client API.
    answered = await answer(client, link.token, 1, ["B"])
    assert answered.status_code == 200, answered.text
    sent = await send(client, link.token)
    assert sent.status_code == 200, sent.text
    assert sent.json()["link"]["status"] == "open"
    assert sent.json()["progress"]["sent"] == 1

    pending = await get_pending(client, project.plain_token)
    assert pending.status_code == 200
    [entry] = pending.json()["changes"]
    assert entry["change"] == "landing-texts"
    [question] = entry["questions"]
    assert question["number"] == 1
    assert question["answerId"].startswith("a-")
    page = (await change_page(await browser(oleg), project.slug, "landing-texts")).json()
    assert page["links"][0]["name"] == "Landing texts"
    assert page["links"][0]["status"] == "open"
    assert page["links"][0]["sent"] == 1
    assert page["questions"][0]["clientAnswer"]["letters"] == ["B"]


# @scenario developer-access :: Other administrator cannot close an administrator's access
async def test_other_administrator_cannot_close_an_administrators_access(
    browser, db, factory, oleg, pavel
):
    anna = await factory.admin(email="anna@lumen.dev", name="Anna Petrova")
    anna_browser = await browser(anna)
    client = await browser(pavel)

    page = await user_page(client, anna)
    assert page.json()["can"]["closeAccess"] is False
    refused = await close_access(client, anna)

    assert refused.status_code == 403, refused.text
    assert refused.json()["error"]["code"] == "forbidden"
    assert (await reload_user(db, "anna@lumen.dev")).access == "open"
    assert (await me(anna_browser)).status_code == 200

    assert (await user_page(await browser(oleg), anna)).json()["can"]["closeAccess"] is True
    assert (await close_access(await browser(oleg), anna)).status_code == 200
    assert (await me(anna_browser)).status_code == 401


async def test_closing_twice_is_harmless(browser, db, oleg, elena):
    admin = await browser(oleg)

    assert (await close_access(admin, elena)).status_code == 200
    again = await close_access(admin, elena)

    assert again.status_code == 200
    assert again.json()["access"] == "closed"
