"""Sign-in and sessions of the website API (`/api/web/`).

- `install(app)`: the error body handler, the CSRF middleware and the sign-in routes.
- `CurrentUser` / `current_user`: the dependency of every developer and admin route
  (`401 unauthorized` without a session).
- `WebError`: raise it for `{"error": {"code", "message", "field"?}}` answers.
"""

from fastapi import FastAPI, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from hub.auth.csrf import WEB_PREFIX, CsrfMiddleware
from hub.auth.errors import WebError, web_error_handler
from hub.auth.router import router
from hub.auth.sessions import CurrentUser, current_user, optional_user, revoke_user_sessions


async def _validation_error_handler(request: Request, exc: Exception) -> JSONResponse:
    """`/api/web/` validation errors in the website error body; elsewhere FastAPI's own."""
    assert isinstance(exc, RequestValidationError)
    if not request.url.path.startswith(WEB_PREFIX):
        return await request_validation_exception_handler(request, exc)
    first = exc.errors()[0] if exc.errors() else {}
    location = [str(p) for p in first.get("loc", ()) if p not in ("body", "query", "path")]
    message = str(first.get("msg", "Invalid request")).removeprefix("Value error, ")
    error = WebError(422, "invalid", message, ".".join(location) or None)
    return JSONResponse(error.body(), status_code=422)


def install(app: FastAPI) -> None:
    app.add_exception_handler(WebError, web_error_handler)
    app.add_exception_handler(RequestValidationError, _validation_error_handler)
    app.add_middleware(CsrfMiddleware)
    app.include_router(router)


__all__ = [
    "CurrentUser",
    "WebError",
    "current_user",
    "install",
    "optional_user",
    "revoke_user_sessions",
    "router",
]
