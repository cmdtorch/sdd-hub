"""Change tracking of the website API. Every route needs a signed-in user (`401`); a project
the user does not see, or a change it does not have, answers `404 not_found`. Ids are
strings, dates ISO 8601 UTC. Expired links are closed (lazily) before anything is reported.

- `GET /api/web/projects/{slug}/changes?status=active|archived|all` (default `active`)
  → `{status, tabs: {active, archived, all}, changes: [row]}`, newest upload first
- `GET /api/web/projects/{slug}/changes/{change}?filter=all|unanswered|answered` (default
  `all`) → `{change, project, counters, filter, filters, questions, states, links, files}`
- `GET /api/web/projects/{slug}/changes/{change}/files/{path}` → the file body of the latest
  upload, as an attachment, with `Content-Security-Policy: sandbox` and
  `X-Content-Type-Options: nosniff`; `404 not_uploaded` when the Hub does not hold it yet
"""

import mimetypes
from pathlib import PurePosixPath
from typing import Annotated, Literal
from urllib.parse import quote

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub import links_lifetime
from hub.auth.errors import WebError
from hub.auth.sessions import CurrentUser
from hub.changes import read_models
from hub.db import get_session
from hub.kit.blob_store import blob_path
from hub.models import Blob, Change, ChangeFile, Project
from hub.permissions import not_found, project_by_slug_or_404
from hub.settings import get_settings

DbSession = Annotated[AsyncSession, Depends(get_session)]
CONTENT_TYPES = {
    "md": "text/markdown; charset=utf-8",
    "markdown": "text/markdown; charset=utf-8",
    "txt": "text/plain; charset=utf-8",
    "webp": "image/webp",
}

router = APIRouter(prefix="/api/web/projects")


async def _change_or_404(session: AsyncSession, project: Project, name: str) -> Change:
    change = await session.scalar(
        select(Change).where(Change.project_id == project.id, Change.name == name)
    )
    if change is None:
        raise not_found()
    return change


def _content_type(path: str) -> str:
    kind = read_models.file_type(path)
    if kind in CONTENT_TYPES:
        return CONTENT_TYPES[kind]
    guessed, _ = mimetypes.guess_type(PurePosixPath(path).name, strict=False)
    return guessed or "application/octet-stream"


def _disposition(path: str) -> str:
    name = PurePosixPath(path).name or "file"
    fallback = "".join(
        c if c.isascii() and c.isprintable() and c not in '"\\' else "_" for c in name
    )
    return f"attachment; filename=\"{fallback}\"; filename*=UTF-8''{quote(name, safe='')}"


@router.get("/{slug}/changes")
async def list_changes(
    slug: str,
    user: CurrentUser,
    session: DbSession,
    status: Annotated[Literal["active", "archived", "all"], Query()] = "active",
) -> dict:
    project = await project_by_slug_or_404(session, user, slug)
    await links_lifetime.expire_links(session, project_id=project.id)
    await session.commit()
    return await read_models.change_list(session, project, status)


@router.get("/{slug}/changes/{change}")
async def get_change(
    slug: str,
    change: str,
    user: CurrentUser,
    session: DbSession,
    filter: Annotated[Literal["all", "unanswered", "answered"], Query()] = "all",
) -> dict:
    project = await project_by_slug_or_404(session, user, slug)
    row = await _change_or_404(session, project, change)
    await links_lifetime.expire_links(session, change_id=row.id)
    await session.commit()
    return await read_models.change_page(session, project, row, filter)


@router.get("/{slug}/changes/{change}/files/{path:path}")
async def get_change_file(
    slug: str, change: str, path: str, user: CurrentUser, session: DbSession
) -> FileResponse:
    """Only a file listed by the latest upload of the change, from the project's blobs."""
    project = await project_by_slug_or_404(session, user, slug)
    row = await _change_or_404(session, project, change)
    listed = await session.scalar(
        select(ChangeFile).where(ChangeFile.change_id == row.id, ChangeFile.path == path)
    )
    if listed is None:
        raise not_found()
    blob = await session.scalar(
        select(Blob).where(Blob.project_id == project.id, Blob.sha256 == listed.sha256)
    )
    stored = blob_path(get_settings().blob_dir, project.id, listed.sha256)
    if blob is None or not stored.is_file():
        raise WebError(404, "not_uploaded", "The file is not uploaded yet")
    return FileResponse(
        stored,
        media_type=_content_type(path),
        headers={
            "Content-Disposition": _disposition(path),
            "Content-Security-Policy": "sandbox",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )
