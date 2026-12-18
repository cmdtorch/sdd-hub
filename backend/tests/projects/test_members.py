"""Project members (specs/projects: Project members)."""

from sqlalchemy import func, select

from hub.models import ProjectMember
from tests.projects.helpers import (
    add_member,
    candidates,
    list_projects,
    names,
    project_page,
    remove_member,
)


async def _shop(factory, anna, members=()):
    return await factory.project("Shop App", owner=anna, members=members)


def _ids(people: list[dict]) -> list[str]:
    return [p["id"] for p in people]


# @scenario projects :: Owner adds a member
async def test_owner_adds_a_member(browser, factory, anna, igor):
    await _shop(factory, anna)
    as_anna = await browser(anna)
    as_igor = await browser(igor)
    assert names(await list_projects(as_igor)) == []

    offered = await candidates(as_anna, "shop-app", "igor")
    response = await add_member(as_anna, "shop-app", igor.id)

    assert _ids(offered.json()["users"]) == [str(igor.id)]
    assert response.status_code == 200
    page = (await project_page(as_anna, "shop-app")).json()["project"]
    assert page["members"] == [{"id": str(igor.id), "name": "Igor Volkov", "email": igor.email}]
    assert page["canManageMembers"] is True  # the page shows "Remove"
    assert names(await list_projects(as_igor)) == ["Shop App"]


async def test_administrator_adds_and_removes_a_member(browser, factory, anna, igor, pavel):
    await _shop(factory, anna)
    as_pavel = await browser(pavel)

    assert (await add_member(as_pavel, "shop-app", igor.id)).status_code == 200
    assert (await remove_member(as_pavel, "shop-app", igor.id)).status_code == 200
    assert names(await list_projects(await browser(igor))) == []


# @scenario projects :: Owner removes a member
async def test_owner_removes_a_member(browser, factory, anna, igor, billing):
    await _shop(factory, anna, members=[igor])
    team_project = await factory.project("Lumen CRM", owner=anna, members=[igor], teams=[billing])
    as_anna = await browser(anna)
    as_igor = await browser(igor)

    removed = await remove_member(as_anna, "shop-app", igor.id)
    await remove_member(as_anna, team_project.slug, igor.id)

    assert removed.status_code == 200
    assert removed.json()["project"]["members"] == []
    # Igor keeps Lumen CRM through Billing.
    assert names(await list_projects(as_igor)) == ["Lumen CRM"]
    assert (await project_page(as_igor, "shop-app")).status_code == 404


# @scenario projects :: Only existing users can be added
async def test_only_existing_users_can_be_added(db, browser, factory, anna, igor):
    await _shop(factory, anna)
    closed = await factory.user(email="gone@lumen.dev", name="Gone", access="closed")
    as_anna = await browser(anna)

    offered = await candidates(as_anna, "shop-app", "new@mail.com")
    unknown = await add_member(as_anna, "shop-app", 999999)
    not_a_number = await add_member(as_anna, "shop-app", "new@mail.com")
    closed_user = await add_member(as_anna, "shop-app", closed.id)

    assert offered.status_code == 200
    assert offered.json() == {"users": []}
    assert _ids((await candidates(as_anna, "shop-app", "gone")).json()["users"]) == []
    for response in (unknown, not_a_number, closed_user):
        assert response.status_code == 422
        assert response.json()["error"]["field"] == "userId"
    assert await db.scalar(select(func.count()).select_from(ProjectMember)) == 0


async def test_candidates_leave_out_the_owner_and_members(browser, factory, anna, igor):
    elena = await factory.user(email="elena@lumen.dev", name="Elena Igorevna")
    await _shop(factory, anna, members=[igor])
    as_anna = await browser(anna)

    by_name = await candidates(as_anna, "shop-app", "IGOR")
    by_email = await candidates(as_anna, "shop-app", "lumen.dev")

    assert _ids(by_name.json()["users"]) == [str(elena.id)]
    assert _ids(by_email.json()["users"]) == [str(elena.id)]
    assert by_name.json()["users"][0] == {
        "id": str(elena.id),
        "name": "Elena Igorevna",
        "email": "elena@lumen.dev",
    }


# @scenario projects :: Member cannot change the members
async def test_member_cannot_change_the_members(db, browser, factory, anna, igor):
    elena = await factory.user(email="elena@lumen.dev", name="Elena")
    await _shop(factory, anna, members=[igor, elena])
    as_igor = await browser(igor)

    page = await project_page(as_igor, "shop-app")
    added = await add_member(as_igor, "shop-app", (await factory.user()).id)
    removed = await remove_member(as_igor, "shop-app", elena.id)
    offered = await candidates(as_igor, "shop-app", "a")

    assert page.status_code == 200
    assert page.json()["project"]["canManageMembers"] is False
    assert len(page.json()["project"]["members"]) == 2
    for response in (added, removed, offered):
        assert response.status_code == 403
        assert response.json()["error"]["code"] == "forbidden"
    assert await db.scalar(select(func.count()).select_from(ProjectMember)) == 2
