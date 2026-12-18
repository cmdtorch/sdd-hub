"""Permission checks of the website API, in one place (design.md, Website API and pages).

- Who sees a project: its owner, its members, the members of its teams, every administrator
  (`visible_project_ids`, `sees_project`, `project_or_404`). A project the user does not see
  answers `404`, like one that does not exist.
- Who manages a project's members: its owner and the administrators (`manages_members`).
- Who gives or takes away the administrator role, and closes an administrator's access: only
  the configured administrator (`manages_roles`, `may_close_access`); the configured
  administrator itself never loses the role or its access.
- Administration pages: `AdminUser` (a signed-in administrator; `404` to developers).

Every check reads the current rows, so team changes take effect on the next request.
"""

from typing import Annotated

from fastapi import Depends
from sqlalchemy import Select, exists, literal, select, union
from sqlalchemy.ext.asyncio import AsyncSession

from hub.auth.admin import is_configured_admin
from hub.auth.errors import WebError
from hub.auth.sessions import CurrentUser
from hub.models import Project, ProjectMember, ProjectTeam, TeamMember, User

NOT_FOUND_MESSAGE = "Page not found"


def not_found() -> WebError:
    return WebError(404, "not_found", NOT_FOUND_MESSAGE)


def forbidden(message: str) -> WebError:
    return WebError(403, "forbidden", message)


def is_admin(user: User) -> bool:
    return user.role == "admin" or is_configured_admin(user)


# --- seeing projects ---------------------------------------------------------------------


def visible_project_ids(user: User) -> Select:
    """A query of the ids of the projects `user` sees (archived ones included).

    Use it as a subquery: `select(Project).where(Project.id.in_(visible_project_ids(user)))`,
    or run it: `set(await session.scalars(visible_project_ids(user)))`."""
    if is_admin(user):
        return select(Project.id)
    owned = select(Project.id).where(Project.owner_id == user.id)
    member = select(ProjectMember.project_id).where(ProjectMember.user_id == user.id)
    through_team = (
        select(ProjectTeam.project_id)
        .join(TeamMember, TeamMember.team_id == ProjectTeam.team_id)
        .where(TeamMember.user_id == user.id)
    )
    ids = union(owned, member, through_team).subquery()
    return select(ids.c[0])


async def sees_project(session: AsyncSession, user: User, project_id: int) -> bool:
    if is_admin(user):
        return bool(await session.scalar(select(exists().where(Project.id == project_id))))
    visible = visible_project_ids(user).subquery()
    query = select(literal(True)).where(visible.c[0] == project_id).limit(1)
    return bool(await session.scalar(query))


async def project_or_404(session: AsyncSession, user: User, project_id: int) -> Project:
    """The project, when `user` sees it; `404 not_found` otherwise (also for no project)."""
    project = await session.get(Project, project_id)
    if project is None or not await sees_project(session, user, project_id):
        raise not_found()
    return project


async def project_by_slug_or_404(session: AsyncSession, user: User, slug: str) -> Project:
    """Like `project_or_404`, by the project's address (`/p/{slug}`)."""
    project = await session.scalar(select(Project).where(Project.slug == slug))
    if project is None or not await sees_project(session, user, project.id):
        raise not_found()
    return project


# --- managing ----------------------------------------------------------------------------


def manages_members(user: User, project: Project) -> bool:
    """The owner and the administrators invite developers to a project and remove them."""
    return is_admin(user) or project.owner_id == user.id


def manages_roles(user: User) -> bool:
    """Only the configured administrator gives or takes away the administrator role."""
    return is_configured_admin(user)


def may_set_role(actor: User, target: User, role: str) -> bool:
    if not manages_roles(actor):
        return False
    return not (is_configured_admin(target) and role != "admin")


def may_close_access(actor: User, target: User) -> bool:
    """Administrators close the access of developers; only the configured administrator
    closes an administrator's; nobody closes the configured administrator's."""
    if not is_admin(actor) or is_configured_admin(target):
        return False
    if is_admin(target):
        return manages_roles(actor)
    return True


def may_invite_role(actor: User, role: str) -> bool:
    """Other administrators invite with the Developer role only."""
    return is_admin(actor) and (role == "developer" or manages_roles(actor))


# --- administration pages ----------------------------------------------------------------


async def admin_user(user: CurrentUser) -> User:
    """FastAPI dependency of administration routes: `401` without a session, `404` to a
    developer (the page does not exist for them)."""
    if not is_admin(user):
        raise not_found()
    return user


AdminUser = Annotated[User, Depends(admin_user)]
