"""What the Teams page and a team's page show."""

from collections import defaultdict
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.models import Project, ProjectTeam, Team, TeamMember, User
from hub.permissions import is_admin


def _iso(value: datetime | None) -> str | None:
    return value.astimezone(UTC).isoformat() if value is not None else None


def _sort_key(name: str) -> tuple[str, str]:
    return (name.casefold(), name)


def _person(user: User) -> dict[str, Any]:
    return {
        "id": str(user.id),
        "name": user.name,
        "email": user.email,
        "role": "admin" if is_admin(user) else "developer",
        "access": user.access,
    }


def _person_key(user: User) -> tuple[str, int]:
    return ((user.name or user.email).casefold(), user.id)


def project_ref(project: Project) -> dict[str, Any]:
    return {
        "id": str(project.id),
        "name": project.name,
        "slug": project.slug,
        "archived": project.archived_at is not None,
    }


async def _members(session: AsyncSession) -> dict[int, list[User]]:
    rows = await session.execute(
        select(TeamMember.team_id, User).join(User, User.id == TeamMember.user_id)
    )
    result: dict[int, list[User]] = defaultdict(list)
    for team_id, user in rows:
        result[team_id].append(user)
    for users in result.values():
        users.sort(key=_person_key)
    return result


async def _projects(session: AsyncSession) -> dict[int, list[Project]]:
    rows = await session.execute(
        select(ProjectTeam.team_id, Project).join(Project, Project.id == ProjectTeam.project_id)
    )
    result: dict[int, list[Project]] = defaultdict(list)
    for team_id, project in rows:
        result[team_id].append(project)
    for projects in result.values():
        projects.sort(key=lambda p: (*_sort_key(p.name), p.id))
    return result


def _team_body(team: Team, members: list[User], projects: list[Project]) -> dict[str, Any]:
    return {
        "id": str(team.id),
        "name": team.name,
        "createdAt": _iso(team.created_at),
        "memberCount": len(members),
        "projectCount": len(projects),
        "members": [_person(u) for u in members],
        "projects": [project_ref(p) for p in projects],
    }


async def all_teams(session: AsyncSession) -> list[Team]:
    return sorted(await session.scalars(select(Team)), key=lambda t: (*_sort_key(t.name), t.id))


async def teams_page(session: AsyncSession) -> dict[str, Any]:
    """Every team with its members and projects, and the projects open to no team."""
    members = await _members(session)
    projects = await _projects(session)
    shared = select(ProjectTeam.project_id)
    unshared = await session.scalars(select(Project).where(Project.id.not_in(shared)))
    return {
        "teams": [
            _team_body(t, members.get(t.id, []), projects.get(t.id, []))
            for t in await all_teams(session)
        ],
        "projectsWithoutTeams": [
            project_ref(p) for p in sorted(unshared, key=lambda p: (*_sort_key(p.name), p.id))
        ],
    }


async def team_page(session: AsyncSession, team: Team) -> dict[str, Any]:
    """A team: its members, each with the other teams they are in, and its projects."""
    members = (await _members(session)).get(team.id, [])
    projects = (await _projects(session)).get(team.id, [])
    other: dict[int, list[Team]] = defaultdict(list)
    if members:
        rows = await session.execute(
            select(TeamMember.user_id, Team)
            .join(Team, Team.id == TeamMember.team_id)
            .where(TeamMember.user_id.in_([u.id for u in members]), Team.id != team.id)
        )
        for user_id, other_team in rows:
            other[user_id].append(other_team)
    body = _team_body(team, members, projects)
    for row, user in zip(body["members"], members, strict=True):
        row["otherTeams"] = [
            {"id": str(t.id), "name": t.name}
            for t in sorted(other.get(user.id, []), key=lambda t: _sort_key(t.name))
        ]
    return {"team": body}


async def member_candidates(
    session: AsyncSession, team: Team, q: str, limit: int = 50
) -> list[dict[str, str]]:
    """Users with open access who are not in the team, whose name or email contains `q`
    (ignoring case; every such user when `q` is empty), by name."""
    in_team = select(TeamMember.user_id).where(TeamMember.team_id == team.id)
    query = select(User).where(User.access == "open", User.id.not_in(in_team))
    q = q.strip().lower()
    if q:
        query = query.where(
            (func.strpos(func.lower(User.name), q) > 0)
            | (func.strpos(func.lower(User.email), q) > 0)
        )
    users = sorted(await session.scalars(query), key=_person_key)[:limit]
    return [
        {
            "id": str(u.id),
            "name": u.name,
            "email": u.email,
            "role": "admin" if is_admin(u) else "developer",
        }
        for u in users
    ]
