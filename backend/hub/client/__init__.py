"""The client link page API (`/api/client/<link token>`): the link payload, drafts, sending
and the link's materials. The link token is the credential: no session, no CSRF."""

from fastapi import FastAPI

from hub.client.router import router


def install(app: FastAPI) -> None:
    app.include_router(router)


__all__ = ["install", "router"]
