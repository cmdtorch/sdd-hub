"""What the Users page and a user's page show: teams, the projects a user sees and why,
and the user's client links. Built from the tables of users, teams and projects."""

from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.auth.admin import is_configured_admin
from hub.links_lifetime import is_open
from hub.models import (
    Change,
    ClientAnswer,
    Link,
    LinkQuestion,
    Project,
    ProjectMember,
    ProjectTeam,
    Team,
    TeamMember,
    User,
)
from hub.permissions import is_admin, may_close_access, may_set_role


def _iso(value: datetime | None) -> str | None:
    """ISO 8601 in UTC."""
    return value.astimezone(UTC).isoformat() if value is not None else None


def _team(team: Team) -> dict[str, str]:
    return {"id": str(team.id), "name": team.name}


def _sort_key(name: str) -> tuple[str, str]:
    return (name.casefold(), name)


async def teams_of(session: AsyncSession, user_ids: Iterable[int] | None = None) -> dict:
    """`{user_id: [Team, ...]}` sorted by team name."""
    query = select(TeamMember.user_id, Team).join(Team, Team.id == TeamMember.team_id)
    if user_ids is not None:
        query = query.where(TeamMember.user_id.in_(list(user_ids)))
    result: dict[int, list[Team]] = defaultdict(list)
    for user_id, team in await session.execute(query):
        result[user_id].append(team)
    for teams in result.values():
        teams.sort(key=lambda t: _sort_key(t.name))
    return result


@dataclass
class _Reason:
    teams: list[str] = field(default_factory=list)
    owner: bool = False
    member: bool = False

    def body(self) -> dict[str, Any]:
        return {
            "teams": sorted(self.teams, key=_sort_key),
            "owner": self.owner,
            "member": self.member,
        }


async def projects_with_reasons(session: AsyncSession, user: User) -> list[dict[str, Any]]:
    """The projects `user` sees, by name, each with the teams that give it and whether the
    user owns it or is its member. An administrator sees every project."""
    reasons: dict[int, _Reason] = defaultdict(_Reason)
    team_rows = await session.execute(
        select(ProjectTeam.project_id, Team.name)
        .join(Team, Team.id == ProjectTeam.team_id)
        .join(TeamMember, TeamMember.team_id == ProjectTeam.team_id)
        .where(TeamMember.user_id == user.id)
    )
    for project_id, team_name in team_rows:
        reasons[project_id].teams.append(team_name)
    for project_id in await session.scalars(select(Project.id).where(Project.owner_id == user.id)):
        reasons[project_id].owner = True
    for project_id in await session.scalars(
        select(ProjectMember.project_id).where(ProjectMember.user_id == user.id)
    ):
        reasons[project_id].member = True

    query = select(Project)
    if not is_admin(user):
        query = query.where(Project.id.in_(list(reasons)))
    projects = sorted(await session.scalars(query), key=lambda p: _sort_key(p.name))
    return [
        {
            "id": str(p.id),
            "name": p.name,
            "slug": p.slug,
            "archived": p.archived_at is not None,
            "via": reasons[p.id].body() if p.id in reasons else _Reason().body(),
        }
        for p in projects
    ]


async def projects_of_teams(session: AsyncSession, team_ids: list[int]) -> list[dict]:
    """The projects open to any of the teams (the "Will see projects" preview)."""
    if not team_ids:
        return []
    projects = await session.scalars(
        select(Project).where(
            Project.id.in_(select(ProjectTeam.project_id).where(ProjectTeam.team_id.in_(team_ids)))
        )
    )
    return [
        {"id": str(p.id), "name": p.name, "slug": p.slug, "archived": p.archived_at is not None}
        for p in sorted(projects, key=lambda p: _sort_key(p.name))
    ]


async def _visible_counts(session: AsyncSession) -> dict[int, int]:
    """`{user_id: number of projects seen}` for developers (owner, member, teams)."""
    seen: dict[int, set[int]] = defaultdict(set)
    for project_id, owner_id in await session.execute(select(Project.id, Project.owner_id)):
        seen[owner_id].add(project_id)
    for project_id, user_id in await session.execute(
        select(ProjectMember.project_id, ProjectMember.user_id)
    ):
        seen[user_id].add(project_id)
    for project_id, user_id in await session.execute(
        select(ProjectTeam.project_id, TeamMember.user_id).join(
            TeamMember, TeamMember.team_id == ProjectTeam.team_id
        )
    ):
        seen[user_id].add(project_id)
    return {user_id: len(ids) for user_id, ids in seen.items()}


async def users_page(session: AsyncSession, viewer: User) -> dict[str, Any]:
    users = list(await session.scalars(select(User).order_by(User.created_at, User.id)))
    teams = await teams_of(session)
    counts = await _visible_counts(session)
    every = await session.scalar(select(func.count()).select_from(Project)) or 0

    rows = []
    warnings = []
    for user in users:
        admin = is_admin(user)
        count = every if admin else counts.get(user.id, 0)
        rows.append(
            {
                "id": str(user.id),
                "name": user.name or None,
                "email": user.email,
                "role": "admin" if admin else "developer",
                "access": user.access,
                "configuredAdmin": is_configured_admin(user),
                "teams": [_team(t) for t in teams.get(user.id, [])],
                "projects": {"all": admin, "count": count},
                "createdAt": _iso(user.created_at),
                "lastSignInAt": _iso(user.last_sign_in_at),
            }
        )
        if not admin and user.access == "open" and count == 0:
            warnings.append({"id": str(user.id), "name": user.name or None, "email": user.email})
    return {
        "users": rows,
        "noProjectUsers": warnings,
        "canManageRoles": is_configured_admin(viewer),
    }


async def link_rows(
    session: AsyncSession, *where: Any, author: bool = False
) -> list[dict[str, Any]]:
    """Client links matching `where`, newest first, with "N of M" sent; with `author`, each
    row also names the link's author (or None)."""
    questions = (
        select(LinkQuestion.link_id, func.count().label("n"))
        .group_by(LinkQuestion.link_id)
        .subquery()
    )
    sent = (
        select(ClientAnswer.link_id, func.count().label("n"))
        .group_by(ClientAnswer.link_id)
        .subquery()
    )
    rows = await session.execute(
        select(Link, Change.name, Project, questions.c.n, sent.c.n)
        .join(Change, Change.id == Link.change_id)
        .join(Project, Project.id == Change.project_id)
        .outerjoin(questions, questions.c.link_id == Link.id)
        .outerjoin(sent, sent.c.link_id == Link.id)
        .where(*where)
        .order_by(Link.created_at.desc(), Link.id.desc())
    )
    rows = list(rows)
    authors: dict[int, User] = {}
    if author:
        ids = {link.author_id for link, *_ in rows if link.author_id is not None}
        if ids:
            authors = {u.id: u for u in await session.scalars(select(User).where(User.id.in_(ids)))}
    result = []
    for link, change_name, project, n_questions, n_sent in rows:
        open_ = is_open(link)
        row: dict[str, Any] = {
            "id": str(link.id),
            "name": link.name,
            "project": {"id": str(project.id), "name": project.name, "slug": project.slug},
            "change": change_name,
        }
        if author:
            who = authors.get(link.author_id) if link.author_id is not None else None
            row["author"] = (
                {"id": str(who.id), "name": who.name, "email": who.email} if who else None
            )
        row.update(
            {
                "open": open_,
                "closeReason": None if open_ else (link.close_reason or "expired"),
                "questions": n_questions or 0,
                "sent": n_sent or 0,
            }
        )
        result.append(row)
    return result


async def links_of(session: AsyncSession, user: User) -> list[dict[str, Any]]:
    """The client links `user` created, newest first, with "N of M" sent."""
    return await link_rows(session, Link.author_id == user.id)


async def user_page(session: AsyncSession, viewer: User, user: User) -> dict[str, Any]:
    teams = (await teams_of(session, [user.id])).get(user.id, [])
    admin = is_admin(user)
    return {
        "id": str(user.id),
        "name": user.name or None,
        "email": user.email,
        "role": "admin" if admin else "developer",
        "access": user.access,
        "configuredAdmin": is_configured_admin(user),
        "createdAt": _iso(user.created_at),
        "lastSignInAt": _iso(user.last_sign_in_at),
        "teams": [_team(t) for t in teams],
        "projects": {"all": admin, "items": await projects_with_reasons(session, user)},
        "links": await links_of(session, user),
        "can": {
            "changeRole": may_set_role(viewer, user, "developer"),
            "editTeams": True,
            "closeAccess": may_close_access(viewer, user),
        },
    }
