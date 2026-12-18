"""Change tracking on the website (`/api/web/projects/{slug}/changes`): the changes of a
project, a change page and the change's files."""

from fastapi import FastAPI

from hub.changes.router import router


def install(app: FastAPI) -> None:
    app.include_router(router)


__all__ = ["install", "router"]
