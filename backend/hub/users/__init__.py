"""Users, roles and invitations of the administration pages (`/api/web/admin/users`)."""

from fastapi import FastAPI

from hub.users.router import router


def install(app: FastAPI) -> None:
    app.include_router(router)


__all__ = ["install", "router"]
