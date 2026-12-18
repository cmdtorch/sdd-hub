"""Fixtures of the sign-in tests: the configured administrator and a stubbed GitHub.

GitHub is stubbed at the provider boundary: the OAuth client of `hub.auth.github` talks to an
`httpx.MockTransport` that plays github.com (token exchange) and api.github.com (emails).
"""

import json
from collections.abc import AsyncIterator, Iterator
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import parse_qs

import httpx
import pytest

from hub.auth import github as hub_github
from hub.main import create_app
from hub.settings import get_settings

ADMIN_EMAIL = "oleg@lumen.dev"


@pytest.fixture(autouse=True)
def _auth_env(_test_env, monkeypatch) -> None:
    """ADMIN_EMAIL=oleg@lumen.dev and a configured GitHub OAuth app for every sign-in test."""
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN_EMAIL)
    monkeypatch.setenv("GITHUB_CLIENT_ID", "test-client-id")
    monkeypatch.setenv("GITHUB_CLIENT_SECRET", "test-client-secret")
    monkeypatch.setenv("SESSION_SECRET", "test-session-secret")
    get_settings.cache_clear()


@dataclass
class FakeGitHub:
    """github.com and api.github.com as the Hub's OAuth client sees them."""

    emails: list[dict[str, Any]] = field(default_factory=list)
    codes: list[str] = field(default_factory=list)
    reject_code: bool = False

    def account(self, *addresses: str, unverified: tuple[str, ...] = ()) -> None:
        """The signed-in GitHub account has these verified (and unverified) emails."""
        self.emails = [
            {"email": a, "verified": True, "primary": i == 0, "visibility": None}
            for i, a in enumerate(addresses)
        ] + [
            {"email": a, "verified": False, "primary": False, "visibility": None}
            for a in unverified
        ]

    def handle(self, request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if request.method == "POST" and url == hub_github.TOKEN_URL:
            form = parse_qs(request.content.decode())
            self.codes.append(form.get("code", [""])[0])
            if self.reject_code:
                return httpx.Response(200, json={"error": "bad_verification_code"})
            return httpx.Response(
                200,
                json={"access_token": "gho_test", "token_type": "bearer", "scope": "user:email"},
            )
        if request.method == "GET" and url == hub_github.EMAILS_URL:
            if request.headers.get("Authorization") != "Bearer gho_test":
                return httpx.Response(401, json={"message": "Bad credentials"})
            return httpx.Response(200, content=json.dumps(self.emails))
        return httpx.Response(404, json={"message": "Not Found"})


@pytest.fixture
def github() -> Iterator[FakeGitHub]:
    fake = FakeGitHub()
    hub_github.set_transport(httpx.MockTransport(fake.handle))
    yield fake
    hub_github.set_transport(None)


@pytest.fixture
async def other_client(db) -> AsyncIterator[httpx.AsyncClient]:
    """A second browser, with its own cookies."""
    transport = httpx.ASGITransport(app=create_app())
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as c:
        yield c
