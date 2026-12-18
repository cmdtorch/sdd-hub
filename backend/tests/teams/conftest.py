"""Fixtures of the teams and admin tests: signed-in browsers and the Hub of the admin
mockups. Reuses the fixtures of the users tests (Oleg the configured administrator,
Pavel another administrator, Anna a developer)."""

from dataclasses import dataclass

import pytest

from hub.models import Project, Team, User
from tests.users.conftest import _users_env, anna, browser, oleg, pavel  # noqa: F401


@dataclass
class Lumen:
    """The teams, people and projects of the admin mockups.

    - Billing: Anna, Igor, Pavel (administrator). Mobile: Anna, Maria. Warehouse: Maria.
    - Lumen CRM (owner Igor, member Sergei): Billing, Mobile. Mobile Bank Lite: Mobile.
      Romashka site: Billing. Warehouse Pro: Warehouse. Internal portal: no team.
      Every project but Lumen CRM is owned by Oleg.
    - Elena is in no team, owns no project and is a member of none.
    """

    oleg: User
    pavel: User
    anna: User
    igor: User
    maria: User
    elena: User
    sergei: User
    billing: Team
    mobile: Team
    warehouse: Team
    crm: Project
    bank: Project
    site: Project
    pro: Project
    portal: Project


@pytest.fixture
async def lumen(factory, oleg, pavel, anna) -> Lumen:  # noqa: F811
    igor = await factory.user(email="igor@lumen.dev", name="Igor Volkov")
    maria = await factory.user(email="maria@lumen.dev", name="Maria Kim")
    elena = await factory.user(email="elena@lumen.dev", name="Elena Sokolova")
    sergei = await factory.user(email="sergei@lumen.dev", name="Sergei Orlov")
    billing = await factory.team("Billing", members=[anna, igor, pavel])
    mobile = await factory.team("Mobile", members=[anna, maria])
    warehouse = await factory.team("Warehouse", members=[maria])
    crm = await factory.project("Lumen CRM", owner=igor, members=[sergei], teams=[billing, mobile])
    bank = await factory.project("Mobile Bank Lite", owner=oleg, teams=[mobile])
    site = await factory.project("Romashka site", owner=oleg, teams=[billing])
    pro = await factory.project("Warehouse Pro", owner=oleg, teams=[warehouse])
    portal = await factory.project("Internal portal", owner=oleg)
    return Lumen(
        oleg=oleg,
        pavel=pavel,
        anna=anna,
        igor=igor,
        maria=maria,
        elena=elena,
        sergei=sergei,
        billing=billing,
        mobile=mobile,
        warehouse=warehouse,
        crm=crm,
        bank=bank,
        site=site,
        pro=pro,
        portal=portal,
    )
