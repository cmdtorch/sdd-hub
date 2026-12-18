"""The admin-only guard: administration answers `404` to developers (developer-access, Roles)."""

import pytest

from tests.users.helpers import close_access, invite, set_role, set_teams, user_page, users_page


# @scenario developer-access :: Developer cannot open administration
async def test_developer_cannot_open_administration(browser, factory, oleg, anna, smtp_sink):
    igor = await factory.user(email="igor@lumen.dev", name="Igor Volkov")
    client = await browser(igor)

    responses = [
        await users_page(client),
        await user_page(client, anna),
        await client.get("/api/web/admin/users/preview-projects"),
        await invite(client, "maria@lumen.dev"),
        await set_role(client, anna, "admin"),
        await set_teams(client, anna, []),
        await close_access(client, anna),
    ]

    for response in responses:
        assert response.status_code == 404, response.text
        assert response.json() == {"error": {"code": "not_found", "message": "Page not found"}}
        assert "anna@lumen.dev" not in response.text
    assert smtp_sink.messages == []


@pytest.mark.parametrize("who", ["oleg", "pavel"])
async def test_administrators_open_administration(browser, oleg, pavel, who):
    client = await browser({"oleg": oleg, "pavel": pavel}[who])

    assert (await users_page(client)).status_code == 200


async def test_administration_needs_a_session(browser, anna):
    client = await browser()

    assert (await users_page(client)).status_code == 401
    assert (await user_page(client, anna)).status_code == 401


async def test_unknown_user_page_is_not_found(browser, oleg):
    client = await browser(oleg)

    response = await client.get("/api/web/admin/users/999999")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"
