"""The audit log: `record(...)` at each recorded action (hub.audit.events) and the
administrators' Audit page (`/api/web/admin/audit`, hub.audit.router)."""

from fastapi import FastAPI

from hub.audit.events import record


def install(app: FastAPI) -> None:
    from hub.audit.router import router

    app.include_router(router)


__all__ = ["install", "record"]
