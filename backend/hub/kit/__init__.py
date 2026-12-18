"""The kit API under `/api/v1/` (docs/hub-api.md, API version 1)."""

from fastapi import FastAPI

from hub.kit.errors import KitError, kit_error_handler
from hub.kit.router import router


def install(app: FastAPI) -> None:
    """Mount the kit API and its error answers on `app`."""
    app.add_exception_handler(KitError, kit_error_handler)
    app.include_router(router)


__all__ = ["install", "router"]
