"""Fixtures of the audit tests: the Hub of the admin mockups (tests/teams/conftest.py):
Oleg the configured administrator, Pavel another administrator, Anna a developer, the teams
Billing, Mobile and Warehouse and the projects Lumen CRM (Billing, Mobile), Mobile Bank Lite
(Mobile), Romashka site (Billing), Warehouse Pro (Warehouse) and Internal portal (no team).

The factories write rows directly, so the audit log is empty when a test starts."""

from tests.teams.conftest import lumen  # noqa: F401
from tests.users.conftest import _users_env, anna, browser, oleg, pavel  # noqa: F401
