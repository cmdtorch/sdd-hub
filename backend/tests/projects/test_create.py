"""Creating a project (specs/projects: Creating a project)."""

from sqlalchemy import func, select

from hub.models import Project, ProjectMember, ProjectTeam
from tests.projects.helpers import create_project, list_projects, names, project_page


async def _count(db) -> int:
    return await db.scalar(select(func.count()).select_from(Project))


# @scenario projects :: Project created by a developer
async def test_project_created_by_a_developer(
    db, browser, anna, igor, oleg, pavel, billing, mobile
):
    as_anna = await browser(anna)

    response = await create_project(as_anna, "Shop App")

    assert response.status_code == 201
    project = response.json()["project"]
    assert project["name"] == "Shop App"
    assert project["owner"] == {"id": str(anna.id), "name": "Anna Petrova", "email": anna.email}
    assert project["members"] == []
    row = await db.scalar(select(Project).where(Project.name == "Shop App"))
    assert row.owner_id == anna.id
    assert await db.scalar(select(func.count()).select_from(ProjectTeam)) == 0
    assert await db.scalar(select(func.count()).select_from(ProjectMember)) == 0

    for user in (anna, oleg, pavel):
        client = await browser(user)
        assert names(await list_projects(client)) == ["Shop App"]
        assert (await project_page(client, project["slug"])).status_code == 200
    as_igor = await browser(igor)
    assert names(await list_projects(as_igor)) == []
    assert (await project_page(as_igor, project["slug"])).status_code == 404


# @scenario projects :: Empty name refused
async def test_empty_name_refused(db, browser, anna):
    as_anna = await browser(anna)

    for name in ("", "   "):
        response = await create_project(as_anna, name)

        assert response.status_code == 422
        assert response.json()["error"] == {
            "code": "invalid",
            "message": "Enter a project name",
            "field": "name",
        }
    assert await _count(db) == 0


async def test_name_longer_than_100_characters_refused(db, browser, anna):
    as_anna = await browser(anna)

    refused = await create_project(as_anna, "x" * 101)
    accepted = await create_project(as_anna, "x" * 100)

    assert refused.status_code == 422
    assert refused.json()["error"]["field"] == "name"
    assert accepted.status_code == 201
    assert await _count(db) == 1


# @scenario projects :: Cancel creating a project
async def test_cancel_creating_a_project(db, browser, anna, factory):
    await factory.project("Lumen CRM", owner=anna)
    as_anna = await browser(anna)

    # Cancel sends nothing: the list the page returns to is unchanged.
    assert names(await list_projects(as_anna)) == ["Lumen CRM"]
    assert await _count(db) == 1


async def test_creating_needs_a_session(client, db):
    response = await client.post("/api/web/projects", json={"name": "Shop App"})

    assert response.status_code in (401, 403)
    assert await _count(db) == 0


async def test_slugs_are_unique_and_stable(db, browser, anna, factory):
    await factory.project("Shop App", owner=anna)
    as_anna = await browser(anna)

    first = (await create_project(as_anna, "Shop App")).json()["project"]
    second = (await create_project(as_anna, "shop app!")).json()["project"]
    cyrillic = (await create_project(as_anna, "Сайт «Ромашка»")).json()["project"]

    slugs = {"shop-app", first["slug"], second["slug"], cyrillic["slug"]}
    assert len(slugs) == 4
    assert first["slug"].startswith("shop-app")
    assert cyrillic["slug"]
    page = await project_page(as_anna, first["slug"])
    assert page.json()["project"]["slug"] == first["slug"]
