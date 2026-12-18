"""CSRF protection of the website API (double-submit cookie).

Every `/api/web/` response gives the browser a random `hub_csrf` cookie, readable by the page's
script, when it has none. Unsafe methods (POST, PUT, PATCH, DELETE) must echo its value in the
`X-CSRF-Token` header; otherwise `403 csrf_failed`. Another site can neither read the cookie nor
set the header, so it cannot forge such a request.
"""

import hmac
import secrets

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from hub.auth.cookies import secure_cookies
from hub.auth.errors import error_response

CSRF_COOKIE = "hub_csrf"
CSRF_HEADER = "x-csrf-token"
WEB_PREFIX = "/api/web/"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
CSRF_MAX_AGE = 365 * 24 * 3600


def _cookie(scope: Scope, name: str) -> str | None:
    for key, value in scope.get("headers", []):
        if key == b"cookie":
            for part in value.decode("latin-1").split(";"):
                k, _, v = part.strip().partition("=")
                if k == name and v:
                    return v
    return None


def _header(scope: Scope, name: str) -> str | None:
    raw = name.encode()
    for key, value in scope.get("headers", []):
        if key == raw:
            return value.decode("latin-1")
    return None


class CsrfMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith(WEB_PREFIX):
            await self.app(scope, receive, send)
            return

        cookie = _cookie(scope, CSRF_COOKIE)
        if scope["method"] not in SAFE_METHODS:
            header = _header(scope, CSRF_HEADER)
            if not cookie or not header or not hmac.compare_digest(cookie, header):
                response = error_response(403, "csrf_failed", "Missing or invalid CSRF token")
                await response(scope, receive, send)
                return

        if cookie:
            await self.app(scope, receive, send)
            return

        token = secrets.token_urlsafe(32)
        attributes = f"{CSRF_COOKIE}={token}; Path=/; Max-Age={CSRF_MAX_AGE}; SameSite=Lax"
        if secure_cookies():
            attributes += "; Secure"

        async def send_with_cookie(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append((b"set-cookie", attributes.encode("latin-1")))
                message = {**message, "headers": headers}
            await send(message)

        await self.app(scope, receive, send_with_cookie)
