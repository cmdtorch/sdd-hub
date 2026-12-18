"""Projects of the administration pages. Every route needs a signed-in administrator (`404
not_found` to developers, `401` without a session). Ids are strings, dates ISO 8601 UTC.

- `GET /api/web/admin/projects` → `{projects: [row]}`; row = `{id, name, slug, archived,
  archivedAt, createdAt, owner: {id, name, email} | null, teams: [{id, name}], activeChanges,
  openLinks, lastUploadAt}`
- `GET /api/web/admin/projects/{slug}` → `{project}`: the row plus `members: [person]`,
  `token: {masked, last4}`, `whoSees: [{id, name, email, role, reasons: {owner, member,
  administrator, teams: [name]}}]` and `links: [{id, name, project, change, author, open,
  closeReason, questions, sent}]` (newest first). `404 not_found`
- `PUT /api/web/admin/projects/{slug}/teams` `{teamIds}` → `{project}`; `422 invalid`
  (field `teamIds`)

New projects are created through `POST /api/web/projects`.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.admin import read_models
from hub.admin.schemas import ProjectTeamsRequest
from hub.audit import events as audit
from hub.auth.errors import WebError
from hub.db import get_session
from hub.models import Project, ProjectTeam, Team
from hub.permissions import AdminUser, not_found

DbSession = Annotated[AsyncSession, Depends(get_session)]

router = APIRouter(prefix="/api/web/admin/projects")


def _invalid_teams() -> WebError:
    return WebError(422, "invalid", "Unknown team", "teamIds")


async def _project_or_404(session: AsyncSession, slug: str) -> Project:
    project = await session.scalar(select(Project).where(Project.slug == slug))
    if project is None:
        raise not_found()
    return project


@router.get("")
async def list_projects(admin: AdminUser, session: DbSession) -> dict:
    return {"projects": await read_models.projects_page(session)}


@router.get("/{slug}")
async def get_project(slug: str, admin: AdminUser, session: DbSession) -> dict:
    project = await _project_or_404(session, slug)
    return {"project": await read_models.project_page(session, project)}


@router.put("/{slug}/teams")
async def set_teams(
    slug: str, body: ProjectTeamsRequest, admin: AdminUser, session: DbSession
) -> dict:
    """Replace the teams the project is open to."""
    project = await _project_or_404(session, slug)
    try:
        wanted = {int(i) for i in body.team_ids}
    except ValueError:
        raise _invalid_teams() from None
    if wanted:
        found = set(await session.scalars(select(Team.id).where(Team.id.in_(wanted))))
        if found != wanted:
            raise _invalid_teams()
    before = set(await audit.project_team_ids(session, project.id))
    await session.execute(delete(ProjectTeam).where(ProjectTeam.project_id == project.id))
    session.add_all(ProjectTeam(project_id=project.id, team_id=t) for t in wanted)
    if before != wanted:
        names = await audit.team_names(session, wanted)
        await audit.record(
            session,
            audit.PROJECT_TEAMS_CHANGED,
            admin,
            {
                "projectId": project.id,
                "project": project.name,
                "teams": sorted(names.values(), key=str.casefold),
            },
            team_ids=before | wanted,
        )
    await session.commit()
    return {"project": await read_models.project_page(session, project)}
