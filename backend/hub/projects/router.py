"""Projects of the website API. Every route needs a signed-in user (`401`); a project the
user does not see answers `404 not_found`. Ids are strings, dates ISO 8601 UTC.

- `GET    /api/web/projects?q=` → `{projects: [row]}` (the projects the user sees; `q` keeps
  names containing it, ignoring case)
- `POST   /api/web/projects` `{name}` → `201 {project, token, hubUrl, connect}`; the only
  answer holding the full token besides reissue. `422 invalid` (field `name`)
- `GET    /api/web/projects/{slug}` → `{project}` (token masked)
- `POST   /api/web/projects/{slug}/token/reissue` `{confirm: true}` → `{project, token, hubUrl,
  connect}`; the old token stops at once. `422 confirmation_required`
- `POST   /api/web/projects/{slug}/archive` `{confirm: true}` → `{project}`; closes every open
  link with reason `project archived`. `422 confirmation_required`
- `GET    /api/web/projects/{slug}/member-candidates?q=` → `{users}`; `403 forbidden`
- `POST   /api/web/projects/{slug}/members` `{userId}` → `{project}`; `403`, `422 invalid`
- `DELETE /api/web/projects/{slug}/members/{userId}` → `{project}`; `403`

Reissue and archive are open to every user who sees the project; members are managed by the
owner and the administrators.
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.audit import events as audit
from hub.auth.errors import WebError
from hub.auth.sessions import CurrentUser
from hub.db import get_session
from hub.links_lifetime import close_open_links
from hub.models import Change, Project, ProjectMember, User
from hub.permissions import forbidden, manages_members, project_by_slug_or_404
from hub.projects import read_models
from hub.projects.schemas import AddMemberRequest, ConfirmRequest, CreateProjectRequest
from hub.projects.slugs import free_slug
from hub.settings import get_settings
from hub.tokens import hash_token, new_project_token

DbSession = Annotated[AsyncSession, Depends(get_session)]
ARCHIVE_REASON = "project archived"
SLUG_ATTEMPTS = 5

router = APIRouter(prefix="/api/web/projects")


def _confirmation_required(what: str) -> WebError:
    return WebError(422, "confirmation_required", f"Confirm {what}", "confirm")


def _unknown_user() -> WebError:
    return WebError(422, "invalid", "No Hub user to add", "userId")


def _set_token(project: Project) -> str:
    token = new_project_token()
    project.token_hash = hash_token(token)
    project.token_last4 = token[-4:]
    return token


async def _with_token(session: AsyncSession, user: User, project: Project, token: str) -> dict:
    hub_url = get_settings().hub_base_url.rstrip("/")
    return {
        "project": await read_models.project_page(session, user, project),
        "token": token,
        "hubUrl": hub_url,
        "connect": [f"export SDD_HUB_URL={hub_url}", f"export SDD_HUB_TOKEN={token}"],
    }


def _member_params(project: Project, member: User) -> dict[str, Any]:
    return {
        "projectId": project.id,
        "project": project.name,
        "userId": member.id,
        "user": audit.person(member),
    }


async def _managed(session: AsyncSession, user: User, slug: str) -> Project:
    project = await project_by_slug_or_404(session, user, slug)
    if not manages_members(user, project):
        raise forbidden("Only the owner and the administrators manage the members")
    return project


@router.get("")
async def list_projects(
    user: CurrentUser, session: DbSession, q: Annotated[str | None, Query()] = None
) -> dict:
    return {"projects": await read_models.project_list(session, user, q)}


@router.post("", status_code=201)
async def create_project(body: CreateProjectRequest, user: CurrentUser, session: DbSession) -> dict:
    """The creator becomes the owner; the project is open to no team and has no members."""
    for attempt in range(SLUG_ATTEMPTS):
        project = Project(
            name=body.name, slug=await free_slug(session, body.name), owner_id=user.id
        )
        token = _set_token(project)
        session.add(project)
        try:
            await session.flush()
            await audit.record(
                session,
                audit.PROJECT_CREATED,
                user,
                {"projectId": project.id, "project": project.name},
                team_ids=[],
            )
            await session.commit()
            break
        except IntegrityError:  # a concurrent creation took the slug
            await session.rollback()
            if attempt == SLUG_ATTEMPTS - 1:
                raise
    return await _with_token(session, user, project, token)


@router.get("/{slug}")
async def get_project(slug: str, user: CurrentUser, session: DbSession) -> dict:
    project = await project_by_slug_or_404(session, user, slug)
    return {"project": await read_models.project_page(session, user, project)}


@router.post("/{slug}/token/reissue")
async def reissue_token(
    slug: str, body: ConfirmRequest, user: CurrentUser, session: DbSession
) -> dict:
    project = await project_by_slug_or_404(session, user, slug)
    if not body.confirm:
        raise _confirmation_required("reissuing the token")
    token = _set_token(project)
    await audit.record(
        session,
        audit.PROJECT_TOKEN_REISSUED,
        user,
        {"projectId": project.id, "project": project.name},
        project,
    )
    await session.commit()
    return await _with_token(session, user, project, token)


@router.post("/{slug}/archive")
async def archive_project(
    slug: str, body: ConfirmRequest, user: CurrentUser, session: DbSession
) -> dict:
    project = await project_by_slug_or_404(session, user, slug)
    if not body.confirm:
        raise _confirmation_required("archiving the project")
    if project.archived_at is None:
        project.archived_at = clock.now()
        await audit.record(
            session,
            audit.PROJECT_ARCHIVED,
            user,
            {"projectId": project.id, "project": project.name},
            project,
        )
    change_ids = await session.scalars(select(Change.id).where(Change.project_id == project.id))
    for change_id in list(change_ids):
        await close_open_links(session, change_id, ARCHIVE_REASON, closed_by_id=user.id)
    await session.commit()
    return {"project": await read_models.project_page(session, user, project)}


@router.get("/{slug}/member-candidates")
async def member_candidates(
    slug: str, user: CurrentUser, session: DbSession, q: Annotated[str, Query()] = ""
) -> dict[str, Any]:
    project = await _managed(session, user, slug)
    return {"users": await read_models.member_candidates(session, project, q)}


@router.post("/{slug}/members")
async def add_member(
    slug: str, body: AddMemberRequest, user: CurrentUser, session: DbSession
) -> dict:
    """Add an existing Hub user with open access; adding the owner or a member again
    changes nothing."""
    project = await _managed(session, user, slug)
    try:
        member_id = int(body.user_id)
    except ValueError:
        raise _unknown_user() from None
    member = await session.get(User, member_id)
    if member is None or member.access != "open":
        raise _unknown_user()
    already = await session.get(ProjectMember, (project.id, member.id))
    if member.id != project.owner_id and already is None:
        await audit.record(
            session,
            audit.PROJECT_MEMBER_ADDED,
            user,
            _member_params(project, member),
            project,
        )
        session.add(ProjectMember(project_id=project.id, user_id=member.id))
        try:
            await session.commit()
        except IntegrityError:  # added at the same moment by another request
            await session.rollback()
    return {"project": await read_models.project_page(session, user, project)}


@router.delete("/{slug}/members/{user_id}")
async def remove_member(slug: str, user_id: int, user: CurrentUser, session: DbSession) -> dict:
    project = await _managed(session, user, slug)
    removed = await session.scalars(
        delete(ProjectMember)
        .where(ProjectMember.project_id == project.id, ProjectMember.user_id == user_id)
        .returning(ProjectMember.user_id)
    )
    if removed.first() is not None:
        member = await session.get(User, user_id)
        assert member is not None
        await audit.record(
            session,
            audit.PROJECT_MEMBER_REMOVED,
            user,
            _member_params(project, member),
            project,
        )
    await session.commit()
    return {"project": await read_models.project_page(session, user, project)}
