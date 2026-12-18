"""Roles: only the configured administrator gives or takes away the administrator role, and
the configured administrator never loses it (developer-access "Roles", "First administrator
from the configuration")."""

from hub import permissions
from tests.auth.helpers import me
from tests.users.helpers import close_access, reload_user, set_role, user_page, users_page


# @scenario developer-access :: Configured administrator promotes a developer
async def test_configured_administrator_promotes_a_developer(browser, db, factory, oleg, anna):
    projects = [await factory.project(f"Project {i}", owner=oleg) for i in range(3)]
    anna_browser = await browser(anna)
    assert (await users_page(anna_browser)).status_code == 404

    admin = await browser(oleg)
    response = await set_role(admin, anna, "admin")

    assert response.status_code == 200, response.text
    assert response.json()["role"] == "admin"
    assert (await me(anna_browser)).json()["role"] == "admin"
    assert (await users_page(anna_browser)).status_code == 200
    anna = await reload_user(db, "anna@lumen.dev")
    visible = set(await db.scalars(permissions.visible_project_ids(anna)))
    assert visible == {p.id for p in projects}


async def test_configured_administrator_takes_the_role_away(browser, db, oleg, pavel):
    pavel_browser = await browser(pavel)
    admin = await browser(oleg)

    response = await set_role(admin, pavel, "developer")

    assert response.status_code == 200, response.text
    assert (await reload_user(db, "pavel@lumen.dev")).role == "developer"
    assert (await users_page(pavel_browser)).status_code == 404


# @scenario developer-access :: Other administrator cannot change roles
async def test_other_administrator_cannot_change_roles(browser, db, oleg, pavel, anna):
    client = await browser(pavel)

    page = await user_page(client, anna)
    assert page.status_code == 200
    assert page.json()["can"]["changeRole"] is False
    assert (await users_page(client)).json()["canManageRoles"] is False

    for target, role in ((anna, "admin"), (pavel, "developer"), (oleg, "developer")):
        refused = await set_role(client, target, role)
        assert refused.status_code == 403, refused.text
        assert refused.json()["error"]["code"] == "forbidden"
    assert (await reload_user(db, "anna@lumen.dev")).role == "developer"
    assert (await reload_user(db, "pavel@lumen.dev")).role == "admin"


async def test_configured_administrator_sees_the_role_switch(browser, oleg, anna):
    client = await browser(oleg)

    assert (await user_page(client, anna)).json()["can"]["changeRole"] is True
    assert (await users_page(client)).json()["canManageRoles"] is True


async def test_unknown_role_is_refused(browser, db, oleg, anna):
    client = await browser(oleg)

    response = await set_role(client, anna, "owner")

    assert response.status_code == 422
    assert (await reload_user(db, "anna@lumen.dev")).role == "developer"


# @scenario developer-access :: Configured administrator cannot be demoted
async def test_configured_administrator_cannot_be_demoted(browser, db, oleg, pavel):
    oleg_browser = await browser(oleg)
    pavel_browser = await browser(pavel)

    for client in (oleg_browser, pavel_browser):
        demote = await set_role(client, oleg, "developer")
        assert demote.status_code == 403, demote.text
        close = await close_access(client, oleg)
        assert close.status_code == 403, close.text

    oleg_now = await reload_user(db, "oleg@lumen.dev")
    assert (oleg_now.role, oleg_now.access) == ("admin", "open")
    assert (await me(oleg_browser)).json()["role"] == "admin"
    page = (await user_page(oleg_browser, oleg)).json()
    assert page["configuredAdmin"] is True
    assert page["can"] == {"changeRole": False, "editTeams": True, "closeAccess": False}
