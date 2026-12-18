"""The admin Projects page and a project's admin page (teams "Admin projects pages")."""

from datetime import UTC, datetime, timedelta

from hub.models import TeamMember
from tests.kit.helpers import send_answer
from tests.projects.helpers import create_project, list_projects
from tests.projects.helpers import names as project_names
from tests.teams.helpers import admin_project, admin_projects, names, set_project_teams
from tests.users.helpers import put


def _who(page: dict) -> dict[str, dict]:
    return {p["name"]: p["reasons"] for p in page["project"]["whoSees"]}


def _reasons(teams=(), owner=False, member=False, administrator=False) -> dict:
    return {"owner": owner, "member": member, "administrator": administrator, "teams": list(teams)}


async def test_admin_projects_list(browser, factory, lumen, frozen_clock):
    upload = datetime(2026, 3, 2, 9, 55, tzinfo=UTC)
    change = await factory.change(lumen.crm, "billing-export", questions=2, last_upload_at=upload)
    await factory.change(
        lumen.crm, "vat-rates", questions=1, last_upload_at=upload - timedelta(days=1)
    )
    await factory.change(
        lumen.crm, "old", archived_at=frozen_clock(), last_upload_at=upload - timedelta(days=9)
    )
    await factory.link(change, questions=[1])
    await factory.link(change, questions=[2], closed=True)
    await factory.link(change, questions=[], expires_at=frozen_clock() - timedelta(seconds=1))
    admin = await browser(lumen.pavel)

    response = await admin_projects(admin)

    assert response.status_code == 200, response.text
    projects = response.json()["projects"]
    assert names(projects) == [
        "Internal portal",
        "Lumen CRM",
        "Mobile Bank Lite",
        "Romashka site",
        "Warehouse Pro",
    ]
    crm = projects[1]
    assert crm["id"] == str(lumen.crm.id)
    assert crm["slug"] == "lumen-crm"
    assert crm["teams"] == [
        {"id": str(lumen.billing.id), "name": "Billing"},
        {"id": str(lumen.mobile.id), "name": "Mobile"},
    ]
    assert crm["owner"] == {
        "id": str(lumen.igor.id),
        "name": "Igor Volkov",
        "email": "igor@lumen.dev",
    }
    assert (crm["activeChanges"], crm["openLinks"]) == (2, 1)
    assert crm["lastUploadAt"] == "2026-03-02T09:55:00+00:00"
    assert crm["archived"] is False
    portal = projects[0]
    assert (portal["teams"], portal["activeChanges"], portal["openLinks"]) == ([], 0, 0)
    assert portal["lastUploadAt"] is None


# @scenario teams :: Project teams edited
async def test_project_teams_edited(browser, factory, lumen):
    factory.session.add(TeamMember(team_id=lumen.warehouse.id, user_id=lumen.elena.id))
    await factory.session.commit()
    admin = await browser(lumen.oleg)
    as_elena = await browser(lumen.elena)
    assert "Lumen CRM" not in project_names(await list_projects(as_elena))

    response = await set_project_teams(
        admin, "lumen-crm", [lumen.billing, lumen.mobile, lumen.warehouse]
    )

    assert response.status_code == 200, response.text
    page = response.json()
    assert names(page["project"]["teams"]) == ["Billing", "Mobile", "Warehouse"]
    assert project_names(await list_projects(as_elena)) == ["Lumen CRM", "Warehouse Pro"]
    who = _who(page)
    assert who["Elena Sokolova"] == _reasons(["Warehouse"])
    assert who["Maria Kim"] == _reasons(["Mobile", "Warehouse"])
    assert _who((await admin_project(admin, "lumen-crm")).json()) == who

    removed = await set_project_teams(admin, "lumen-crm", [lumen.mobile])
    assert names(removed.json()["project"]["teams"]) == ["Mobile"]
    assert project_names(await list_projects(as_elena)) == ["Warehouse Pro"]
    assert "Elena Sokolova" not in _who(removed.json())


async def test_unknown_team_refused_in_project_teams(browser, lumen):
    admin = await browser(lumen.oleg)

    response = await put(
        admin,
        "/api/web/admin/projects/lumen-crm/teams",
        {"teamIds": [str(lumen.billing.id), "999999"]},
    )

    assert response.status_code == 422
    assert response.json()["error"]["field"] == "teamIds"
    page = (await admin_project(admin, "lumen-crm")).json()
    assert names(page["project"]["teams"]) == ["Billing", "Mobile"]


# @scenario teams :: Who sees the project
async def test_who_sees_the_project(browser, factory, lumen):
    await factory.user(email="gone@lumen.dev", name="Gone User", access="closed")
    admin = await browser(lumen.oleg)

    page = (await admin_project(admin, "lumen-crm")).json()

    people = page["project"]["whoSees"]
    assert names(people) == [
        "Anna Petrova",
        "Igor Volkov",
        "Maria Kim",
        "Oleg Smirnov",
        "Pavel Zaitsev",
        "Sergei Orlov",
    ]
    assert people[0] == {
        "id": str(lumen.anna.id),
        "name": "Anna Petrova",
        "email": "anna@lumen.dev",
        "role": "developer",
        "reasons": _reasons(["Billing", "Mobile"]),
    }
    who = _who(page)
    assert who["Igor Volkov"] == _reasons(["Billing"], owner=True)
    assert who["Sergei Orlov"] == _reasons(member=True)
    assert who["Oleg Smirnov"] == _reasons(administrator=True)
    assert who["Pavel Zaitsev"] == _reasons(["Billing"], administrator=True)
    assert who["Maria Kim"] == _reasons(["Mobile"])
    assert "Elena Sokolova" not in who


async def test_admin_project_page_details(browser, factory, lumen, frozen_clock):
    upload = datetime(2026, 3, 2, 9, 55, tzinfo=UTC)
    await factory.change(lumen.crm, "billing-export", questions=1, last_upload_at=upload)
    admin = await browser(lumen.oleg)

    project = (await admin_project(admin, "lumen-crm")).json()["project"]

    assert project["name"] == "Lumen CRM"
    assert project["owner"]["name"] == "Igor Volkov"
    assert project["createdAt"]
    assert project["lastUploadAt"] == "2026-03-02T09:55:00+00:00"
    assert project["activeChanges"] == 1
    last4 = lumen.crm.plain_token[-4:]
    assert project["token"] == {"masked": "…" + last4, "last4": last4}
    assert lumen.crm.plain_token not in str(project)
    assert names(project["members"]) == ["Sergei Orlov"]


async def test_unknown_admin_project_not_found(browser, lumen):
    admin = await browser(lumen.oleg)

    response = await admin_project(admin, "no-such-project")

    assert response.status_code == 404
    assert response.json() == {"error": {"code": "not_found", "message": "Page not found"}}


# @scenario teams :: Edit teams from the list
async def test_edit_teams_from_the_list(browser, lumen):
    admin = await browser(lumen.oleg)
    row = next(
        p for p in (await admin_projects(admin)).json()["projects"] if p["name"] == "Lumen CRM"
    )

    page = await admin_project(admin, row["slug"])
    saved = await set_project_teams(admin, row["slug"], [lumen.billing])

    assert names(page.json()["project"]["teams"]) == ["Billing", "Mobile"]
    assert names(saved.json()["project"]["teams"]) == ["Billing"]


# @scenario teams :: Open a project from the admin list
async def test_open_a_project_from_the_admin_list(browser, lumen):
    admin = await browser(lumen.oleg)
    row = next(
        p for p in (await admin_projects(admin)).json()["projects"] if p["name"] == "Warehouse Pro"
    )

    page = await admin_project(admin, row["slug"])
    back = await admin_projects(admin)

    assert page.status_code == 200
    assert page.json()["project"]["id"] == row["id"]
    assert back.status_code == 200
    assert len(back.json()["projects"]) == 5


# @scenario teams :: All project links
async def test_all_project_links(browser, db, factory, lumen):
    change = await factory.change(lumen.crm, "billing-export", questions=3)
    link = await factory.link(
        change, questions=[1, 2, 3], name="Billing export: details", author=lumen.anna
    )
    await send_answer(db, link, 1, ["A"])
    other = await factory.change(lumen.bank, "push", questions=1)
    await factory.link(other, questions=[1], name="Not Lumen CRM", author=lumen.anna)
    admin = await browser(lumen.oleg)

    links = (await admin_project(admin, "lumen-crm")).json()["project"]["links"]

    assert links == [
        {
            "id": str(link.id),
            "name": "Billing export: details",
            "project": {"id": str(lumen.crm.id), "name": "Lumen CRM", "slug": "lumen-crm"},
            "change": "billing-export",
            "author": {"id": str(lumen.anna.id), "name": "Anna Petrova", "email": "anna@lumen.dev"},
            "open": True,
            "closeReason": None,
            "questions": 3,
            "sent": 1,
        }
    ]


# @scenario teams :: New project from administration
async def test_new_project_from_administration(browser, lumen):
    admin = await browser(lumen.pavel)

    created = await create_project(admin, "Partner portal")

    assert created.status_code == 201, created.text
    rows = (await admin_projects(admin)).json()["projects"]
    row = next(p for p in rows if p["name"] == "Partner portal")
    assert row["owner"]["name"] == "Pavel Zaitsev"
    assert row["teams"] == []
