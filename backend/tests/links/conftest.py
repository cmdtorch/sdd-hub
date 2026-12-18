"""Fixtures of the client-links tests: signed-in browsers and the people of the scenarios
(Oleg the configured administrator, Anna and Igor in Billing, Elena in Contractors), the
Lumen CRM project with change add-invoice-export. Reuses the projects fixtures."""

import pytest

from hub.models import Change, Link, Project, Team, User
from tests.links.helpers import lumen_change
from tests.projects.conftest import billing, igor, mobile  # noqa: F401
from tests.users.conftest import _users_env, anna, browser, oleg, pavel  # noqa: F401


@pytest.fixture
async def elena(factory) -> User:
    return await factory.user(email="elena@lumen.dev", name="Elena Sokolova")


@pytest.fixture
async def lumen(factory, oleg, billing) -> Project:  # noqa: F811
    """Lumen CRM, open to Billing (Anna and Igor)."""
    return await factory.project("Lumen CRM", owner=oleg, teams=[billing])


@pytest.fixture
async def change(factory, lumen) -> Change:
    return await lumen_change(factory, lumen)


@pytest.fixture
async def details(factory, change, anna) -> Link:  # noqa: F811
    """The open link "Invoice export: details" holding questions 1 to 7."""
    return await factory.link(
        change, questions=range(1, 8), name="Invoice export: details", author=anna
    )


@pytest.fixture
async def contractors(factory, elena) -> Team:
    return await factory.team("Contractors", members=[elena])
