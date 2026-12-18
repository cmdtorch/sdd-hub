"""The permission module (design.md, Website API): who sees a project, who manages its
members, who manages roles and administrators' access."""

import pytest

from hub import permissions
from hub.auth.errors import WebError


async def _world(factory):
    oleg = await factory.admin(email="oleg@lumen.dev")
    pavel = await factory.admin(email="pavel@lumen.dev")
    anna = await factory.user(email="anna@lumen.dev")
    elena = await factory.user(email="elena@lumen.dev")
    igor = await factory.user(email="igor@lumen.dev")
    billing = await factory.team("Billing", members=[anna])
    mobile = await factory.team("Mobile", members=[anna, igor])
    crm = await factory.project("Lumen CRM", owner=igor, teams=[billing, mobile])
    bank = await factory.project("Mobile Bank Lite", owner=igor, teams=[mobile])
    site = await factory.project("Romashka site", owner=igor, teams=[billing])
    landing = await factory.project("Landing", owner=elena)
    shop = await factory.project("Shop App", owner=igor, members=[elena])
    hidden = await factory.project("Warehouse Pro", owner=pavel)
    return locals()


async def _visible(db, user):
    return set(await db.scalars(permissions.visible_project_ids(user)))


async def test_visible_projects_of_a_developer_are_the_union(db, factory):
    w = await _world(factory)

    assert await _visible(db, w["anna"]) == {w["crm"].id, w["bank"].id, w["site"].id}
    assert await _visible(db, w["elena"]) == {w["landing"].id, w["shop"].id}
    igor_sees = {w["crm"].id, w["bank"].id, w["site"].id, w["shop"].id}
    assert await _visible(db, w["igor"]) == igor_sees


async def test_administrator_sees_every_project(db, factory):
    w = await _world(factory)

    every = {w[k].id for k in ("crm", "bank", "site", "landing", "shop", "hidden")}
    assert await _visible(db, w["oleg"]) == every
    assert await _visible(db, w["pavel"]) == every


async def test_project_or_404(db, factory):
    w = await _world(factory)

    assert await permissions.sees_project(db, w["anna"], w["crm"].id)
    assert not await permissions.sees_project(db, w["anna"], w["hidden"].id)
    project = await permissions.project_or_404(db, w["anna"], w["crm"].id)
    assert project.id == w["crm"].id
    for project_id in (w["hidden"].id, 999999):
        with pytest.raises(WebError) as error:
            await permissions.project_or_404(db, w["anna"], project_id)
        assert (error.value.status, error.value.code) == (404, "not_found")


async def test_members_are_managed_by_the_owner_and_administrators(factory):
    w = await _world(factory)

    assert permissions.manages_members(w["igor"], w["crm"])
    assert permissions.manages_members(w["pavel"], w["crm"])
    assert not permissions.manages_members(w["anna"], w["crm"])
    assert not permissions.manages_members(w["elena"], w["shop"])


async def test_roles_and_administrators_access(factory):
    w = await _world(factory)  # ADMIN_EMAIL is oleg@lumen.dev (conftest)

    assert permissions.manages_roles(w["oleg"])
    assert not permissions.manages_roles(w["pavel"])
    assert not permissions.manages_roles(w["anna"])

    assert permissions.may_close_access(w["oleg"], w["pavel"])
    assert permissions.may_close_access(w["pavel"], w["anna"])
    assert not permissions.may_close_access(w["pavel"], w["oleg"])
    assert not permissions.may_close_access(w["oleg"], w["oleg"])
    assert not permissions.may_close_access(w["anna"], w["elena"])
    pavel2 = await factory.admin(email="pavel2@lumen.dev")
    assert not permissions.may_close_access(w["pavel"], pavel2)
