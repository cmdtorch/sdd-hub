"""What the new link form and the administrators' Links page show (specs/client-links).

Callers apply lazy expiry (`links_lifetime.expire_links`) first, so `link_questions.open`
tells which questions are on an open link.
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.changes import statuses
from hub.changes.read_models import SOURCES, change_path, file_kind, file_type, link_url
from hub.links_lifetime import is_open
from hub.models import (
    Change,
    ChangeFile,
    ClientAnswer,
    Link,
    LinkQuestion,
    Project,
    ProjectTeam,
    Question,
    Team,
    User,
)
from hub.permissions import is_admin, visible_project_ids
from hub.projects.read_models import iso, person

LINK_LIFETIME = timedelta(days=7)
ON_OPEN_LINK = "Unavailable: already in open link «{name}»"
ANSWERED_BEFORE_CODING = "Unavailable: answered before coding started"


@dataclass
class Lock:
    """Why a question cannot be put on a new link."""

    reason: str  # `open_link` | `answered_before_coding`
    message: str
    link: Link | None = None

    def body(self) -> dict[str, Any]:
        return {
            "reason": self.reason,
            "link": {"id": str(self.link.id), "name": self.link.name} if self.link else None,
            "message": self.message,
        }


def can_create_links(project: Project, change: Change) -> bool:
    return change.archived_at is None and project.archived_at is None


async def locks(session: AsyncSession, change: Change) -> dict[int, Lock]:
    """`{question number: Lock}` for the questions of `change` a new link may not hold: on
    another open link, or answered by the client before the change moved on to writing code."""
    result: dict[int, Lock] = {}
    if change.coding_started_at is not None:
        answered = await session.scalars(
            select(ClientAnswer.question_number)
            .join(Link, Link.id == ClientAnswer.link_id)
            .where(
                Link.change_id == change.id,
                ClientAnswer.sent_at <= change.coding_started_at,
            )
        )
        for number in answered:
            result[number] = Lock("answered_before_coding", ANSWERED_BEFORE_CODING)
    on_open = await session.execute(
        select(LinkQuestion.question_number, Link)
        .join(Link, Link.id == LinkQuestion.link_id)
        .where(
            LinkQuestion.change_id == change.id,
            LinkQuestion.open.is_(True),
            Link.closed_at.is_(None),
            Link.expires_at > clock.now(),
        )
    )
    for number, link in on_open:
        result[number] = Lock("open_link", ON_OPEN_LINK.format(name=link.name), link)
    return result


async def present_questions(session: AsyncSession, change: Change) -> list[Question]:
    return list(
        await session.scalars(
            select(Question)
            .where(Question.change_id == change.id, Question.present.is_(True))
            .order_by(Question.number)
        )
    )


async def source_files(session: AsyncSession, change: Change) -> list[ChangeFile]:
    """The files of the latest upload a link may show the client: those under `sources/`."""
    return list(
        await session.scalars(
            select(ChangeFile)
            .where(ChangeFile.change_id == change.id, ChangeFile.path.startswith(SOURCES))
            .order_by(ChangeFile.path)
        )
    )


async def new_link_form(
    session: AsyncSession, user: User, project: Project, change: Change
) -> dict[str, Any]:
    locked = await locks(session, change)
    answered = set(
        await session.scalars(
            select(ClientAnswer.question_number)
            .join(Link, Link.id == ClientAnswer.link_id)
            .where(Link.change_id == change.id)
        )
    )
    questions = [
        {
            "number": q.number,
            "round": q.round,
            "followUpOf": list(q.follow_up_of or []),
            "text": q.text,
            "multiple": q.multiple,
            "teamAnswer": q.answer if statuses.has_text(q.answer) else None,
            "clientAnswered": q.number in answered,
            "locked": locked[q.number].body() if q.number in locked else None,
        }
        for q in await present_questions(session, change)
    ]
    return {
        "change": {
            "id": str(change.id),
            "name": change.name,
            "path": change_path(project, change.name),
            "archived": change.archived_at is not None,
            "codingStarted": change.coding_started_at is not None,
            "canCreateLinks": can_create_links(project, change),
        },
        "project": {"id": str(project.id), "name": project.name, "slug": project.slug},
        "author": person(user),
        "lifetimeDays": LINK_LIFETIME.days,
        "expiresAt": iso(clock.now() + LINK_LIFETIME),
        "questions": questions,
        "files": [
            {"path": f.path, "size": f.size, "type": file_type(f.path), "kind": file_kind(f.path)}
            for f in await source_files(session, change)
        ],
    }


# --- the administrators' Links page ------------------------------------------------------


def _sort_key(name: str) -> tuple[str, str]:
    return (name.casefold(), name)


async def _teams_of_projects(session: AsyncSession, ids: list[int]) -> dict[int, list[Team]]:
    result: dict[int, list[Team]] = defaultdict(list)
    if ids:
        for project_id, team in await session.execute(
            select(ProjectTeam.project_id, Team)
            .join(Team, Team.id == ProjectTeam.team_id)
            .where(ProjectTeam.project_id.in_(ids))
        ):
            result[project_id].append(team)
    for teams in result.values():
        teams.sort(key=lambda t: _sort_key(t.name))
    return result


async def _seen_by(session: AsyncSession, authors: list[User]) -> dict[int, set[int] | None]:
    """`{author id: ids of the projects the author sees}`; None for an administrator (all)."""
    result: dict[int, set[int] | None] = {}
    for author in authors:
        result[author.id] = (
            None if is_admin(author) else set(await session.scalars(visible_project_ids(author)))
        )
    return result


async def admin_links(session: AsyncSession, *where: ColumnElement[bool]) -> list[dict[str, Any]]:
    """Every link matching `where`, newest first, with its project's teams and its author
    (marked `noAccess` when the author no longer sees the project or lost access to the Hub)."""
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
    rows = list(
        await session.execute(
            select(Link, Change, Project, questions.c.n, sent.c.n)
            .join(Change, Change.id == Link.change_id)
            .join(Project, Project.id == Change.project_id)
            .outerjoin(questions, questions.c.link_id == Link.id)
            .outerjoin(sent, sent.c.link_id == Link.id)
            .where(*where)
            .order_by(Link.created_at.desc(), Link.id.desc())
        )
    )
    teams = await _teams_of_projects(session, list({project.id for _, _, project, *_ in rows}))
    author_ids = {link.author_id for link, *_ in rows if link.author_id is not None}
    authors: dict[int, User] = {}
    if author_ids:
        authors = {
            u.id: u for u in await session.scalars(select(User).where(User.id.in_(author_ids)))
        }
    seen = await _seen_by(session, list(authors.values()))

    now = clock.now()
    result = []
    for link, change, project, n_questions, n_sent in rows:
        open_ = is_open(link, now)
        who = authors.get(link.author_id) if link.author_id is not None else None
        author = None
        if who is not None:
            visible = seen[who.id]
            no_access = who.access != "open" or (visible is not None and project.id not in visible)
            author = {**person(who), "noAccess": no_access}
        result.append(
            {
                "id": str(link.id),
                "name": link.name,
                "project": {"id": str(project.id), "name": project.name, "slug": project.slug},
                "projectArchived": project.archived_at is not None,
                "change": change.name,
                "changePath": change_path(project, change.name),
                "teams": [{"id": str(t.id), "name": t.name} for t in teams.get(project.id, [])],
                "author": author,
                "status": "open" if open_ else "closed",
                "open": open_,
                "closeReason": None if open_ else (link.close_reason or "expired"),
                "createdAt": iso(link.created_at),
                "expiresAt": iso(link.expires_at),
                "closedAt": iso(link.closed_at),
                "questions": n_questions or 0,
                "sent": n_sent or 0,
                "url": link_url(link),
            }
        )
    return result


async def all_teams(session: AsyncSession) -> list[dict[str, str]]:
    teams = sorted(await session.scalars(select(Team)), key=lambda t: _sort_key(t.name))
    return [{"id": str(t.id), "name": t.name} for t in teams]
