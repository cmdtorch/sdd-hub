"""Projects of the website (`/api/web/projects`): creation, the token, members, archive."""

from fastapi import FastAPI

from hub.projects.router import router


def install(app: FastAPI) -> None:
    app.include_router(router)


__all__ = ["install", "router"]
