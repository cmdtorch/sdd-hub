"""Fixtures of the change-tracking tests: signed-in browsers and the people of the scenarios
(Oleg the configured administrator, Anna and Igor in Billing). Reuses the projects fixtures."""

from tests.projects.conftest import billing, igor, mobile  # noqa: F401
from tests.users.conftest import _users_env, anna, browser, oleg, pavel  # noqa: F401
