"""Error answers of the website API: `{"error": {"code", "message", "field"?}}`."""

from fastapi import Request
from fastapi.responses import JSONResponse

ACCESS_DENIED = "You have no access to the Hub. Ask an administrator to invite you."
LINK_EXPIRED = "This sign-in link has expired or was already used"


class WebError(Exception):
    """Raise it from any `/api/web/` route; the handler turns it into the error body."""

    def __init__(self, status: int, code: str, message: str, field: str | None = None) -> None:
        super().__init__(status, code, message)
        self.status = status
        self.code = code
        self.message = message
        self.field = field

    def body(self) -> dict:
        error = {"code": self.code, "message": self.message}
        if self.field is not None:
            error["field"] = self.field
        return {"error": error}


def error_response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(WebError(status, code, message).body(), status_code=status)


async def web_error_handler(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, WebError)
    return JSONResponse(exc.body(), status_code=exc.status)


def unauthorized() -> WebError:
    return WebError(401, "unauthorized", "Sign in to continue")


def access_denied() -> WebError:
    return WebError(403, "access_denied", ACCESS_DENIED)


def link_expired() -> WebError:
    return WebError(400, "link_expired", LINK_EXPIRED)
