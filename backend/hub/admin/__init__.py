"""Projects of the administration pages (`/api/web/admin/projects`)."""

from fastapi import FastAPI

from hub.admin.router import router


def install(app: FastAPI) -> None:
    app.include_router(router)


__all__ = ["install", "router"]
