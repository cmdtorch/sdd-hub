"""What the project list and a project's page show."""

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import and_, exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.models import Change, ClientAnswer, Link, Project, ProjectMember, Question, User
from hub.permissions import manages_members, visible_project_ids


def iso(value: datetime | None) -> str | None:
    return value.astimezone(UTC).isoformat() if value is not None else None


def person(user: User) -> dict[str, str]:
    return {"id": str(user.id), "name": user.name, "email": user.email}


def masked_token(project: Project) -> dict[str, str]:
    return {"masked": "…" + project.token_last4, "last4": project.token_last4}


async def _counts(session: AsyncSession, ids: list[int]) -> dict[int, dict[str, Any]]:
    """Per project: active (not archived) changes, their unanswered questions (no answer in
    the repository and none from a client) and the latest upload."""
    counts: dict[int, dict[str, Any]] = {
        i: {"activeChanges": 0, "unanswered": 0, "lastUploadAt": None} for i in ids
    }
    if not ids:
        return counts
    rows = await session.execute(
        select(
            Change.project_id,
            func.count().filter(Change.archived_at.is_(None)),
            func.max(Change.last_upload_at),
        )
        .where(Change.project_id.in_(ids))
        .group_by(Change.project_id)
    )
    for project_id, active, last_upload in rows:
        counts[project_id]["activeChanges"] = active
        counts[project_id]["lastUploadAt"] = iso(last_upload)

    client_answered = exists().where(
        ClientAnswer.question_number == Question.number,
        ClientAnswer.link_id == Link.id,
        Link.change_id == Question.change_id,
    )
    rows = await session.execute(
        select(Change.project_id, func.count())
        .join(Question, Question.change_id == Change.id)
        .where(
            Change.project_id.in_(ids),
            Change.archived_at.is_(None),
            Question.present.is_(True),
            func.btrim(func.coalesce(Question.answer, "")) == "",
            ~client_answered,
        )
        .group_by(Change.project_id)
    )
    for project_id, unanswered in rows:
        counts[project_id]["unanswered"] = unanswered
    return counts


def _row(project: Project, counts: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(project.id),
        "name": project.name,
        "slug": project.slug,
        "archived": project.archived_at is not None,
        "archivedAt": iso(project.archived_at),
        "createdAt": iso(project.created_at),
        **counts,
    }


async def project_list(session: AsyncSession, user: User, q: str | None) -> list[dict[str, Any]]:
    """The projects `user` sees whose name contains `q`, ignoring case, by name."""
    query = select(Project).where(Project.id.in_(visible_project_ids(user)))
    q = (q or "").strip()
    if q:
        query = query.where(func.strpos(func.lower(Project.name), func.lower(q)) > 0)
    projects = sorted(await session.scalars(query), key=lambda p: (p.name.casefold(), p.id))
    counts = await _counts(session, [p.id for p in projects])
    return [_row(p, counts[p.id]) for p in projects]


async def members_of(session: AsyncSession, project: Project) -> list[User]:
    users = await session.scalars(
        select(User)
        .join(ProjectMember, ProjectMember.user_id == User.id)
        .where(ProjectMember.project_id == project.id)
    )
    return sorted(users, key=lambda u: ((u.name or u.email).casefold(), u.id))


async def project_page(session: AsyncSession, user: User, project: Project) -> dict[str, Any]:
    """A project's page and settings: never the full token."""
    counts = await _counts(session, [project.id])
    owner = await session.get(User, project.owner_id)
    return {
        **_row(project, counts[project.id]),
        "owner": person(owner) if owner else None,
        "members": [person(u) for u in await members_of(session, project)],
        "token": masked_token(project),
        "canManageMembers": manages_members(user, project),
        "canCreateLinks": project.archived_at is None,
    }


async def member_candidates(
    session: AsyncSession, project: Project, q: str, limit: int = 10
) -> list[dict[str, str]]:
    """Hub users with open access whose name or email contains `q`, ignoring case, who are
    neither the owner nor members yet."""
    q = q.strip().lower()
    if not q:
        return []
    is_member = exists().where(
        and_(ProjectMember.project_id == project.id, ProjectMember.user_id == User.id)
    )
    users = await session.scalars(
        select(User)
        .where(
            User.access == "open",
            User.id != project.owner_id,
            ~is_member,
            (func.strpos(func.lower(User.name), q) > 0)
            | (func.strpos(func.lower(User.email), q) > 0),
        )
        .order_by(func.lower(User.name), User.id)
        .limit(limit)
    )
    return [person(u) for u in users]
