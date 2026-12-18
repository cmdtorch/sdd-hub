"""Archiving a project (specs/projects: Archiving a project)."""

from datetime import timedelta

from sqlalchemy import select

from hub.models import Change, Link, Project
from tests.kit.helpers import get_pending, open_link_questions
from tests.projects.helpers import archive, list_projects, project_page


async def _lumen(factory, billing, oleg):
    project = await factory.project("Lumen CRM", owner=oleg, teams=[billing])
    first = await factory.change(project, "add-export", questions=3)
    second = await factory.change(project, "add-import", questions=2)
    links = [
        await factory.link(first, questions=[1]),
        await factory.link(second, questions=[1, 2]),
    ]
    closed = await factory.link(first, questions=[2], closed=True, close_reason="manual")
    return project, first, second, links, closed


async def _reload_links(db, change_id: int) -> list[Link]:
    query = (
        select(Link)
        .where(Link.change_id == change_id)
        .order_by(Link.id)
        .execution_options(populate_existing=True)
    )
    return list(await db.scalars(query))


async def _archived_at(db, project_id: int):
    query = select(Project.archived_at).where(Project.id == project_id)
    return await db.scalar(query)


# @scenario projects :: Project archived
async def test_project_archived(client, db, browser, factory, anna, billing, oleg, frozen_clock):
    project, first, second, links, closed = await _lumen(factory, billing, oleg)
    first_id, second_id, project_id = first.id, second.id, project.id
    as_anna = await browser(anna)

    response = await archive(as_anna, "lumen-crm")

    assert response.status_code == 200
    assert response.json()["project"]["archived"] is True
    rows = await _reload_links(db, first_id) + await _reload_links(db, second_id)
    by_id = {r.id: r for r in rows}
    for link in links:
        row = by_id[link.id]
        assert row.close_reason == "project archived"
        assert row.closed_at == frozen_clock()
        assert row.closed_by_id == anna.id
        assert await open_link_questions(db, link.id) == []
    assert by_id[closed.id].close_reason == "manual"
    # Changes are kept; the list marks the project; the kit keeps working.
    changes = await db.scalars(select(Change).where(Change.project_id == project_id))
    assert sorted(c.name for c in changes) == ["add-export", "add-import"]
    [row] = (await list_projects(as_anna)).json()["projects"]
    assert row["archived"] is True
    assert (await get_pending(client, project.plain_token)).status_code == 200


async def test_archiving_closes_expired_links_as_expired(
    db, browser, factory, anna, billing, oleg, frozen_clock
):
    project = await factory.project("Lumen CRM", owner=oleg, teams=[billing])
    change = await factory.change(project, "add-export", questions=1)
    link = await factory.link(change, questions=[1], expires_at=frozen_clock() + timedelta(hours=1))
    frozen_clock.advance(timedelta(hours=2))

    await archive(await browser(anna), "lumen-crm")

    [row] = await _reload_links(db, change.id)
    assert row.id == link.id
    assert row.close_reason == "expired"


# @scenario projects :: No new links in an archived project
async def test_no_new_links_in_an_archived_project(browser, factory, anna, billing, oleg):
    await factory.project("Lumen CRM", owner=oleg, teams=[billing])
    as_anna = await browser(anna)
    before = (await project_page(as_anna, "lumen-crm")).json()["project"]

    await archive(as_anna, "lumen-crm")
    after = (await project_page(as_anna, "lumen-crm")).json()["project"]

    assert before["canCreateLinks"] is True
    assert after["archived"] is True
    assert after["archivedAt"] is not None
    assert after["canCreateLinks"] is False
    # The `409` on a link creation request belongs to the links API (tasks group 10).


# @scenario projects :: Archive cancelled
async def test_archive_cancelled(db, browser, factory, anna, billing, oleg):
    project, first, second, links, _ = await _lumen(factory, billing, oleg)
    as_anna = await browser(anna)

    for confirm in (None, False):
        response = await archive(as_anna, "lumen-crm", confirm=confirm)

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "confirmation_required"
    assert await _archived_at(db, project.id) is None
    rows = await _reload_links(db, first.id) + await _reload_links(db, second.id)
    assert [r.closed_at for r in rows if r.id in {link.id for link in links}] == [None, None]


async def test_archive_refused_to_who_does_not_see_the_project(db, browser, factory, anna, oleg):
    project = await factory.project("Lumen CRM", owner=oleg)

    response = await archive(await browser(anna), "lumen-crm")

    assert response.status_code == 404
    assert await _archived_at(db, project.id) is None
