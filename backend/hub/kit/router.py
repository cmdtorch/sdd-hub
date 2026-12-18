"""Routes of the kit API, version 1. Every route depends on `kit_project`."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response

from hub.kit.answers import change_answers, mark_pulled, pending_answers
from hub.kit.auth import DbSession, kit_project
from hub.kit.blobs import store_blob
from hub.kit.state import archive_change, change_state
from hub.kit.upload import upload_change
from hub.models import Project

router = APIRouter(prefix="/api/v1", dependencies=[Depends(kit_project)])

KitProject = Annotated[Project, Depends(kit_project)]


@router.post("/changes/{change}/upload")
async def upload(
    change: str,
    request: Request,
    project: KitProject,
    session: DbSession,
) -> dict[str, object]:
    return await upload_change(session, project, change, await request.body())


@router.put("/blobs/{sha256}", status_code=204)
async def put_blob(
    sha256: str,
    request: Request,
    project: KitProject,
    session: DbSession,
) -> Response:
    await store_blob(
        session, project, sha256, request.headers.get("content-length"), request.stream()
    )
    return Response(status_code=204)


@router.get("/changes/{change}")
async def get_change(change: str, project: KitProject, session: DbSession) -> dict[str, object]:
    return await change_state(session, project, change)


@router.get("/answers/pending")
async def get_pending(project: KitProject, session: DbSession) -> dict[str, object]:
    return await pending_answers(session, project)


@router.get("/changes/{change}/answers")
async def get_answers(
    change: str, project: KitProject, session: DbSession, pending: str | None = None
) -> dict[str, object]:
    """`?pending=1`: the unpulled answers (the kit's call); without it every sent answer."""
    return await change_answers(session, project, change, pending_only=pending == "1")


@router.post("/changes/{change}/answers/pulled", status_code=204)
async def post_pulled(
    change: str, request: Request, project: KitProject, session: DbSession
) -> Response:
    await mark_pulled(session, project, change, await request.body())
    return Response(status_code=204)


@router.post("/changes/{change}/archive", status_code=204)
async def post_archive(change: str, project: KitProject, session: DbSession) -> Response:
    await archive_change(session, project, change)
    return Response(status_code=204)
