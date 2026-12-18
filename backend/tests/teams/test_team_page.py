"""A team's page (teams "Team page")."""

from sqlalchemy import func, select

from hub.models import Project, ProjectTeam, TeamMember
from tests.projects.helpers import list_projects
from tests.projects.helpers import names as project_names
from tests.teams.helpers import (
    add_team_member,
    delete_team,
    names,
    remove_team_member,
    rename_team,
    team_candidates,
    team_page,
    team_row,
    teams_page,
)
from tests.users.helpers import user_page, users_page


# @scenario teams :: Member added
async def test_member_added(browser, factory, lumen):
    admin = await browser(lumen.oleg)
    as_maria = await browser(lumen.maria)
    assert "Romashka site" not in project_names(await list_projects(as_maria))

    response = await add_team_member(admin, lumen.billing.id, lumen.maria.id)

    assert response.status_code == 200, response.text
    team = response.json()["team"]
    assert names(team["members"]) == ["Anna Petrova", "Igor Volkov", "Maria Kim", "Pavel Zaitsev"]
    assert team["memberCount"] == 4
    assert project_names(await list_projects(as_maria)) == [
        "Lumen CRM",
        "Mobile Bank Lite",
        "Romashka site",
        "Warehouse Pro",
    ]
    again = await add_team_member(admin, lumen.billing.id, lumen.maria.id)
    assert again.status_code == 200
    assert again.json()["team"]["memberCount"] == 4


async def test_add_member_candidates_are_users_not_in_the_team(browser, factory, lumen):
    await factory.user(email="gone@lumen.dev", name="Gone User", access="closed")
    admin = await browser(lumen.oleg)

    everyone = await team_candidates(admin, lumen.billing.id)
    found = await team_candidates(admin, lumen.billing.id, "MAR")

    assert everyone.status_code == 200
    assert names(everyone.json()["users"]) == [
        "Elena Sokolova",
        "Maria Kim",
        "Oleg Smirnov",
        "Sergei Orlov",
    ]
    assert found.json()["users"] == [
        {
            "id": str(lumen.maria.id),
            "name": "Maria Kim",
            "email": "maria@lumen.dev",
            "role": "developer",
        }
    ]


async def test_add_unknown_member_refused(browser, factory, lumen):
    closed = await factory.user(email="gone@lumen.dev", name="Gone User", access="closed")
    admin = await browser(lumen.oleg)

    for user_id in ("999999", "x", closed.id):
        response = await add_team_member(admin, lumen.billing.id, user_id)
        assert response.status_code == 422
        assert response.json()["error"]["field"] == "userId"
    assert (await team_page(admin, lumen.billing.id)).json()["team"]["memberCount"] == 3


# @scenario teams :: Member removed
async def test_member_removed(browser, lumen):
    admin = await browser(lumen.oleg)
    as_igor = await browser(lumen.igor)
    assert project_names(await list_projects(as_igor)) == ["Lumen CRM", "Romashka site"]

    response = await remove_team_member(admin, lumen.billing.id, lumen.igor.id)

    assert response.status_code == 200, response.text
    assert names(response.json()["team"]["members"]) == ["Anna Petrova", "Pavel Zaitsev"]
    # Igor owns Lumen CRM; he saw Romashka site only through Billing
    assert project_names(await list_projects(as_igor)) == ["Lumen CRM"]
    assert (await as_igor.get("/api/web/projects/romashka-site")).status_code == 404


async def test_members_show_their_other_teams(browser, lumen):
    admin = await browser(lumen.oleg)

    members = {
        m["name"]: m for m in (await team_page(admin, lumen.billing.id)).json()["team"]["members"]
    }

    assert members["Anna Petrova"]["otherTeams"] == [{"id": str(lumen.mobile.id), "name": "Mobile"}]
    assert members["Igor Volkov"]["otherTeams"] == []
    assert members["Pavel Zaitsev"]["role"] == "admin"
    assert members["Anna Petrova"]["email"] == "anna@lumen.dev"


# @scenario teams :: Team renamed
async def test_team_renamed(browser, lumen):
    admin = await browser(lumen.oleg)

    response = await rename_team(admin, lumen.billing.id, " Payments ")

    assert response.status_code == 200, response.text
    assert response.json()["team"]["name"] == "Payments"
    assert names((await teams_page(admin)).json()["teams"]) == ["Mobile", "Payments", "Warehouse"]
    anna_row = next(
        u for u in (await users_page(admin)).json()["users"] if u["email"] == "anna@lumen.dev"
    )
    assert names(anna_row["teams"]) == ["Mobile", "Payments"]
    anna = (await user_page(admin, lumen.anna)).json()
    assert names(anna["teams"]) == ["Mobile", "Payments"]
    crm = next(p for p in anna["projects"]["items"] if p["name"] == "Lumen CRM")
    assert crm["via"]["teams"] == ["Mobile", "Payments"]


async def test_rename_to_its_own_name_in_other_case(browser, lumen):
    admin = await browser(lumen.oleg)

    response = await rename_team(admin, lumen.billing.id, "BILLING")

    assert response.status_code == 200
    assert response.json()["team"]["name"] == "BILLING"


# @scenario teams :: Rename refused
async def test_rename_refused(browser, lumen):
    admin = await browser(lumen.oleg)

    empty = await rename_team(admin, lumen.billing.id, "  ")
    taken = await rename_team(admin, lumen.billing.id, "Mobile")

    assert empty.status_code == 422
    assert empty.json() == {
        "error": {"code": "invalid", "message": "Enter a team name", "field": "name"}
    }
    assert taken.status_code == 409
    assert taken.json() == {
        "error": {"code": "name_taken", "message": "A team with this name exists", "field": "name"}
    }
    assert (await team_page(admin, lumen.billing.id)).json()["team"]["name"] == "Billing"


# @scenario teams :: Team deleted
async def test_team_deleted(browser, db, factory, lumen):
    contractors = await factory.team("Contractors", members=[lumen.elena, lumen.anna])
    await factory.project("Partner site", owner=lumen.oleg, teams=[contractors])
    factory.session.add(ProjectTeam(project_id=lumen.site.id, team_id=contractors.id))
    await factory.session.commit()
    admin = await browser(lumen.oleg)
    as_elena = await browser(lumen.elena)
    as_anna = await browser(lumen.anna)
    assert project_names(await list_projects(as_elena)) == ["Partner site", "Romashka site"]

    response = await delete_team(admin, contractors.id)

    assert response.status_code == 200, response.text
    assert names(response.json()["teams"]) == ["Billing", "Mobile", "Warehouse"]
    assert (await team_page(admin, contractors.id)).status_code == 404
    assert project_names(await list_projects(as_elena)) == []
    # Anna still sees Romashka site through Billing
    assert project_names(await list_projects(as_anna)) == [
        "Lumen CRM",
        "Mobile Bank Lite",
        "Romashka site",
    ]
    projects = await db.scalars(select(Project.name).order_by(Project.name))
    assert "Partner site" in list(projects)
    members = await db.scalar(
        select(func.count()).select_from(TeamMember).where(TeamMember.team_id == contractors.id)
    )
    assert members == 0
    billing = team_row((await teams_page(admin)).json(), "Billing")
    assert names(billing["projects"]) == ["Lumen CRM", "Romashka site"]
    unshared = names((await teams_page(admin)).json()["projectsWithoutTeams"])
    assert unshared == ["Internal portal", "Partner site"]


# @scenario teams :: Team deletion cancelled
async def test_team_deletion_cancelled(browser, db, lumen):
    admin = await browser(lumen.oleg)

    for confirm in (None, False):
        response = await delete_team(admin, lumen.billing.id, confirm=confirm)

        assert response.status_code == 422
        assert response.json() == {
            "error": {
                "code": "confirmation_required",
                "message": "Confirm deleting the team",
                "field": "confirm",
            }
        }
    team = (await team_page(admin, lumen.billing.id)).json()["team"]
    assert (team["name"], team["memberCount"], team["projectCount"]) == ("Billing", 3, 2)


# @scenario teams :: Team projects tab
async def test_team_projects_tab(browser, lumen):
    admin = await browser(lumen.oleg)

    team = (await team_page(admin, lumen.billing.id)).json()["team"]

    assert team["projectCount"] == 2
    assert team["projects"] == [
        {"id": str(lumen.crm.id), "name": "Lumen CRM", "slug": "lumen-crm", "archived": False},
        {
            "id": str(lumen.site.id),
            "name": "Romashka site",
            "slug": "romashka-site",
            "archived": False,
        },
    ]


# @scenario teams :: Back to teams
async def test_back_to_teams(browser, lumen):
    admin = await browser(lumen.oleg)
    await team_page(admin, lumen.billing.id)

    response = await teams_page(admin)

    assert response.status_code == 200
    assert names(response.json()["teams"]) == ["Billing", "Mobile", "Warehouse"]
