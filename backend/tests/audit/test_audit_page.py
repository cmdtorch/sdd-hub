"""Audit log: the administrators' Audit page (audit-log :: Audit page)."""

from datetime import UTC, datetime

from tests.audit.helpers import audit_page, events, team_names, texts
from tests.projects.helpers import create_project, reissue
from tests.teams.helpers import add_team_member, set_project_teams


# @scenario audit-log :: Team filter on audit
async def test_team_filter_on_audit(browser, lumen):
    oleg = await browser(lumen.oleg)
    await add_team_member(oleg, lumen.warehouse.id, lumen.anna.id)  # Warehouse
    await reissue(oleg, "lumen-crm")  # Billing, Mobile
    await reissue(oleg, "mobile-bank-lite")  # Mobile
    await create_project(oleg, "Docs site")  # no team
    await set_project_teams(oleg, "romashka-site", [lumen.billing, lumen.mobile])

    response = await audit_page(oleg, lumen.mobile)
    assert response.status_code == 200
    body = response.json()
    assert texts(body["events"]) == [
        "Opened project Romashka site to Billing, Mobile",
        "Reissued the token of project Mobile Bank Lite",
        "Reissued the token of project Lumen CRM",
    ]
    assert all("Mobile" in team_names(r) for r in body["events"])
    assert body["filters"] == {"team": {"id": str(lumen.mobile.id), "name": "Mobile"}}
    assert [t["name"] for t in body["teams"]] == ["Billing", "Mobile", "Warehouse"]

    assert len(await events(oleg)) == 5  # all teams
    assert texts(await events(oleg, lumen.warehouse)) == ["Added Anna Petrova to team «Warehouse»"]


# @scenario audit-log :: Team filter on audit
async def test_audit_is_for_administrators_only(browser, lumen):
    anna = await browser(lumen.anna)
    response = await audit_page(anna)
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"

    anonymous = await browser(None)
    assert (await audit_page(anonymous)).status_code == 401


# @scenario audit-log :: Team filter on audit
async def test_unknown_team_filter_is_invalid(browser, lumen):
    oleg = await browser(lumen.oleg)
    response = await oleg.get("/api/web/admin/audit", params={"teamId": "999999"})
    assert response.status_code == 422
    assert response.json()["error"]["field"] == "teamId"


# @scenario audit-log :: Newest first
async def test_newest_first(browser, frozen_clock, lumen):
    frozen_clock.set(datetime(2026, 12, 14, 10, 5, tzinfo=UTC))
    oleg = await browser(lumen.oleg)
    await reissue(oleg, "warehouse-pro")
    frozen_clock.set(datetime(2026, 12, 14, 15, 2, tzinfo=UTC))
    await add_team_member(oleg, lumen.warehouse.id, lumen.anna.id)

    rows = await events(oleg)
    assert [(r["at"], r["text"]) for r in rows] == [
        ("2026-12-14T15:02:00+00:00", "Added Anna Petrova to team «Warehouse»"),
        ("2026-12-14T10:05:00+00:00", "Reissued the token of project Warehouse Pro"),
    ]
