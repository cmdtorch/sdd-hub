"""The Users page and a user's page (teams "Users page", "User page"; API parts)."""

from datetime import UTC, datetime

from tests.kit.helpers import send_answer
from tests.users.helpers import put, row_of, set_teams, user_page, users_page


async def _lumen(factory, oleg, anna):
    """The teams and projects of the admin mockups."""
    pavel = await factory.admin(email="pavel@lumen.dev", name="Pavel Zaitsev")
    igor = await factory.user(email="igor@lumen.dev", name="Igor Volkov")
    billing = await factory.team("Billing", members=[anna, igor, pavel])
    mobile = await factory.team("Mobile", members=[anna])
    warehouse = await factory.team("Warehouse")
    crm = await factory.project("Lumen CRM", owner=igor, teams=[billing, mobile])
    bank = await factory.project("Mobile Bank Lite", owner=igor, teams=[mobile])
    site = await factory.project("Romashka site", owner=igor, teams=[billing])
    pro = await factory.project("Warehouse Pro", owner=oleg, teams=[warehouse])
    portal = await factory.project("Internal portal", owner=oleg)
    return locals()


# @scenario teams :: Users listed
async def test_users_listed(browser, db, factory, oleg, anna):
    await _lumen(factory, oleg, anna)
    anna.last_sign_in_at = datetime(2026, 12, 17, 14, 40, tzinfo=UTC)
    await db.commit()
    admin = await browser(oleg)

    response = await users_page(admin)

    assert response.status_code == 200, response.text
    page = response.json()
    row = row_of(page, "anna@lumen.dev")
    assert row["id"] == str(anna.id)
    assert row["name"] == "Anna Petrova"
    assert row["role"] == "developer"
    assert row["access"] == "open"
    assert [t["name"] for t in row["teams"]] == ["Billing", "Mobile"]
    assert row["projects"] == {"all": False, "count": 3}
    assert row["lastSignInAt"] == "2026-12-17T14:40:00+00:00"
    assert row["createdAt"]
    assert row["configuredAdmin"] is False

    assert row_of(page, "oleg@lumen.dev")["projects"] == {"all": True, "count": 5}
    assert row_of(page, "oleg@lumen.dev")["configuredAdmin"] is True
    pavel = row_of(page, "pavel@lumen.dev")
    assert (pavel["role"], pavel["projects"]) == ("admin", {"all": True, "count": 5})
    assert [t["name"] for t in pavel["teams"]] == ["Billing"]
    igor = row_of(page, "igor@lumen.dev")
    assert igor["projects"] == {"all": False, "count": 3}  # owns three; Billing adds none
    assert len(page["users"]) == 4


# @scenario teams :: Developer without team warned
async def test_developer_without_team_warned(browser, factory, oleg, anna):
    await _lumen(factory, oleg, anna)
    elena = await factory.user(email="elena@lumen.dev", name="Elena Sokolova")
    owner = await factory.user(email="sergei@lumen.dev", name="Sergei")  # owns a project
    await factory.project("Landing", owner=owner)
    await factory.user(email="closed@lumen.dev", name="Closed", access="closed")
    admin = await browser(oleg)

    page = (await users_page(admin)).json()

    assert page["noProjectUsers"] == [
        {"id": str(elena.id), "name": "Elena Sokolova", "email": "elena@lumen.dev"}
    ]
    elena_row = row_of(page, "elena@lumen.dev")
    assert (elena_row["teams"], elena_row["projects"]) == ([], {"all": False, "count": 0})
    assert row_of(page, "closed@lumen.dev")["access"] == "closed"
    assert (await user_page(admin, elena)).status_code == 200  # "Add to team" opens it


# @scenario teams :: Projects with their teams
async def test_projects_with_their_teams(browser, factory, oleg, anna):
    await _lumen(factory, oleg, anna)
    admin = await browser(oleg)

    response = await user_page(admin, anna)

    assert response.status_code == 200, response.text
    page = response.json()
    assert (page["name"], page["email"], page["role"]) == (
        "Anna Petrova",
        "anna@lumen.dev",
        "developer",
    )
    assert page["createdAt"]
    assert "lastSignInAt" in page
    assert [t["name"] for t in page["teams"]] == ["Billing", "Mobile"]
    assert page["projects"]["all"] is False
    via = {p["name"]: p["via"] for p in page["projects"]["items"]}
    assert via == {
        "Lumen CRM": {"teams": ["Billing", "Mobile"], "owner": False, "member": False},
        "Mobile Bank Lite": {"teams": ["Mobile"], "owner": False, "member": False},
        "Romashka site": {"teams": ["Billing"], "owner": False, "member": False},
    }
    assert [p["name"] for p in page["projects"]["items"]] == list(via)


async def test_owned_and_member_projects_have_their_reason(browser, factory, oleg):
    elena = await factory.user(email="elena@lumen.dev", name="Elena Sokolova")
    await factory.project("Landing", owner=elena)
    await factory.project("Shop App", owner=oleg, members=[elena])
    admin = await browser(oleg)

    items = (await user_page(admin, elena)).json()["projects"]["items"]

    assert [(p["name"], p["via"]) for p in items] == [
        ("Landing", {"teams": [], "owner": True, "member": False}),
        ("Shop App", {"teams": [], "owner": False, "member": True}),
    ]


async def test_administrator_page_sees_every_project(browser, factory, oleg, anna):
    await _lumen(factory, oleg, anna)
    admin = await browser(oleg)

    projects = (await user_page(admin, oleg)).json()["projects"]

    assert projects["all"] is True
    assert len(projects["items"]) == 5


# @scenario teams :: Teams of a user changed
async def test_teams_of_a_user_changed(browser, db, factory, oleg, anna):
    w = await _lumen(factory, oleg, anna)
    anna_browser = await browser(anna)
    admin = await browser(oleg)

    response = await set_teams(admin, anna, [w["billing"], w["mobile"], w["warehouse"]])

    assert response.status_code == 200, response.text
    page = response.json()
    assert [t["name"] for t in page["teams"]] == ["Billing", "Mobile", "Warehouse"]
    via = {p["name"]: p["via"]["teams"] for p in page["projects"]["items"]}
    assert via["Warehouse Pro"] == ["Warehouse"]
    assert len(via) == 4
    assert (await user_page(admin, anna)).json()["teams"] == page["teams"]
    assert (await anna_browser.get("/api/web/me")).status_code == 200

    removed = await set_teams(admin, anna, [w["warehouse"]])
    assert [p["name"] for p in removed.json()["projects"]["items"]] == ["Warehouse Pro"]


async def test_unknown_team_in_teams_is_refused(browser, factory, oleg, anna):
    w = await _lumen(factory, oleg, anna)
    admin = await browser(oleg)

    response = await put(
        admin,
        f"/api/web/admin/users/{anna.id}/teams",
        {"teamIds": [str(w["billing"].id), "999999"]},
    )

    assert response.status_code == 422
    assert response.json()["error"]["field"] == "teamIds"
    assert [t["name"] for t in (await user_page(admin, anna)).json()["teams"]] == [
        "Billing",
        "Mobile",
    ]


# @scenario teams :: All links of a user
async def test_all_links_of_a_user(browser, db, factory, oleg, anna):
    w = await _lumen(factory, oleg, anna)
    change = await factory.change(w["crm"], "billing-export", questions=7)
    anna_link = await factory.link(
        change, questions=[1, 2, 3, 4, 5, 6, 7], name="Billing export: details", author=anna
    )
    for number in range(1, 6):
        await send_answer(db, anna_link, number, ["A"])
    other = await factory.change(w["crm"], "other", questions=1)
    await factory.link(other, questions=[1], name="Not Anna's", author=w["igor"])
    admin = await browser(oleg)

    links = (await user_page(admin, anna)).json()["links"]

    assert links == [
        {
            "id": str(anna_link.id),
            "name": "Billing export: details",
            "project": {"id": str(w["crm"].id), "name": "Lumen CRM", "slug": w["crm"].slug},
            "change": "billing-export",
            "open": True,
            "closeReason": None,
            "questions": 7,
            "sent": 5,
        }
    ]
