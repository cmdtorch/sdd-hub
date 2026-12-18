"""Recording audit events (design.md, `audit_events`; audit-log :: Recorded events).

`record` adds one event to the session; the caller commits it with the action, in the same
transaction, so a rolled-back action leaves no event. Entries are never edited or deleted.

An event keeps a snapshot taken at the time of the action: the names it shows (`params`) and
the ids of the teams it concerns (`team_ids`, with their names in `params["teamNames"]`, so
a deleted team still shows). The teams are those of the event's team, of its project
(`project=`), or the ones given (`team_ids=`).
"""

from collections.abc import Iterable
from typing import Any, Literal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.models import AuditEvent, Project, ProjectTeam, Team, TeamMember, User

Actor = User | int | Literal["client", "hub"]

# Kinds (one per event of the spec).
USER_INVITED = "user.invited"
USER_ROLE_CHANGED = "user.role_changed"
USER_TEAMS_CHANGED = "user.teams_changed"
USER_ACCESS_CLOSED = "user.access_closed"
TEAM_CREATED = "team.created"
TEAM_RENAMED = "team.renamed"
TEAM_DELETED = "team.deleted"
TEAM_MEMBER_ADDED = "team.member_added"
TEAM_MEMBER_REMOVED = "team.member_removed"
PROJECT_CREATED = "project.created"
PROJECT_TEAMS_CHANGED = "project.teams_changed"
PROJECT_MEMBER_ADDED = "project.member_added"
PROJECT_MEMBER_REMOVED = "project.member_removed"
PROJECT_TOKEN_REISSUED = "project.token_reissued"
PROJECT_ARCHIVED = "project.archived"
LINK_CREATED = "link.created"
LINK_CLOSED = "link.closed"
LINK_CLOSED_BY_HUB = "link.closed_by_hub"
LINK_ANSWERS_SENT = "link.answers_sent"


def person(user: User) -> str:
    """The name an event shows for a user."""
    return user.name or user.email


async def project_team_ids(session: AsyncSession, project_id: int) -> list[int]:
    rows = await session.scalars(
        select(ProjectTeam.team_id).where(ProjectTeam.project_id == project_id)
    )
    return sorted(set(rows))


async def user_team_ids(session: AsyncSession, user_id: int) -> list[int]:
    rows = await session.scalars(select(TeamMember.team_id).where(TeamMember.user_id == user_id))
    return sorted(set(rows))


async def team_names(session: AsyncSession, team_ids: Iterable[int]) -> dict[int, str]:
    ids = list(team_ids)
    if not ids:
        return {}
    return {t.id: t.name for t in await session.scalars(select(Team).where(Team.id.in_(ids)))}


async def record(
    session: AsyncSession,
    kind: str,
    actor: Actor,
    params: dict[str, Any],
    project: Project | int | None = None,
    team_ids: Iterable[int] | None = None,
) -> AuditEvent:
    """Add an audit event of `kind` by `actor` (a user, a user id, `"client"` or `"hub"`).
    The team snapshot is `team_ids` when given, else the teams of `project` now, else none.
    The caller commits."""
    if team_ids is None and project is not None:
        project_id = project if isinstance(project, int) else project.id
        team_ids = await project_team_ids(session, project_id)
    ids = sorted(set(team_ids or ()))
    names = await team_names(session, ids)
    if isinstance(actor, str):
        actor_kind, actor_user_id = actor, None
    else:
        actor_kind, actor_user_id = "user", actor if isinstance(actor, int) else actor.id
    event = AuditEvent(
        actor_kind=actor_kind,
        actor_user_id=actor_user_id,
        kind=kind,
        params={**params, "teamNames": {str(i): names.get(i, "") for i in ids}},
        team_ids=ids,
    )
    session.add(event)
    return event
