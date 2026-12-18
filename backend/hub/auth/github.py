"""GitHub OAuth sign-in (authlib), matched by the verified emails of the GitHub account.

The provider boundary is the HTTP traffic to github.com and api.github.com; tests replace it
with `set_transport(httpx.MockTransport(...))`.
"""

import secrets
from dataclasses import dataclass

import httpx
from authlib.integrations.httpx_client import AsyncOAuth2Client
from itsdangerous import BadSignature, URLSafeTimedSerializer

from hub.settings import get_settings

AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
TOKEN_URL = "https://github.com/login/oauth/access_token"
EMAILS_URL = "https://api.github.com/user/emails"
SCOPE = "read:user user:email"
CALLBACK_PATH = "/api/web/auth/github/callback"
STATE_COOKIE = "hub_oauth_state"
STATE_COOKIE_PATH = "/api/web/auth/github"
STATE_MAX_AGE = 600

_transport: httpx.AsyncBaseTransport | None = None


def set_transport(transport: httpx.AsyncBaseTransport | None) -> None:
    """Route the OAuth client's requests through `transport` (tests); `None` restores HTTP."""
    global _transport
    _transport = transport


class GitHubError(Exception):
    """GitHub did not confirm the account (cancelled, bad code, API failure)."""


def is_configured() -> bool:
    settings = get_settings()
    return bool(settings.github_client_id and settings.github_client_secret)


def callback_url() -> str:
    return get_settings().hub_base_url.rstrip("/") + CALLBACK_PATH


def _client() -> AsyncOAuth2Client:
    settings = get_settings()
    return AsyncOAuth2Client(
        client_id=settings.github_client_id,
        client_secret=settings.github_client_secret,
        token_endpoint_auth_method="client_secret_post",
        scope=SCOPE,
        redirect_uri=callback_url(),
        transport=_transport,
        timeout=15,
    )


def _state_serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(get_settings().session_secret, salt="hub-github-state")


@dataclass
class Authorization:
    url: str
    state_cookie: str


def start() -> Authorization:
    """The GitHub address to send the browser to, and the signed state to keep in a cookie."""
    state = secrets.token_urlsafe(24)
    url, _ = _client().create_authorization_url(AUTHORIZE_URL, state=state)
    return Authorization(url=url, state_cookie=_state_serializer().dumps(state))


def state_matches(cookie: str | None, state: str | None) -> bool:
    if not cookie or not state:
        return False
    try:
        expected = _state_serializer().loads(cookie, max_age=STATE_MAX_AGE)
    except BadSignature:
        return False
    return secrets.compare_digest(str(expected), state)


async def verified_emails(code: str) -> list[str]:
    """Exchange the code and read the verified emails of the account, primary first."""
    try:
        async with _client() as oauth:
            await oauth.fetch_token(TOKEN_URL, code=code)
            response = await oauth.get(
                EMAILS_URL, headers={"Accept": "application/vnd.github+json"}
            )
            response.raise_for_status()
            items = response.json()
    except Exception as error:  # authlib OAuthError, httpx errors, bad JSON
        raise GitHubError(str(error)) from error
    if not isinstance(items, list):
        raise GitHubError("unexpected answer of /user/emails")
    emails = [
        item
        for item in items
        if isinstance(item, dict) and item.get("verified") is True and item.get("email")
    ]
    emails.sort(key=lambda item: not item.get("primary"))
    return [str(item["email"]) for item in emails]
