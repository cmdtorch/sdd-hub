"""The built frontend, served by the backend (design.md, Repository layout).

The React app is built into `FRONTEND_DIST` (default `frontend/dist` of the repository,
`/app/frontend` in the Docker image). A `GET` or `HEAD` that no route answers and that is not
under `/api/` or `/healthz` gets the file of that path from the folder, or `index.html` so the
browser router shows the page (`/login`, `/l/<token>`, `/p/<slug>/...`). A missing file under
`/assets/` stays `404`. The APIs are never shadowed: their unknown paths keep the JSON `404`,
and their routes, wrong methods (`405`) and errors are untouched, because the frontend is only
the answer to a "not found" of the router.
"""

from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import FileResponse, Response
from starlette.exceptions import HTTPException as StarletteHTTPException

from hub.settings import get_settings

API_PREFIXES = ("/api/", "/healthz")
ASSETS_PREFIX = "/assets/"
PAGE_METHODS = {"GET", "HEAD"}


def _is_backend_path(path: str) -> bool:
    return path == "/api" or any(path == p.rstrip("/") or path.startswith(p) for p in API_PREFIXES)


def frontend_file(dist: Path, path: str) -> Path | None:
    """The file of the built frontend answering `path`, or `None` (no build, or a missing asset)."""
    root = dist.resolve()
    index = root / "index.html"
    if not index.is_file():
        return None
    relative = path.lstrip("/")
    if relative:
        candidate = (root / relative).resolve()
        if candidate.is_relative_to(root) and candidate.is_file():
            return candidate
    if path.startswith(ASSETS_PREFIX):
        return None
    return index


async def _not_found_or_page(request: Request, exc: StarletteHTTPException) -> Response:
    if (
        exc.status_code == 404
        and request.method in PAGE_METHODS
        and not _is_backend_path(request.url.path)
    ):
        file = frontend_file(get_settings().frontend_dist, request.url.path)
        if file is not None:
            headers = {"Cache-Control": "no-cache"} if file.name == "index.html" else None
            return FileResponse(file, headers=headers)
    return await http_exception_handler(request, exc)


def install(app: FastAPI) -> None:
    """Serve the built frontend from `app` for the paths no route answers."""
    app.add_exception_handler(StarletteHTTPException, _not_found_or_page)
