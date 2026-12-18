"""Invitations and the "Add user" form (developer-access "Invitations", "Roles",
"Closing a user's access"; teams "Adding a user"; localization "Email language")."""

from datetime import timedelta

import pytest
from sqlalchemy import func, select

from hub import permissions
from hub.models import TeamMember, User
from tests.auth.helpers import LINK_EXPIRED, link_token, me, open_link, request_link
from tests.users.helpers import (
    close_access,
    invitation_token,
    invite,
    post,
    reload_user,
    row_of,
    users_page,
)


async def _user_count(db) -> int:
    return await db.scalar(select(func.count()).select_from(User))


async def _teams_world(factory):
    owner = await factory.user(email="owner@lumen.dev", name="Owner")
    billing = await factory.team("Billing")
    mobile = await factory.team("Mobile")
    warehouse = await factory.team("Warehouse")
    crm = await factory.project("Lumen CRM", owner=owner, teams=[billing, mobile])
    bank = await factory.project("Mobile Bank Lite", owner=owner, teams=[mobile])
    pro = await factory.project("Warehouse Pro", owner=owner, teams=[warehouse])
    await factory.project("Romashka site", owner=owner, teams=[billing])
    return billing, mobile, warehouse, crm, bank, pro


# @scenario developer-access :: Invitation letter signs in
async def test_invitation_letter_signs_in(browser, db, factory, oleg, smtp_sink):
    _, mobile, _, crm, bank, _ = await _teams_world(factory)
    admin = await browser(oleg)

    response = await invite(admin, "maria@lumen.dev", "Maria Kim", teams=[mobile])
    assert response.status_code == 201, response.text
    [letter] = smtp_sink.to("maria@lumen.dev")

    maria_browser = await browser()
    opened = await open_link(maria_browser, invitation_token(letter))

    assert opened.status_code == 200, opened.text
    assert opened.json()["email"] == "maria@lumen.dev"
    assert opened.json()["redirect"] == "/projects"
    assert (await me(maria_browser)).json()["role"] == "developer"
    maria = await reload_user(db, "maria@lumen.dev")
    assert set(await db.scalars(permissions.visible_project_ids(maria))) == {crm.id, bank.id}


# @scenario developer-access :: Expired invitation
async def test_expired_invitation(browser, db, oleg, smtp_sink, frozen_clock):
    admin = await browser(oleg)
    await invite(admin, "maria@lumen.dev", "Maria Kim")
    token = invitation_token(smtp_sink.to("maria@lumen.dev")[0])

    frozen_clock.advance(timedelta(hours=25))
    maria_browser = await browser()
    opened = await open_link(maria_browser, token)

    assert opened.status_code == 400
    assert opened.json()["error"] == {"code": "link_expired", "message": LINK_EXPIRED}
    assert (await me(maria_browser)).status_code == 401

    smtp_sink.messages.clear()
    assert (await request_link(maria_browser, "maria@lumen.dev")).status_code == 200
    new_link = link_token(smtp_sink.to("maria@lumen.dev")[0])
    assert (await open_link(maria_browser, new_link)).status_code == 200
    assert (await me(maria_browser)).json()["email"] == "maria@lumen.dev"


# @scenario teams :: Invitation sent
async def test_invitation_sent(browser, db, factory, oleg, smtp_sink):
    _, mobile, warehouse, *_ = await _teams_world(factory)
    admin = await browser(oleg)

    response = await invite(
        admin, "maria@lumen.dev", "Maria Kim", teams=[mobile, warehouse], language="en"
    )

    assert response.status_code == 201, response.text
    assert response.json()["email"] == "maria@lumen.dev"
    assert response.json()["user"]["role"] == "developer"
    assert len(smtp_sink.to("maria@lumen.dev")) == 1
    row = row_of((await users_page(admin)).json(), "maria@lumen.dev")
    assert row["name"] == "Maria Kim"
    assert row["role"] == "developer"
    assert [t["name"] for t in row["teams"]] == ["Mobile", "Warehouse"]
    assert row["projects"] == {"all": False, "count": 3}


async def test_invitation_name_is_optional(browser, oleg, smtp_sink):
    admin = await browser(oleg)

    response = await invite(admin, "  Maria@Lumen.dev ")

    assert response.status_code == 201, response.text
    row = row_of((await users_page(admin)).json(), "maria@lumen.dev")
    assert row["name"] is None
    assert row["teams"] == []


async def test_unknown_team_is_refused(browser, db, oleg, smtp_sink):
    admin = await browser(oleg)
    before = await _user_count(db)

    response = await post(
        admin,
        "/api/web/admin/users",
        {"email": "maria@lumen.dev", "role": "developer", "teamIds": ["999999"]},
    )

    assert response.status_code == 422
    assert response.json()["error"]["field"] == "teamIds"
    assert await _user_count(db) == before
    assert smtp_sink.messages == []


# @scenario teams :: Preview of visible projects
async def test_preview_of_visible_projects(browser, factory, oleg):
    billing, mobile, *_ = await _teams_world(factory)
    admin = await browser(oleg)

    mobile_only = await admin.get(
        "/api/web/admin/users/preview-projects", params={"teamId": str(mobile.id)}
    )
    none = await admin.get("/api/web/admin/users/preview-projects")
    both = await admin.get(
        "/api/web/admin/users/preview-projects",
        params=[("teamId", str(mobile.id)), ("teamId", str(billing.id))],
    )

    assert mobile_only.status_code == 200, mobile_only.text
    assert [p["name"] for p in mobile_only.json()["projects"]] == [
        "Lumen CRM",
        "Mobile Bank Lite",
    ]
    assert none.json() == {"projects": []}
    assert [p["name"] for p in both.json()["projects"]] == [
        "Lumen CRM",
        "Mobile Bank Lite",
        "Romashka site",
    ]


# @scenario teams :: Invalid email
@pytest.mark.parametrize("email", ["maria@", "", "maria lumen.dev", "maria@lumen"])
async def test_invalid_email(browser, db, oleg, smtp_sink, email):
    admin = await browser(oleg)
    before = await _user_count(db)

    response = await invite(admin, email, "Maria Kim")

    assert response.status_code == 422, response.text
    assert response.json()["error"] == {
        "code": "invalid",
        "message": "Enter a valid email address",
        "field": "email",
    }
    assert await _user_count(db) == before
    assert smtp_sink.messages == []


# @scenario teams :: Email already a user
@pytest.mark.parametrize("email", ["anna@lumen.dev", "ANNA@lumen.dev ", "oleg@lumen.dev"])
async def test_email_already_a_user(browser, db, oleg, anna, smtp_sink, email):
    admin = await browser(oleg)
    before = await _user_count(db)

    response = await invite(admin, email, "Someone")

    assert response.status_code == 409, response.text
    assert response.json()["error"] == {
        "code": "email_taken",
        "message": "This person already has access",
        "field": "email",
    }
    assert await _user_count(db) == before
    assert smtp_sink.messages == []


# @scenario developer-access :: Other administrator invites only developers
async def test_other_administrator_invites_only_developers(browser, db, oleg, pavel, smtp_sink):
    client = await browser(pavel)
    before = await _user_count(db)

    refused = await invite(client, "maria@lumen.dev", "Maria Kim", role="admin")

    assert refused.status_code == 403, refused.text
    assert refused.json()["error"]["code"] == "forbidden"
    assert await _user_count(db) == before
    assert smtp_sink.messages == []

    assert (await invite(client, "maria@lumen.dev", "Maria Kim")).status_code == 201
    assert (await reload_user(db, "maria@lumen.dev")).role == "developer"


async def test_configured_administrator_invites_an_administrator(browser, db, oleg, smtp_sink):
    client = await browser(oleg)

    response = await invite(client, "lena@lumen.dev", "Lena", role="admin")

    assert response.status_code == 201, response.text
    assert (await reload_user(db, "lena@lumen.dev")).role == "admin"


# @scenario localization :: Invitation language
@pytest.mark.parametrize(
    ("language", "subject"),
    [("en", "You are invited to the Hub"), ("ru", "Приглашение в Hub"), ("az", "Hub-a dəvət")],
)
async def test_invitation_language(browser, factory, smtp_sink, language, subject):
    oleg = await factory.admin(email="oleg@lumen.dev", name="Oleg Smirnov", language="ru")
    client = await browser(oleg)

    response = await invite(
        client,
        "maria@lumen.dev",
        "Maria Kim",
        language=language,
        headers={"Accept-Language": "ru-RU"},
    )

    assert response.status_code == 201, response.text
    [letter] = smtp_sink.to("maria@lumen.dev")
    assert letter.subject == subject
    assert letter.message["Content-Language"] == language
    assert "Oleg Smirnov" in letter.text


async def test_invitation_without_page_language_uses_the_administrators(
    browser, factory, smtp_sink
):
    oleg = await factory.admin(email="oleg@lumen.dev", name="Oleg Smirnov", language="az")
    client = await browser(oleg)

    await invite(client, "maria@lumen.dev", headers={"Accept-Language": "ru-RU"})

    assert smtp_sink.to("maria@lumen.dev")[0].subject == "Hub-a dəvət"


# @scenario developer-access :: Re-invitation restores access
async def test_re_invitation_restores_access(browser, db, factory, oleg, smtp_sink):
    elena = await factory.user(email="elena@lumen.dev", name="Elena Sokolova")
    team = await factory.team("Mobile")
    admin = await browser(oleg)
    assert (await close_access(admin, elena)).status_code == 200
    elena_browser = await browser()
    assert (await request_link(elena_browser, "elena@lumen.dev")).status_code == 403

    response = await invite(admin, "elena@lumen.dev", teams=[team])

    assert response.status_code == 201, response.text
    opened = await open_link(elena_browser, invitation_token(smtp_sink.to("elena@lumen.dev")[0]))
    assert opened.status_code == 200, opened.text
    assert (await me(elena_browser)).json()["email"] == "elena@lumen.dev"
    elena = await reload_user(db, "elena@lumen.dev")
    assert elena.access == "open"
    assert elena.name == "Elena Sokolova"
    teams = list(await db.scalars(select(TeamMember.team_id).where(TeamMember.user_id == elena.id)))
    assert teams == [team.id]
