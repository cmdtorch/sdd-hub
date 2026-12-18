"""Fixtures of the users tests: the configured administrator, signed-in browsers and the
people of the scenarios (Oleg the configured administrator, Pavel another administrator,
Anna a developer)."""

from collections.abc import AsyncIterator, Awaitable, Callable, Iterator

import httpx
import pytest

from hub.auth import github as hub_github
from hub.main import create_app
from hub.models import User
from hub.settings import get_settings
from tests.auth.conftest import FakeGitHub
from tests.users.helpers import ADMIN_EMAIL, sign_in

Browser = Callable[..., Awaitable[httpx.AsyncClient]]


@pytest.fixture(autouse=True)
def _users_env(_test_env, monkeypatch) -> None:
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN_EMAIL)
    monkeypatch.setenv("SESSION_SECRET", "test-session-secret")
    monkeypatch.setenv("GITHUB_CLIENT_ID", "test-client-id")
    monkeypatch.setenv("GITHUB_CLIENT_SECRET", "test-client-secret")
    get_settings.cache_clear()


@pytest.fixture
def github() -> Iterator[FakeGitHub]:
    """GitHub stubbed at the provider boundary (as in the sign-in tests)."""
    fake = FakeGitHub()
    hub_github.set_transport(httpx.MockTransport(fake.handle))
    yield fake
    hub_github.set_transport(None)


@pytest.fixture
async def browser(db) -> AsyncIterator[Browser]:
    """`await browser(user)`: a new browser with its own cookies, signed in as `user`
    (or not signed in when `user` is None)."""
    clients: list[httpx.AsyncClient] = []

    async def open_browser(user: User | None = None) -> httpx.AsyncClient:
        client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=create_app()), base_url="http://testserver"
        )
        clients.append(client)
        if user is not None:
            await sign_in(db, client, user)
        return client

    yield open_browser
    for client in clients:
        await client.aclose()


@pytest.fixture
async def oleg(factory) -> User:
    return await factory.admin(email=ADMIN_EMAIL, name="Oleg Smirnov")


@pytest.fixture
async def pavel(factory) -> User:
    return await factory.admin(email="pavel@lumen.dev", name="Pavel Zaitsev")


@pytest.fixture
async def anna(factory) -> User:
    return await factory.user(email="anna@lumen.dev", name="Anna Petrova")
