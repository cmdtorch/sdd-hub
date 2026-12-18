"""Who sees which project (teams "Project visibility through teams"), through the projects
API of the website: "My projects" and a project's page."""

from tests.projects.helpers import list_projects, names, project_page
from tests.teams.helpers import add_team_member, remove_team_member, set_project_teams

EVERY_PROJECT = [
    "Internal portal",
    "Lumen CRM",
    "Mobile Bank Lite",
    "Romashka site",
    "Warehouse Pro",
]


# @scenario teams :: Developer sees the union of team projects
async def test_developer_sees_the_union_of_team_projects(browser, lumen):
    as_anna = await browser(lumen.anna)

    response = await list_projects(as_anna)

    assert response.status_code == 200, response.text
    # Lumen CRM is open to both of Anna's teams and is listed once
    assert names(response) == ["Lumen CRM", "Mobile Bank Lite", "Romashka site"]
    for slug in ("lumen-crm", "mobile-bank-lite", "romashka-site"):
        assert (await project_page(as_anna, slug)).status_code == 200


# @scenario teams :: Developer without a team sees no project
async def test_developer_without_a_team_sees_no_project(browser, lumen):
    as_elena = await browser(lumen.elena)

    response = await list_projects(as_elena)

    assert response.status_code == 200
    assert response.json() == {"projects": []}
    for slug in ("lumen-crm", "internal-portal"):
        assert (await project_page(as_elena, slug)).status_code == 404


# @scenario teams :: Owned and member projects seen without a team
async def test_owned_and_member_projects_seen_without_a_team(browser, factory, lumen):
    await factory.project("Landing", owner=lumen.elena)
    await factory.project("Shop App", owner=lumen.oleg, members=[lumen.elena])
    await factory.project("Other shop", owner=lumen.oleg)
    as_elena = await browser(lumen.elena)

    response = await list_projects(as_elena)

    assert names(response) == ["Landing", "Shop App"]
    assert (await project_page(as_elena, "landing")).status_code == 200
    assert (await project_page(as_elena, "shop-app")).status_code == 200
    assert (await project_page(as_elena, "other-shop")).status_code == 404


# @scenario teams :: Hidden project answers not found
async def test_hidden_project_answers_not_found(browser, lumen):
    as_igor = await browser(lumen.igor)  # Billing: Lumen CRM, Romashka site

    response = await project_page(as_igor, "warehouse-pro")
    missing = await project_page(as_igor, "no-such-project")

    assert response.status_code == 404
    assert response.json() == {"error": {"code": "not_found", "message": "Page not found"}}
    assert missing.json() == response.json()
    assert "Warehouse Pro" not in names(await list_projects(as_igor))


# @scenario teams :: Administrator sees every project
async def test_administrator_sees_every_project(browser, lumen):
    as_oleg = await browser(lumen.oleg)  # in no team
    as_pavel = await browser(lumen.pavel)  # an administrator in Billing only

    assert names(await list_projects(as_oleg)) == EVERY_PROJECT
    assert names(await list_projects(as_pavel)) == EVERY_PROJECT
    assert (await project_page(as_pavel, "internal-portal")).status_code == 200


async def test_team_changes_take_effect_on_the_next_request(browser, lumen):
    as_elena = await browser(lumen.elena)
    admin = await browser(lumen.oleg)
    assert names(await list_projects(as_elena)) == []

    await add_team_member(admin, lumen.warehouse.id, lumen.elena.id)
    assert names(await list_projects(as_elena)) == ["Warehouse Pro"]

    await set_project_teams(admin, "internal-portal", [lumen.warehouse])
    assert names(await list_projects(as_elena)) == ["Internal portal", "Warehouse Pro"]

    await remove_team_member(admin, lumen.warehouse.id, lumen.elena.id)
    assert names(await list_projects(as_elena)) == []
    assert (await project_page(as_elena, "warehouse-pro")).status_code == 404


async def test_developers_do_not_manage_teams(browser, lumen):
    as_anna = await browser(lumen.anna)

    for response in (
        await as_anna.get("/api/web/admin/teams"),
        await as_anna.get(f"/api/web/admin/teams/{lumen.billing.id}"),
        await add_team_member(as_anna, lumen.warehouse.id, lumen.anna.id),
        await as_anna.get("/api/web/admin/projects"),
        await set_project_teams(as_anna, "lumen-crm", [lumen.warehouse]),
    ):
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "not_found"
    assert names(await list_projects(as_anna)) == ["Lumen CRM", "Mobile Bank Lite", "Romashka site"]


async def test_teams_api_needs_a_session(browser, lumen):
    anonymous = await browser(None)

    assert (await anonymous.get("/api/web/admin/teams")).status_code == 401
    assert (await anonymous.get("/api/web/admin/projects")).status_code == 401
