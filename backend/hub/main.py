"""FastAPI application of the Hub."""

from fastapi import FastAPI

from hub import admin, audit, auth, changes, client, kit, links, projects, spa, teams, users


def create_app() -> FastAPI:
    app = FastAPI(title="sdd-hub", docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/healthz")
    async def healthz() -> dict[str, str]:
        return {"status": "ok"}

    kit.install(app)
    auth.install(app)
    users.install(app)
    projects.install(app)
    changes.install(app)
    teams.install(app)
    admin.install(app)
    links.install(app)
    client.install(app)
    audit.install(app)
    spa.install(app)
    return app


app = create_app()
