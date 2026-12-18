"""What the admin Projects page and a project's admin page show: every project with its
teams, and who sees a project with the reason."""

from collections import defaultdict
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.models import Change, Link, Project, ProjectMember, ProjectTeam, Team, TeamMember, User
from hub.permissions import is_admin
from hub.projects.read_models import _counts, iso, masked_token, members_of, person
from hub.users.read_models import link_rows


def _sort_key(name: str) -> tuple[str, str]:
    return (name.casefold(), name)


async def _teams_of_projects(session: AsyncSession, ids: list[int]) -> dict[int, list[Team]]:
    result: dict[int, list[Team]] = defaultdict(list)
    if not ids:
        return result
    rows = await session.execute(
        select(ProjectTeam.project_id, Team)
        .join(Team, Team.id == ProjectTeam.team_id)
        .where(ProjectTeam.project_id.in_(ids))
    )
    for project_id, team in rows:
        result[project_id].append(team)
    for teams in result.values():
        teams.sort(key=lambda t: (*_sort_key(t.name), t.id))
    return result


async def _open_links(session: AsyncSession, ids: list[int]) -> dict[int, int]:
    """Per project: links not closed and not past their end (lazy expiry, read-only)."""
    if not ids:
        return {}
    rows = await session.execute(
        select(Change.project_id, func.count(Link.id))
        .join(Link, Link.change_id == Change.id)
        .where(
            Change.project_id.in_(ids),
            Link.closed_at.is_(None),
            Link.expires_at > clock.now(),
        )
        .group_by(Change.project_id)
    )
    return {project_id: count for project_id, count in rows}


async def _rows(session: AsyncSession, projects: list[Project]) -> list[dict[str, Any]]:
    ids = [p.id for p in projects]
    counts = await _counts(session, ids)
    teams = await _teams_of_projects(session, ids)
    links = await _open_links(session, ids)
    owner_ids = {p.owner_id for p in projects}
    owners = (
        {u.id: u for u in await session.scalars(select(User).where(User.id.in_(owner_ids)))}
        if owner_ids
        else {}
    )
    result = []
    for p in projects:
        owner = owners.get(p.owner_id)
        result.append(
            {
                "id": str(p.id),
                "name": p.name,
                "slug": p.slug,
                "archived": p.archived_at is not None,
                "archivedAt": iso(p.archived_at),
                "createdAt": iso(p.created_at),
                "owner": person(owner) if owner else None,
                "teams": [{"id": str(t.id), "name": t.name} for t in teams.get(p.id, [])],
                "activeChanges": counts[p.id]["activeChanges"],
                "openLinks": links.get(p.id, 0),
                "lastUploadAt": counts[p.id]["lastUploadAt"],
            }
        )
    return result


async def projects_page(session: AsyncSession) -> list[dict[str, Any]]:
    """Every project of the Hub, by name."""
    projects = sorted(
        await session.scalars(select(Project)), key=lambda p: (*_sort_key(p.name), p.id)
    )
    return await _rows(session, projects)


@dataclass
class _Reasons:
    owner: bool = False
    member: bool = False
    administrator: bool = False
    teams: list[str] = field(default_factory=list)

    def body(self) -> dict[str, Any]:
        return {
            "owner": self.owner,
            "member": self.member,
            "administrator": self.administrator,
            "teams": sorted(self.teams, key=_sort_key),
        }


async def who_sees(session: AsyncSession, project: Project) -> list[dict[str, Any]]:
    """Everyone with open access who sees the project, by name, each with every reason:
    owner, member, administrator and the teams that give access."""
    reasons: dict[int, _Reasons] = defaultdict(_Reasons)
    reasons[project.owner_id].owner = True
    for user_id in await session.scalars(
        select(ProjectMember.user_id).where(ProjectMember.project_id == project.id)
    ):
        reasons[user_id].member = True
    for user_id, team_name in await session.execute(
        select(TeamMember.user_id, Team.name)
        .join(Team, Team.id == TeamMember.team_id)
        .join(ProjectTeam, ProjectTeam.team_id == Team.id)
        .where(ProjectTeam.project_id == project.id)
    ):
        reasons[user_id].teams.append(team_name)

    users = list(
        await session.scalars(
            select(User).where(
                User.access == "open",
                User.id.in_(list(reasons)) | (User.role == "admin"),
            )
        )
    )
    # the configured administrator may be stored with the developer role
    users += [
        u
        for u in await session.scalars(
            select(User).where(User.access == "open", User.id.not_in([u.id for u in users]))
        )
        if is_admin(u)
    ]
    result = []
    for user in sorted(users, key=lambda u: ((u.name or u.email).casefold(), u.id)):
        why = reasons.get(user.id, _Reasons())
        admin = is_admin(user)
        why.administrator = admin
        result.append(
            {
                "id": str(user.id),
                "name": user.name,
                "email": user.email,
                "role": "admin" if admin else "developer",
                "reasons": why.body(),
            }
        )
    return result


async def project_page(session: AsyncSession, project: Project) -> dict[str, Any]:
    (row,) = await _rows(session, [project])
    return {
        **row,
        "members": [person(u) for u in await members_of(session, project)],
        "token": masked_token(project),
        "whoSees": await who_sees(session, project),
        "links": await link_rows(session, Change.project_id == project.id, author=True),
    }
