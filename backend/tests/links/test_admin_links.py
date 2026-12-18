"""The administrators' Links page (client-links spec, Admin links page)."""

from datetime import timedelta

import pytest

from tests.kit.helpers import send_answer
from tests.links.helpers import admin_links

SLUG = "lumen-crm"


@pytest.fixture
async def hub(db, factory, frozen_clock, oleg, pavel, anna, igor, elena, billing, mobile):
    """Links over four projects, the newest last:
    - Lumen CRM (Billing, Mobile): "Invoice export: details" by Anna, open, 1 of 7 sent;
      "Question draft" by Anna, closed, 0 of 2
    - Warehouse Pro (Warehouse): "Stock report" by Dmitry, open
    - Romashka site (Billing, Contractors): "Main page texts" by Elena, open, though Elena
      left Contractors and no longer sees the project
    - Internal portal (no team): "Staff roles" by Pavel, open
    """
    dmitry = await factory.user(email="dmitry@lumen.dev", name="Dmitry Orlov")
    warehouse = await factory.team("Warehouse", members=[dmitry])
    contractors = await factory.team("Contractors")
    lumen = await factory.project("Lumen CRM", owner=oleg, teams=[billing, mobile])
    stock = await factory.project("Warehouse Pro", owner=oleg, teams=[warehouse])
    romashka = await factory.project("Romashka site", owner=oleg, teams=[billing, contractors])
    portal = await factory.project("Internal portal", owner=pavel)

    invoices = await factory.change(lumen, "add-invoice-export", questions=11)
    links = {}
    links["details"] = await factory.link(
        invoices, range(1, 8), name="Invoice export: details", author=anna
    )
    await send_answer(db, links["details"], 1)
    frozen_clock.advance(timedelta(minutes=1))
    links["draft"] = await factory.link(
        invoices, [8, 9], name="Question draft", author=anna, closed=True
    )
    frozen_clock.advance(timedelta(minutes=1))
    links["stock"] = await factory.link(
        await factory.change(stock, "stock-report", questions=4),
        range(1, 5),
        name="Stock report",
        author=dmitry,
    )
    frozen_clock.advance(timedelta(minutes=1))
    links["landing"] = await factory.link(
        await factory.change(romashka, "landing-copy", questions=5),
        range(1, 6),
        name="Main page texts",
        author=elena,
    )
    frozen_clock.advance(timedelta(minutes=1))
    links["roles"] = await factory.link(
        await factory.change(portal, "staff-roles", questions=3),
        range(1, 4),
        name="Staff roles",
        author=pavel,
    )
    return {"links": links, "warehouse": warehouse, "contractors": contractors, "dmitry": dmitry}


def names(response) -> list[str]:
    return [row["name"] for row in response.json()["links"]]


async def test_every_link_listed(browser, oleg, hub, billing, mobile):
    response = await admin_links(await browser(oleg))

    assert response.status_code == 200
    body = response.json()
    assert names(response) == [
        "Staff roles",
        "Main page texts",
        "Stock report",
        "Question draft",
        "Invoice export: details",
    ]
    details = body["links"][-1]
    assert details["project"] == {"id": details["project"]["id"], "name": "Lumen CRM", "slug": SLUG}
    assert details["change"] == "add-invoice-export"
    assert details["changePath"] == "/p/lumen-crm/changes/add-invoice-export"
    assert [t["name"] for t in details["teams"]] == ["Billing", "Mobile"]
    assert details["author"]["name"] == "Anna Petrova"
    assert details["author"]["noAccess"] is False
    assert details["status"] == "open"
    assert (details["sent"], details["questions"]) == (1, 7)
    assert body["links"][0]["teams"] == []
    assert [t["name"] for t in body["teams"]] == [
        "Billing",
        "Contractors",
        "Mobile",
        "Warehouse",
    ]
    assert body["filters"] == {"team": None, "onlyOpen": False, "author": None, "project": None}


# @scenario client-links :: Team filter
async def test_team_filter(browser, oleg, hub):
    warehouse = hub["warehouse"]

    response = await admin_links(await browser(oleg), teamId=str(warehouse.id))

    assert response.status_code == 200
    assert names(response) == ["Stock report"]
    assert response.json()["filters"]["team"] == {"id": str(warehouse.id), "name": "Warehouse"}


async def test_team_filter_with_projects_of_several_teams(browser, oleg, hub, billing):
    response = await admin_links(await browser(oleg), teamId=str(billing.id))

    assert names(response) == ["Main page texts", "Question draft", "Invoice export: details"]


# @scenario client-links :: Only open filter
async def test_only_open_filter(browser, frozen_clock, oleg, hub):
    # "Stock report" expired meanwhile: lazily closed before listing.
    frozen_clock.advance(timedelta(days=7) - timedelta(minutes=2))

    response = await admin_links(await browser(oleg), open="true")
    every = await admin_links(await browser(oleg))

    assert names(response) == ["Staff roles", "Main page texts"]
    assert response.json()["filters"]["onlyOpen"] is True
    statuses = {row["name"]: (row["status"], row["closeReason"]) for row in every.json()["links"]}
    assert statuses["Stock report"] == ("closed", "expired")
    assert statuses["Question draft"] == ("closed", "manual")


# @scenario client-links :: Links of one author
async def test_links_of_one_author(browser, oleg, anna, hub):
    as_oleg = await browser(oleg)

    response = await admin_links(as_oleg, authorId=str(anna.id))
    removed = await admin_links(as_oleg)

    assert names(response) == ["Question draft", "Invoice export: details"]
    assert response.json()["filters"]["author"] == {
        "id": str(anna.id),
        "name": "Anna Petrova",
        "email": "anna@lumen.dev",
    }
    assert len(names(removed)) == 5
    assert removed.json()["filters"]["author"] is None


async def test_links_of_one_project(browser, oleg, hub):
    response = await admin_links(await browser(oleg), project=SLUG)

    assert names(response) == ["Question draft", "Invoice export: details"]
    assert response.json()["filters"]["project"]["name"] == "Lumen CRM"


async def test_filters_combine(browser, oleg, anna, hub):
    response = await admin_links(await browser(oleg), authorId=str(anna.id), open="true")

    assert names(response) == ["Invoice export: details"]


async def test_unknown_filter_values(browser, oleg, hub):
    as_oleg = await browser(oleg)

    for params in (
        {"teamId": "999999"},
        {"teamId": "x"},
        {"authorId": "999999"},
        {"project": "no"},
    ):
        response = await admin_links(as_oleg, **params)

        assert response.status_code == 422, params
        assert response.json()["error"]["code"] == "invalid"


# @scenario client-links :: Author without access marked
async def test_author_without_access_marked(browser, oleg, hub):
    response = await admin_links(await browser(oleg))

    rows = {row["name"]: row for row in response.json()["links"]}
    landing = rows["Main page texts"]
    assert landing["author"]["name"] == "Elena Sokolova"
    assert landing["author"]["noAccess"] is True
    assert landing["status"] == "open"
    assert rows["Staff roles"]["author"]["noAccess"] is False  # an administrator sees all
    assert rows["Stock report"]["author"]["noAccess"] is False


async def test_developers_do_not_have_the_page(browser, anna, hub):
    assert (await admin_links(await browser(anna))).status_code == 404
    assert (await admin_links(await browser(None))).status_code == 401
