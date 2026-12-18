"""Fixtures of the projects tests: signed-in browsers and the people of the scenarios
(Oleg the configured administrator, Pavel another administrator, Anna in Billing and Mobile,
Igor in Billing). Reuses the fixtures of the users tests."""

import pytest

from hub.models import Team, User
from tests.users.conftest import _users_env, anna, browser, oleg, pavel  # noqa: F401


@pytest.fixture
async def igor(factory) -> User:
    return await factory.user(email="igor@lumen.dev", name="Igor Volkov")


@pytest.fixture
async def billing(factory, anna, igor) -> Team:  # noqa: F811
    return await factory.team("Billing", members=[anna, igor])


@pytest.fixture
async def mobile(factory, anna) -> Team:  # noqa: F811
    return await factory.team("Mobile", members=[anna])
