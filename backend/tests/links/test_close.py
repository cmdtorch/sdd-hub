"""Closing a link and its life (client-links spec, Closing a link, Automatic closing, Author
losing access)."""

from datetime import timedelta

from hub.links_lifetime import is_open
from tests.client.helpers import answer, send
from tests.kit.helpers import get_pending, send_answer
from tests.links.helpers import change_page, close_link, create_link, links_of, questions_on
from tests.users.helpers import set_teams

SLUG = "lumen-crm"
CHANGE = "add-invoice-export"


# @scenario client-links :: Colleague closes a link
async def test_colleague_closes_a_link(db, browser, frozen_clock, anna, igor, change, details):
    await send_answer(db, details, 1, ["A"])
    as_igor = await browser(igor)

    response = await close_link(as_igor, details.id)

    assert response.status_code == 200
    body = response.json()["link"]
    assert body["status"] == "closed"
    assert body["closeReason"] == "manual"
    assert body["sent"] == 1
    [link] = await links_of(db, change.id)
    assert not is_open(link)
    assert link.closed_at == frozen_clock.current
    assert link.close_reason == "manual"
    assert link.closed_by_id == igor.id
    assert await questions_on(db, link.id, open_only=True) == []
    page = (await change_page(as_igor, SLUG, CHANGE)).json()
    assert page["links"][0]["status"] == "closed"
    # Its sent answers stay.
    assert page["questions"][0]["clientAnswer"]["letters"] == ["A"]


async def test_administrator_closes_a_link(db, browser, oleg, change, details):
    response = await close_link(await browser(oleg), details.id)

    assert response.status_code == 200
    [link] = await links_of(db, change.id)
    assert link.close_reason == "manual" and link.closed_by_id == oleg.id


# @scenario client-links :: Close cancelled
async def test_close_cancelled(db, browser, igor, change, details):
    as_igor = await browser(igor)

    for confirm in (None, False):
        response = await close_link(as_igor, details.id, confirm=confirm)

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "confirmation_required"
    [link] = await links_of(db, change.id)
    assert is_open(link)
    assert await questions_on(db, link.id, open_only=True) == list(range(1, 8))


async def test_closed_link_never_reopens(db, browser, frozen_clock, igor, change, details):
    as_igor = await browser(igor)
    await close_link(as_igor, details.id)
    frozen_clock.advance(timedelta(hours=1))

    again = await close_link(as_igor, details.id)

    assert again.status_code == 409
    assert again.json()["error"]["code"] == "link_closed"
    [link] = await links_of(db, change.id)
    assert link.closed_at == frozen_clock.current - timedelta(hours=1)


async def test_hidden_project_cannot_close(db, browser, factory, change, details):
    stranger = await factory.user(email="stranger@example.com")

    hidden = await close_link(await browser(stranger), details.id)
    unknown = await close_link(await browser(stranger), 999_999)

    assert hidden.status_code == 404 and unknown.status_code == 404
    [link] = await links_of(db, change.id)
    assert is_open(link)


# @scenario client-links :: Link expires
async def test_link_expires(db, browser, frozen_clock, anna, change):
    as_anna = await browser(anna)
    created = (await create_link(as_anna, SLUG, CHANGE, "Logo", [9])).json()["link"]
    frozen_clock.advance(timedelta(days=7))

    page = (await change_page(as_anna, SLUG, CHANGE)).json()

    [row] = page["links"]
    assert row["id"] == created["id"]
    assert row["status"] == "closed"
    assert row["closeReason"] == "expired"
    [link] = await links_of(db, change.id)
    assert link.close_reason == "expired"
    assert link.closed_at == link.expires_at
    assert await questions_on(db, link.id, open_only=True) == []
    # The question is free for a new link.
    assert (await create_link(as_anna, SLUG, CHANGE, "Logo again", [9])).status_code == 201


# @scenario client-links :: Link still open before 7 days
async def test_link_still_open_before_7_days(db, browser, frozen_clock, anna, change):
    as_anna = await browser(anna)
    await create_link(as_anna, SLUG, CHANGE, "Logo", [9])
    frozen_clock.advance(timedelta(days=6, hours=23))

    page = (await change_page(as_anna, SLUG, CHANGE)).json()
    again = await create_link(as_anna, SLUG, CHANGE, "Logo again", [9])

    assert page["links"][0]["status"] == "open"
    assert page["links"][0]["closeReason"] is None
    assert again.status_code == 409
    [link] = await links_of(db, change.id)
    assert link.closed_at is None


# @scenario client-links :: Author removed from the team
async def test_author_removed_from_the_team(
    db, browser, factory, frozen_clock, oleg, elena, contractors, billing
):
    romashka = await factory.project("Romashka site", owner=oleg, teams=[contractors])
    landing = await factory.change(romashka, "landing-copy", questions=5)
    as_elena = await browser(elena)
    created = await create_link(as_elena, "romashka-site", "landing-copy", "Main page texts", [1])
    assert created.status_code == 201

    removed = await set_teams(await browser(oleg), elena, [billing])
    assert removed.status_code == 200
    [link] = await links_of(db, landing.id)
    client = await browser()

    # The client answers and sends through the client API of the link.
    answered = await answer(client, link.token, 1, ["B"])
    assert answered.status_code == 200, answered.text
    sent = await send(client, link.token)
    assert sent.status_code == 200, sent.text
    assert sent.json()["link"]["status"] == "open"
    assert sent.json()["progress"]["sent"] == 1

    [link] = await links_of(db, landing.id)
    assert is_open(link)
    page = (await change_page(await browser(oleg), "romashka-site", "landing-copy")).json()
    assert page["links"][0]["status"] == "open"
    assert page["links"][0]["sent"] == 1
    assert page["questions"][0]["clientAnswer"]["letters"] == ["B"]
    assert page["questions"][0]["clientAnswer"]["link"]["name"] == "Main page texts"
    pending = (await get_pending(client, romashka.plain_token)).json()["changes"]
    assert [entry["change"] for entry in pending] == ["landing-copy"]
    assert [q["number"] for q in pending[0]["questions"]] == [1]
