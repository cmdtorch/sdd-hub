"""Error answers of the kit API: a status with a small JSON body and no project data."""

from typing import Any

from fastapi import Request
from fastapi.responses import JSONResponse

MIN_API_VERSION = 1


class KitError(Exception):
    def __init__(
        self, status: int, body: dict[str, Any], headers: dict[str, str] | None = None
    ) -> None:
        super().__init__(status, body)
        self.status = status
        self.body = body
        self.headers = headers


def bad_request(message: str) -> KitError:
    return KitError(400, {"error": message})


def unauthorized() -> KitError:
    return KitError(
        401, {"error": "Missing, unknown or revoked token"}, {"WWW-Authenticate": "Bearer"}
    )


def not_found() -> KitError:
    return KitError(404, {"error": "The change is not in the Hub"})


def too_large(limit: int) -> KitError:
    return KitError(413, {"error": f"The file is larger than {limit} bytes"})


def upgrade_required() -> KitError:
    return KitError(426, {"minApiVersion": MIN_API_VERSION})


async def kit_error_handler(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, KitError)
    return JSONResponse(exc.body, status_code=exc.status, headers=exc.headers)
