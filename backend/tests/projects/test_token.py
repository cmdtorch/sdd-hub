"""The project token: shown once, masked afterwards, reissued (specs/projects)."""

from sqlalchemy import select

from hub.models import Project
from tests.kit.helpers import get_pending
from tests.projects.helpers import create_project, list_projects, project_page, reissue


def _no_token_in(response, token: str) -> None:
    assert token not in response.text
    assert token[4:] not in response.text


# @scenario projects :: Token revealed after creation
async def test_token_revealed_after_creation(db, browser, anna):
    as_anna = await browser(anna)

    body = (await create_project(as_anna, "Shop App")).json()

    token = body["token"]
    assert token.startswith("hub_") and len(token) == 4 + 43
    assert body["hubUrl"] == "http://testserver"
    assert body["connect"] == [
        "export SDD_HUB_URL=http://testserver",
        f"export SDD_HUB_TOKEN={token}",
    ]
    row = await db.scalar(select(Project).where(Project.name == "Shop App"))
    assert row.token_hash != token and token not in row.token_hash
    assert row.token_last4 == token[-4:]


# @scenario projects :: Token masked afterwards
async def test_token_masked_afterwards(browser, anna, oleg):
    as_anna = await browser(anna)
    body = (await create_project(as_anna, "Shop App")).json()
    token, slug = body["token"], body["project"]["slug"]
    assert body["project"]["token"] == {"masked": "…" + token[-4:], "last4": token[-4:]}

    page = await project_page(as_anna, slug)
    listed = await list_projects(as_anna)
    as_admin = await browser(oleg)
    admin_page = await project_page(as_admin, slug)

    assert page.status_code == 200
    assert page.json()["project"]["token"] == {"masked": "…" + token[-4:], "last4": token[-4:]}
    assert "token" not in page.json()
    for response in (page, listed, admin_page):
        _no_token_in(response, token)


# @scenario projects :: Revealed token works for the kit
async def test_revealed_token_works_for_the_kit(client, browser, anna):
    as_anna = await browser(anna)
    token = (await create_project(as_anna, "Shop App")).json()["token"]

    response = await get_pending(client, token)

    assert response.status_code == 200


# @scenario projects :: Token reissued
async def test_token_reissued(client, db, browser, anna, igor, billing, factory):
    project = await factory.project("Lumen CRM", owner=anna, teams=[billing])
    old = project.plain_token
    as_igor = await browser(igor)  # a developer who sees the project, not its owner

    response = await reissue(as_igor, "lumen-crm")

    assert response.status_code == 200
    body = response.json()
    new = body["token"]
    assert new != old and new.startswith("hub_")
    assert body["connect"][1] == f"export SDD_HUB_TOKEN={new}"
    assert body["project"]["token"]["last4"] == new[-4:]
    assert (await get_pending(client, old)).status_code == 401
    assert (await get_pending(client, new)).status_code == 200
    _no_token_in(await project_page(as_igor, "lumen-crm"), new)


# @scenario projects :: Reissue cancelled
async def test_reissue_cancelled(client, browser, anna, factory):
    project = await factory.project("Lumen CRM", owner=anna)
    as_anna = await browser(anna)

    for confirm in (None, False):
        response = await reissue(as_anna, "lumen-crm", confirm=confirm)

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "confirmation_required"
    assert (await get_pending(client, project.plain_token)).status_code == 200


async def test_reissue_refused_to_who_does_not_see_the_project(
    client, browser, anna, igor, factory
):
    project = await factory.project("Lumen CRM", owner=anna)
    as_igor = await browser(igor)

    response = await reissue(as_igor, "lumen-crm")

    assert response.status_code == 404
    assert (await get_pending(client, project.plain_token)).status_code == 200
