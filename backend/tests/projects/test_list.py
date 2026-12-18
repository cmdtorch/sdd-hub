"""My projects: the list with search (specs/projects: Project list)."""

from tests.kit.helpers import send_answer
from tests.projects.helpers import list_projects, names, project_page


async def _world(factory, anna, billing, mobile, oleg):
    await factory.project("Lumen CRM", owner=oleg, teams=[billing])
    await factory.project("Mobile Bank Lite", owner=oleg, teams=[mobile])
    await factory.project("Warehouse Pro", owner=oleg, members=[anna])
    await factory.project("Hidden", owner=oleg)


# @scenario projects :: Search narrows the list
async def test_search_narrows_the_list(browser, factory, anna, billing, mobile, oleg):
    await _world(factory, anna, billing, mobile, oleg)
    as_anna = await browser(anna)

    assert names(await list_projects(as_anna)) == ["Lumen CRM", "Mobile Bank Lite", "Warehouse Pro"]
    for typed in ("lum", "LUM", "Lum"):
        assert names(await list_projects(as_anna, typed)) == ["Lumen CRM"]
    assert names(await list_projects(as_anna, "ar")) == ["Warehouse Pro"]


# @scenario projects :: Search without match
async def test_search_without_match(browser, factory, anna, billing, mobile, oleg):
    await _world(factory, anna, billing, mobile, oleg)
    as_anna = await browser(anna)

    response = await list_projects(as_anna, "zzz")

    assert response.status_code == 200
    assert response.json()["projects"] == []


async def test_search_treats_wildcards_as_text(browser, factory, anna, billing, mobile, oleg):
    await _world(factory, anna, billing, mobile, oleg)
    as_anna = await browser(anna)

    assert names(await list_projects(as_anna, "%")) == []
    assert names(await list_projects(as_anna, "_")) == []


# @scenario projects :: Empty project list
async def test_empty_project_list(browser, factory, anna, oleg):
    await factory.project("Hidden", owner=oleg)
    as_anna = await browser(anna)

    response = await list_projects(as_anna)

    assert response.status_code == 200
    assert response.json() == {"projects": []}


# @scenario projects :: Open a project
async def test_open_a_project(browser, factory, anna, billing, mobile, oleg):
    await _world(factory, anna, billing, mobile, oleg)
    as_anna = await browser(anna)

    row = next(
        p for p in (await list_projects(as_anna)).json()["projects"] if p["name"] == "Lumen CRM"
    )
    page = await project_page(as_anna, row["slug"])

    assert row["slug"] == "lumen-crm"
    assert page.status_code == 200
    assert page.json()["project"]["name"] == "Lumen CRM"


async def test_list_row_counts(browser, factory, anna, oleg, frozen_clock):
    project = await factory.project("Lumen CRM", owner=anna)
    change = await factory.change(
        project,
        "add-export",
        questions=[{"number": 1}, {"number": 2, "answer": "A"}, {"number": 3}],
    )
    await factory.change(project, "old", questions=1, archived_at=frozen_clock())
    link = await factory.link(change, questions=[3])
    await send_answer(factory.session, link, 3)
    as_anna = await browser(anna)

    [row] = (await list_projects(as_anna)).json()["projects"]

    assert row["activeChanges"] == 1
    assert row["unanswered"] == 1
    assert row["archived"] is False
    assert row["lastUploadAt"] == frozen_clock().isoformat()


async def test_list_needs_a_session(client):
    assert (await client.get("/api/web/projects")).status_code == 401
