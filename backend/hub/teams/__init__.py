"""Teams of the administration pages (`/api/web/admin/teams`)."""

from fastapi import FastAPI

from hub.teams.router import router


def install(app: FastAPI) -> None:
    app.include_router(router)


__all__ = ["install", "router"]
