"""The Teams page (teams "Teams page")."""

from sqlalchemy import func, select

from hub.models import Team
from tests.teams.helpers import create_team, names, team_page, team_row, teams_page


async def _team_count(db) -> int:
    return await db.scalar(select(func.count()).select_from(Team))


async def test_teams_listed_with_members_and_projects(browser, lumen):
    admin = await browser(lumen.oleg)

    response = await teams_page(admin)

    assert response.status_code == 200, response.text
    page = response.json()
    assert names(page["teams"]) == ["Billing", "Mobile", "Warehouse"]
    billing = team_row(page, "Billing")
    assert billing["id"] == str(lumen.billing.id)
    assert (billing["memberCount"], billing["projectCount"]) == (3, 2)
    assert names(billing["members"]) == ["Anna Petrova", "Igor Volkov", "Pavel Zaitsev"]
    assert billing["members"][0] == {
        "id": str(lumen.anna.id),
        "name": "Anna Petrova",
        "email": "anna@lumen.dev",
        "role": "developer",
        "access": "open",
    }
    assert names(billing["projects"]) == ["Lumen CRM", "Romashka site"]
    assert billing["projects"][0] == {
        "id": str(lumen.crm.id),
        "name": "Lumen CRM",
        "slug": "lumen-crm",
        "archived": False,
    }
    mobile = team_row(page, "Mobile")
    assert names(mobile["projects"]) == ["Lumen CRM", "Mobile Bank Lite"]
    assert mobile["memberCount"] == 2


# @scenario teams :: Team created
async def test_team_created(browser, db, lumen):
    admin = await browser(lumen.oleg)

    response = await create_team(admin, "  Contractors ")

    assert response.status_code == 201, response.text
    team = response.json()["team"]
    assert team["name"] == "Contractors"
    assert (team["memberCount"], team["projectCount"]) == (0, 0)
    assert (team["members"], team["projects"]) == ([], [])
    row = team_row((await teams_page(admin)).json(), "Contractors")
    assert row["id"] == team["id"]
    assert (row["memberCount"], row["projectCount"], row["members"], row["projects"]) == (
        0,
        0,
        [],
        [],
    )
    assert await _team_count(db) == 4


# @scenario teams :: Duplicate team name
async def test_duplicate_team_name(browser, db, lumen):
    admin = await browser(lumen.oleg)

    for name in ("Billing", "billing", " BILLING "):
        response = await create_team(admin, name)

        assert response.status_code == 409, name
        assert response.json() == {
            "error": {
                "code": "name_taken",
                "message": "A team with this name exists",
                "field": "name",
            }
        }
    assert await _team_count(db) == 3


async def test_empty_team_name_refused(browser, db, lumen):
    admin = await browser(lumen.oleg)

    for name in ("", "   "):
        response = await create_team(admin, name)

        assert response.status_code == 422
        assert response.json() == {
            "error": {"code": "invalid", "message": "Enter a team name", "field": "name"}
        }
    assert await _team_count(db) == 3


# @scenario teams :: Project without teams noted
async def test_project_without_teams_noted(browser, lumen):
    admin = await browser(lumen.oleg)

    page = (await teams_page(admin)).json()

    assert page["projectsWithoutTeams"] == [
        {
            "id": str(lumen.portal.id),
            "name": "Internal portal",
            "slug": "internal-portal",
            "archived": False,
        }
    ]
    # "Open access" leads to the admin project page of that address
    opened = await admin.get(f"/api/web/admin/projects/{page['projectsWithoutTeams'][0]['slug']}")
    assert opened.status_code == 200
    assert opened.json()["project"]["name"] == "Internal portal"
    assert opened.json()["project"]["teams"] == []


# @scenario teams :: Open a team
async def test_open_a_team(browser, lumen):
    admin = await browser(lumen.oleg)
    row = team_row((await teams_page(admin)).json(), "Billing")

    response = await team_page(admin, row["id"])

    assert response.status_code == 200
    assert response.json()["team"]["name"] == "Billing"


async def test_unknown_team_not_found(browser, lumen):
    admin = await browser(lumen.oleg)

    for team_id in ("999999", "abc"):
        response = await team_page(admin, team_id)
        assert response.status_code == 404
        assert response.json()["error"] == {"code": "not_found", "message": "Page not found"}
