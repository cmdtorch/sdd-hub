"""Audit log: the recorded events (audit-log :: Recorded events)."""

from datetime import timedelta

from sqlalchemy import delete, func, select

from hub.models import AuditEvent, TeamMember
from tests.audit.helpers import client_answer, client_send, entry, events, team_names, texts
from tests.kit.helpers import file_entry, post_archive, question, upload, upload_body
from tests.links.helpers import close_link, create_link, lumen_change
from tests.projects.helpers import add_member, archive, create_project, reissue, remove_member
from tests.teams.helpers import (
    add_team_member,
    create_team,
    delete_team,
    remove_team_member,
    rename_team,
    set_project_teams,
)
from tests.users.helpers import close_access, invite, set_role, set_teams

DETAILS = "Invoice export: details"


async def _change_with_link(factory, project, name: str = DETAILS, questions=range(1, 8)):
    change = await lumen_change(factory, project)
    link = await factory.link(change, questions=questions, name=name)
    return change, link


# @scenario audit-log :: Member added recorded
async def test_member_added_recorded(browser, db, lumen):
    await db.execute(delete(TeamMember).where(TeamMember.user_id == lumen.maria.id))
    await db.commit()
    oleg = await browser(lumen.oleg)
    response = await add_team_member(oleg, lumen.warehouse.id, lumen.maria.id)
    assert response.status_code == 200

    [row] = await events(oleg)
    assert row["text"] == "Added Maria Kim to team «Warehouse»"
    assert row["actor"] == {"kind": "user", "id": str(lumen.oleg.id), "name": "Oleg Smirnov"}
    assert team_names(row) == ["Warehouse"]
    assert row["kind"] == "team.member_added"


# @scenario audit-log :: Member added recorded
async def test_adding_a_member_again_records_nothing(browser, lumen):
    oleg = await browser(lumen.oleg)
    await add_team_member(oleg, lumen.mobile.id, lumen.maria.id)  # already a member

    assert await events(oleg) == []


# @scenario audit-log :: Client send recorded
async def test_client_send_recorded(browser, client, factory, lumen):
    _, link = await _change_with_link(factory, lumen.crm)
    for number in range(1, 6):
        await client_answer(client, link.token, number)
    oleg = await browser(lumen.oleg)
    assert await events(oleg) == []  # drafts are not sent answers

    await client_send(client, link.token)

    [row] = await events(oleg)
    assert row["text"] == "Sent answers in «Invoice export: details» — 5 of 7"
    assert row["actor"] == {"kind": "client", "id": None, "name": "Client by link"}
    assert sorted(team_names(row)) == ["Billing", "Mobile"]


# @scenario audit-log :: Client send recorded
async def test_answer_changed_after_the_send_is_recorded(browser, client, factory, lumen):
    _, link = await _change_with_link(factory, lumen.crm)
    await client_answer(client, link.token, 1)
    await client_send(client, link.token)
    await client_answer(client, link.token, 2)  # reaches the team at once
    await client_answer(client, link.token, 2)  # unchanged: nothing new is sent

    oleg = await browser(lumen.oleg)
    assert texts(await events(oleg)) == [
        "Sent answers in «Invoice export: details» — 2 of 7",
        "Sent answers in «Invoice export: details» — 1 of 7",
    ]


# @scenario audit-log :: Event texts
async def test_user_event_texts(browser, lumen):
    oleg = await browser(lumen.oleg)
    assert (
        await invite(oleg, "nina@lumen.dev", "Nina Belova", teams=[lumen.mobile])
    ).status_code == 201
    assert (await set_role(oleg, lumen.anna, "admin")).status_code == 200
    assert (await set_teams(oleg, lumen.maria, [lumen.warehouse, lumen.billing])).status_code == 200
    assert (await close_access(oleg, lumen.elena)).status_code == 200

    rows = await events(oleg)
    assert texts(rows) == [
        "Closed the access of Elena Sokolova",
        "Changed the teams of Maria Kim to Billing, Warehouse",
        "Made Anna Petrova administrator",
        "Invited Nina Belova as developer",
    ]
    assert team_names(entry(rows, "Invited Nina Belova as developer")) == ["Mobile"]
    assert sorted(team_names(entry(rows, "Made Anna Petrova administrator"))) == [
        "Billing",
        "Mobile",
    ]
    # Maria was in Mobile and Warehouse; she is now in Billing and Warehouse
    assert sorted(
        team_names(entry(rows, "Changed the teams of Maria Kim to Billing, Warehouse"))
    ) == ["Billing", "Mobile", "Warehouse"]
    assert team_names(entry(rows, "Closed the access of Elena Sokolova")) == []


# @scenario audit-log :: Event texts
async def test_team_event_texts(browser, lumen):
    oleg = await browser(lumen.oleg)
    team_id = (await create_team(oleg, "Contractors")).json()["team"]["id"]
    await rename_team(oleg, team_id, "Partners")
    await add_team_member(oleg, team_id, lumen.maria.id)
    await remove_team_member(oleg, team_id, lumen.maria.id)
    await remove_team_member(oleg, team_id, lumen.maria.id)  # not a member: nothing to record
    assert (await delete_team(oleg, team_id)).status_code == 200

    rows = await events(oleg)
    assert texts(rows) == [
        "Deleted team «Partners»",
        "Removed Maria Kim from team «Partners»",
        "Added Maria Kim to team «Partners»",
        "Renamed team «Contractors» to «Partners»",
        "Created team «Contractors»",
    ]
    # every entry keeps the team, deleted since, with its name at the time
    assert all([t["id"] for t in r["teams"]] == [team_id] for r in rows)
    assert team_names(rows[0]) == ["Partners"]
    assert team_names(rows[-1]) == ["Contractors"]


# @scenario audit-log :: Event texts
async def test_project_event_texts(browser, lumen):
    oleg = await browser(lumen.oleg)
    created = await create_project(oleg, "Docs site")
    slug = created.json()["project"]["slug"]
    assert (await set_project_teams(oleg, slug, [lumen.mobile])).status_code == 200
    assert (await add_member(oleg, slug, lumen.igor.id)).status_code == 200
    assert (await remove_member(oleg, slug, lumen.igor.id)).status_code == 200
    assert (await reissue(oleg, slug)).status_code == 200
    assert (await archive(oleg, slug)).status_code == 200
    assert (await archive(oleg, slug)).status_code == 200  # already archived

    rows = await events(oleg)
    assert texts(rows) == [
        "Archived project Docs site",
        "Reissued the token of project Docs site",
        "Removed Igor Volkov from project Docs site",
        "Added Igor Volkov to project Docs site",
        "Opened project Docs site to Mobile",
        "Created project «Docs site»",
    ]
    assert team_names(rows[-1]) == []
    assert all(team_names(r) == ["Mobile"] for r in rows[:-1])


# @scenario audit-log :: Event texts
async def test_link_event_texts(browser, client, factory, lumen):
    change = await lumen_change(factory, lumen.crm)
    anna = await browser(lumen.anna)
    created = await create_link(anna, "lumen-crm", change.name, "Logo", questions=[9])
    assert created.status_code == 201
    assert (await close_link(anna, created.json()["link"]["id"])).status_code == 200

    sent = await factory.link(change, questions=[1, 2], name="Export size")
    await client_answer(client, sent.token, 1)
    await client_send(client, sent.token)

    rows = await events(await browser(lumen.oleg))
    assert texts(rows) == [
        "Sent answers in «Export size» — 1 of 2",
        "Closed link «Logo»",
        "Created link «Logo» in Lumen CRM",
    ]
    assert entry(rows, "Closed link «Logo»")["actor"]["name"] == "Anna Petrova"
    assert all(sorted(team_names(r)) == ["Billing", "Mobile"] for r in rows)


# @scenario audit-log :: Event texts
async def test_link_closed_by_the_hub_texts(browser, client, factory, frozen_clock, lumen):
    token = lumen.crm.plain_token
    archived = await factory.change(lumen.crm, "archived-change", questions=1)
    await factory.link(archived, questions=[1], name="Archived one")
    coding = await factory.change(lumen.crm, "coding-change", questions=1)
    await factory.link(coding, questions=[1], name="Coding one")
    expired = await factory.change(lumen.crm, "expired-change", questions=1)
    expiring = await factory.link(expired, questions=[1], name="Expired one")
    bank = await factory.change(lumen.bank, "bank-change", questions=1)
    await factory.link(bank, questions=[1], name="Bank one")

    assert (await post_archive(client, token, "archived-change")).status_code == 204
    body = upload_body(files=[file_entry("tasks.md", b"# Tasks\n")], questions=[question(1)])
    assert (await upload(client, token, "coding-change", body)).status_code == 200
    pavel = await browser(lumen.pavel)
    assert (await archive(pavel, "mobile-bank-lite")).status_code == 200
    frozen_clock.advance(timedelta(days=8))
    assert (await client.get(f"/api/client/{expiring.token}")).status_code == 200

    rows = await events(await browser(lumen.oleg))
    by_link = {r["params"]["link"]: r for r in rows if r["kind"] == "link.closed_by_hub"}
    assert by_link["Archived one"]["text"] == "Link «Archived one» closed: change archived"
    assert by_link["Coding one"]["text"] == (
        "Link «Coding one» closed: change moved on to writing code"
    )
    assert by_link["Expired one"]["text"] == "Link «Expired one» closed: expired"
    assert by_link["Bank one"]["text"] == "Link «Bank one» closed: project archived"
    assert all(r["actor"] == {"kind": "hub", "id": None, "name": "Hub"} for r in by_link.values())
    assert team_names(by_link["Bank one"]) == ["Mobile"]
    assert "Archived project Mobile Bank Lite" in texts(rows)


# @scenario audit-log :: Automatic close recorded
async def test_automatic_close_recorded(browser, client, factory, frozen_clock, lumen, db):
    _, link = await _change_with_link(factory, lumen.crm)
    frozen_clock.advance(timedelta(days=7, minutes=1))

    page = await client.get(f"/api/client/{link.token}")
    assert page.json()["link"]["closeReason"] == "expired"
    await client.get(f"/api/client/{link.token}")  # already closed: recorded once

    [row] = await events(await browser(lumen.oleg))
    assert row["text"] == "Link «Invoice export: details» closed: expired"
    assert row["actor"]["kind"] == "hub"
    assert row["actor"]["name"] == "Hub"
    assert sorted(team_names(row)) == ["Billing", "Mobile"]
    assert await db.scalar(select(func.count()).select_from(AuditEvent)) == 1


# @scenario audit-log :: Token reissue recorded
async def test_token_reissue_recorded(browser, lumen):
    pavel = await browser(lumen.pavel)
    assert (await reissue(pavel, "warehouse-pro")).status_code == 200

    [row] = await events(pavel)
    assert row["text"] == "Reissued the token of project Warehouse Pro"
    assert row["actor"]["name"] == "Pavel Zaitsev"
    assert team_names(row) == ["Warehouse"]


# @scenario audit-log :: Project without teams recorded
async def test_project_without_teams_recorded(browser, oleg, pavel):
    client = await browser(pavel)
    assert (await create_project(client, "Internal portal")).status_code == 201

    [row] = await events(client)
    assert row["text"] == "Created project «Internal portal»"
    assert row["actor"]["name"] == "Pavel Zaitsev"
    assert row["teams"] == []
