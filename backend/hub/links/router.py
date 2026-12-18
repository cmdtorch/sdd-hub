"""Client links of the website API. Every route needs a signed-in user (`401`); a project the
user does not see, or a change or link it does not have, answers `404 not_found`. Ids are
strings, dates ISO 8601 UTC. Expired links are closed (lazily) before anything is decided.

Developers (every user who sees the project; administrators see every project):

- `GET  /api/web/projects/{slug}/changes/{change}/links/new` → the new link form:
  `{change: {id, name, path, archived, codingStarted, canCreateLinks}, project: {id, name,
  slug}, author: {id, name, email}, lifetimeDays: 7, expiresAt, questions: [{number, round,
  followUpOf, text, multiple, teamAnswer, clientAnswered, locked: null | {reason:
  "open_link" | "answered_before_coding", link: {id, name} | null, message}}], files: [{path,
  size, type, kind}]}` (`sources/` files only)
- `POST /api/web/projects/{slug}/changes/{change}/links` `{name, questions: [number], files:
  [path]}` → `201 {link}` (the row of the change page's `links`); `422 invalid` (field
  `name`, `questions` or `files`); `409 change_archived`, `project_archived`,
  `question_locked` (a question on another open link, a race included) or
  `answered_before_coding`
- `POST /api/web/links/{id}/close` `{confirm: true}` → `{link}`; `422 confirmation_required`;
  `409 link_closed` when it is already closed (a closed link never reopens)

Administrators: `GET /api/web/admin/links?teamId=&open=&authorId=&project=` → `{links: [row],
teams: [{id, name}], filters: {team, onlyOpen, author, project}}`; row = `{id, name,
project: {id, name, slug}, projectArchived, change, changePath, teams: [{id, name}], author:
{id, name, email, noAccess} | null, status, open, closeReason, createdAt, expiresAt, closedAt,
questions, sent, url}`, newest first. `422 invalid` for an unknown team, author or project.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock, links_lifetime
from hub.audit import events as audit
from hub.auth.errors import WebError
from hub.auth.sessions import CurrentUser
from hub.changes.read_models import _links as change_page_links
from hub.db import get_session
from hub.links import read_models
from hub.links.schemas import ConfirmRequest, CreateLinkRequest
from hub.models import Change, Link, LinkFile, Project, ProjectTeam, Team, User
from hub.permissions import AdminUser, not_found, project_by_slug_or_404, project_or_404
from hub.tokens import new_link_token

DbSession = Annotated[AsyncSession, Depends(get_session)]
MANUAL = "manual"

router = APIRouter(prefix="/api/web")


def _conflict(code: str, message: str) -> WebError:
    return WebError(409, code, message)


def _invalid(message: str, field: str) -> WebError:
    return WebError(422, "invalid", message, field)


async def _change_or_404(session: AsyncSession, project: Project, name: str) -> Change:
    change = await session.scalar(
        select(Change).where(Change.project_id == project.id, Change.name == name)
    )
    if change is None:
        raise not_found()
    return change


async def _link_body(session: AsyncSession, change: Change, link_id: int) -> dict:
    """The link as the change page lists it."""
    rows = await change_page_links(session, change)
    return next(row for row in rows if row["id"] == str(link_id))


@router.get("/projects/{slug}/changes/{change}/links/new")
async def new_link_form(slug: str, change: str, user: CurrentUser, session: DbSession) -> dict:
    project = await project_by_slug_or_404(session, user, slug)
    row = await _change_or_404(session, project, change)
    await links_lifetime.expire_links(session, change_id=row.id)
    await session.commit()
    return await read_models.new_link_form(session, user, project, row)


async def _check_request(
    session: AsyncSession, project: Project, change: Change, body: CreateLinkRequest
) -> None:
    if project.archived_at is not None:
        raise _conflict("project_archived", "The project is archived")
    if change.archived_at is not None:
        raise _conflict("change_archived", "The change is archived")

    present = {q.number for q in await read_models.present_questions(session, change)}
    unknown = [n for n in body.questions if n not in present]
    if unknown:
        raise _invalid(f"Question {unknown[0]} is not in the change", "questions")
    offered = {f.path for f in await read_models.source_files(session, change)}
    refused = [p for p in body.files if p not in offered]
    if refused:
        raise _invalid(f"A link can show only files of sources/: {refused[0]}", "files")

    locked = await read_models.locks(session, change)
    for number in body.questions:
        lock = locked.get(number)
        if lock is not None:
            code = "question_locked" if lock.reason == "open_link" else lock.reason
            raise _conflict(code, f"Question {number}: {lock.message}")


@router.post("/projects/{slug}/changes/{change}/links", status_code=201)
async def create_link(
    slug: str, change: str, body: CreateLinkRequest, user: CurrentUser, session: DbSession
) -> dict:
    project = await project_by_slug_or_404(session, user, slug)
    row = await _change_or_404(session, project, change)
    await links_lifetime.expire_links(session, change_id=row.id)
    await session.commit()
    await _check_request(session, project, row, body)

    now = clock.now()
    link = Link(
        change_id=row.id,
        author_id=user.id,
        name=body.name,
        token=new_link_token(),
        created_at=now,
        expires_at=now + read_models.LINK_LIFETIME,
    )
    session.add(link)
    try:
        await session.flush()
        await links_lifetime.put_questions_on_link(session, link, body.questions)
        session.add_all(LinkFile(link_id=link.id, path=p) for p in body.files)
        await audit.record(
            session,
            audit.LINK_CREATED,
            user,
            {
                "linkId": link.id,
                "link": link.name,
                "projectId": project.id,
                "project": project.name,
            },
            project,
        )
        await session.commit()
    except IntegrityError:  # another request put a question on an open link meanwhile
        await session.rollback()
        raise _conflict(
            "question_locked", "A chosen question is already on another open link"
        ) from None
    return {"link": await _link_body(session, row, link.id)}


@router.post("/links/{link_id}/close")
async def close_link(
    link_id: int, body: ConfirmRequest, user: CurrentUser, session: DbSession
) -> dict:
    """Any developer who sees the project, and every administrator, closes an open link."""
    link = await session.get(Link, link_id)
    if link is None:
        raise not_found()
    change = await session.get(Change, link.change_id)
    assert change is not None
    await project_or_404(session, user, change.project_id)
    if not body.confirm:
        raise WebError(422, "confirmation_required", "Confirm closing the link", "confirm")
    closed = await links_lifetime.close_link(session, link, MANUAL, closed_by_id=user.id)
    await session.commit()
    await session.refresh(link)  # the close was a bulk update: read the row again
    if not closed:
        raise _conflict("link_closed", "The link is already closed")
    return {"link": await _link_body(session, change, link.id)}


# --- administrators ----------------------------------------------------------------------


def _id_or_invalid(value: str, field: str) -> int:
    try:
        return int(value)
    except ValueError:
        raise _invalid(f"Unknown {field}", field) from None


@router.get("/admin/links")
async def admin_links(
    admin: AdminUser,
    session: DbSession,
    team_id: Annotated[str | None, Query(alias="teamId")] = None,
    open: Annotated[bool, Query()] = False,
    author_id: Annotated[str | None, Query(alias="authorId")] = None,
    project: Annotated[str | None, Query()] = None,
) -> dict:
    await links_lifetime.expire_links(session)
    await session.commit()

    where = []
    filters: dict = {"team": None, "onlyOpen": open, "author": None, "project": None}
    if team_id:
        team = await session.get(Team, _id_or_invalid(team_id, "teamId"))
        if team is None:
            raise _invalid("Unknown teamId", "teamId")
        filters["team"] = {"id": str(team.id), "name": team.name}
        where.append(
            Change.project_id.in_(
                select(ProjectTeam.project_id).where(ProjectTeam.team_id == team.id)
            )
        )
    if open:
        where += [Link.closed_at.is_(None), Link.expires_at > clock.now()]
    if author_id:
        author = await session.get(User, _id_or_invalid(author_id, "authorId"))
        if author is None:
            raise _invalid("Unknown authorId", "authorId")
        filters["author"] = {"id": str(author.id), "name": author.name, "email": author.email}
        where.append(Link.author_id == author.id)
    if project:
        found = await session.scalar(select(Project).where(Project.slug == project))
        if found is None:
            raise _invalid("Unknown project", "project")
        filters["project"] = {"id": str(found.id), "name": found.name, "slug": found.slug}
        where.append(Change.project_id == found.id)

    return {
        "links": await read_models.admin_links(session, *where),
        "teams": await read_models.all_teams(session),
        "filters": filters,
    }
