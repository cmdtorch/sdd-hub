"""Fixtures of the client-answering tests: Anna Petrova, the Lumen CRM project with the change
`add-invoice-export` uploaded through the kit API (blobs included) and the link
"Invoice export: details" holding its 7 questions and the 3 `sources/` files.

The clock is frozen at 12 December 2026, 10:00 UTC, so the link is open until 19 December.
"""

from datetime import UTC, datetime

import pytest

from hub.models import Change, Link, Project
from tests.client.helpers import CHANGE, LINK_NAME, MATERIALS, upload_blobs, upload_change
from tests.kit.helpers import changes_of
from tests.projects.conftest import billing, igor, mobile  # noqa: F401
from tests.users.conftest import _users_env, anna, browser, oleg, pavel  # noqa: F401

DECEMBER_12 = datetime(2026, 12, 12, 10, 0, tzinfo=UTC)


@pytest.fixture
def december(frozen_clock):
    frozen_clock.set(DECEMBER_12)
    return frozen_clock


@pytest.fixture
async def lumen(factory, oleg, billing) -> Project:  # noqa: F811
    """Lumen CRM, open to Billing (Anna and Igor)."""
    return await factory.project("Lumen CRM", owner=oleg, teams=[billing])


@pytest.fixture
async def change(client, db, lumen, december) -> Change:
    response = await upload_change(client, lumen.plain_token)
    await upload_blobs(client, lumen.plain_token, response.json()["missing"])
    [row] = [c for c in await changes_of(db, lumen.id) if c.name == CHANGE]
    return row


@pytest.fixture
async def link(factory, change, anna, december) -> Link:  # noqa: F811
    """The open link "Invoice export: details" by Anna, questions 1 to 7, the 3 materials."""
    return await factory.link(
        change, questions=range(1, 8), files=MATERIALS, name=LINK_NAME, author=anna
    )
