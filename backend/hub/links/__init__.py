"""Client links on the website: the new link form, creating and closing links
(`/api/web/projects/{slug}/changes/{change}/links`, `/api/web/links/{id}/close`) and the
administrators' Links page (`/api/web/admin/links`)."""

from fastapi import FastAPI

from hub.links.router import router


def install(app: FastAPI) -> None:
    app.include_router(router)


__all__ = ["install", "router"]
