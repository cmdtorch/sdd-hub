"""What the changes list and a change page show (specs/change-tracking).

Callers apply lazy expiry (`links_lifetime.expire_links`) first, so `link_questions.open`
tells which questions are on an open link.
"""

import math
from collections import defaultdict
from datetime import timedelta
from pathlib import PurePosixPath
from typing import Any
from urllib.parse import quote

from sqlalchemy import exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.changes import statuses
from hub.models import (
    Blob,
    Change,
    ChangeFile,
    ClientAnswer,
    Link,
    LinkFile,
    LinkQuestion,
    Project,
    Question,
    User,
)
from hub.projects.read_models import iso, person
from hub.settings import get_settings

STALE_AFTER_DAYS = 3
SOURCES = "sources/"
IMAGE_TYPES = {"png", "jpg", "jpeg", "webp", "gif"}
MARKDOWN_TYPES = {"md", "markdown"}


def change_path(project: Project, name: str) -> str:
    """The change page on the website (`/p/{slug}/changes/{name}`)."""
    return f"/p/{quote(project.slug, safe='')}/changes/{quote(name, safe='')}"


def link_url(link: Link) -> str:
    return f"{get_settings().hub_base_url.rstrip('/')}/l/{link.token}"


def status_of_change(change: Change) -> str:
    return "archived" if change.archived_at is not None else "active"


def file_type(path: str) -> str:
    return PurePosixPath(path).suffix.lstrip(".").lower()


def file_kind(path: str) -> str:
    """How the viewer shows a file: `pdf`, `image`, `markdown` or `other` (download only)."""
    kind = file_type(path)
    if kind == "pdf":
        return "pdf"
    if kind in IMAGE_TYPES:
        return "image"
    if kind in MARKDOWN_TYPES:
        return "markdown"
    return "other"


# --- the list of changes -------------------------------------------------------------------


def _unanswered_count():
    """Per change: present questions with a blank repository answer and no client answer."""
    client_answered = exists().where(
        ClientAnswer.question_number == Question.number,
        ClientAnswer.link_id == Link.id,
        Link.change_id == Question.change_id,
    )
    return (
        select(func.count())
        .where(
            Question.change_id == Change.id,
            Question.present.is_(True),
            func.btrim(func.coalesce(Question.answer, "")) == "",
            ~client_answered,
        )
        .correlate(Change)
        .scalar_subquery()
    )


async def change_list(session: AsyncSession, project: Project, status: str) -> dict[str, Any]:
    """The changes of `project` in tab `status` (`active`, `archived`, `all`), newest upload
    first, with the count of each tab."""
    tabs = dict.fromkeys(("active", "archived", "all"), 0)
    rows = await session.execute(
        select(Change.archived_at.is_(None), func.count())
        .where(Change.project_id == project.id)
        .group_by(Change.archived_at.is_(None))
    )
    for active, count in rows:
        tabs["active" if active else "archived"] += count
        tabs["all"] += count

    query = select(Change, _unanswered_count()).where(Change.project_id == project.id)
    if status == "active":
        query = query.where(Change.archived_at.is_(None))
    elif status == "archived":
        query = query.where(Change.archived_at.is_not(None))
    query = query.order_by(
        Change.last_upload_at.desc().nulls_last(), Change.created_at.desc(), Change.name
    )
    found = (await session.execute(query)).all()

    links: dict[int, dict[str, int]] = defaultdict(lambda: {"open": 0, "closed": 0})
    ids = [change.id for change, _ in found]
    if ids:
        now = clock.now()
        is_open = (Link.closed_at.is_(None)) & (Link.expires_at > now)
        counted = await session.execute(
            select(Link.change_id, func.count().filter(is_open), func.count().filter(~is_open))
            .where(Link.change_id.in_(ids))
            .group_by(Link.change_id)
        )
        for change_id, open_count, closed_count in counted:
            links[change_id] = {"open": open_count, "closed": closed_count}

    changes = [
        {
            "id": str(change.id),
            "name": change.name,
            "branch": change.branch,
            "status": status_of_change(change),
            "archived": change.archived_at is not None,
            "unanswered": unanswered,
            "links": dict(links[change.id]),
            "lastUploadAt": iso(change.last_upload_at),
            "path": change_path(project, change.name),
        }
        for change, unanswered in found
    ]
    return {"status": status, "tabs": tabs, "changes": changes}


# --- a change page --------------------------------------------------------------------------


async def _links(session: AsyncSession, change: Change) -> list[dict[str, Any]]:
    links = list(await session.scalars(select(Link).where(Link.change_id == change.id)))
    if not links:
        return []
    ids = [link.id for link in links]
    numbers: dict[int, list[int]] = defaultdict(list)
    for link_id, number in await session.execute(
        select(LinkQuestion.link_id, LinkQuestion.question_number)
        .where(LinkQuestion.link_id.in_(ids))
        .order_by(LinkQuestion.question_number)
    ):
        numbers[link_id].append(number)
    sent: dict[int, tuple[int, Any]] = {}
    for link_id, count, last in await session.execute(
        select(ClientAnswer.link_id, func.count(), func.max(ClientAnswer.sent_at))
        .where(ClientAnswer.link_id.in_(ids))
        .group_by(ClientAnswer.link_id)
    ):
        sent[link_id] = (count, last)
    files = dict(
        (
            await session.execute(
                select(LinkFile.link_id, func.count())
                .where(LinkFile.link_id.in_(ids))
                .group_by(LinkFile.link_id)
            )
        ).all()
    )
    author_ids = {link.author_id for link in links if link.author_id is not None}
    authors = {}
    if author_ids:
        authors = {
            u.id: u for u in await session.scalars(select(User).where(User.id.in_(author_ids)))
        }

    now = clock.now()
    is_open = {link.id: link.closed_at is None and now < link.expires_at for link in links}
    # Open links first, then the newest.
    links.sort(key=lambda link: (not is_open[link.id], -link.created_at.timestamp(), -link.id))
    rows = []
    for link in links:
        open_ = is_open[link.id]
        count, last = sent.get(link.id, (0, None))
        author = authors.get(link.author_id) if link.author_id is not None else None
        rows.append(
            {
                "id": str(link.id),
                "name": link.name,
                "status": "open" if open_ else "closed",
                "closeReason": link.close_reason,
                "createdAt": iso(link.created_at),
                "expiresAt": iso(link.expires_at),
                "closedAt": iso(link.closed_at),
                "questions": numbers[link.id],
                "sent": count,
                "total": len(numbers[link.id]),
                "lastSentAt": iso(last),
                "attachments": files.get(link.id, 0),
                "url": link_url(link),
                "author": person(author) if author else None,
            }
        )
    return rows


async def _files(session: AsyncSession, project: Project, change: Change) -> list[dict[str, Any]]:
    held = exists().where(Blob.project_id == project.id, Blob.sha256 == ChangeFile.sha256)
    files = (
        await session.execute(
            select(ChangeFile, held)
            .where(ChangeFile.change_id == change.id)
            .order_by(ChangeFile.id)
        )
    ).all()
    shown: dict[str, list[dict[str, Any]]] = defaultdict(list)
    now = clock.now()
    for path, link in await session.execute(
        select(LinkFile.path, Link)
        .join(Link, Link.id == LinkFile.link_id)
        .where(Link.change_id == change.id)
        .order_by(Link.created_at, Link.id)
    ):
        open_ = link.closed_at is None and now < link.expires_at
        shown[path].append({"id": str(link.id), "name": link.name, "open": open_})
    return [
        {
            "path": f.path,
            "size": f.size,
            "sha256": f.sha256,
            "type": file_type(f.path),
            "kind": file_kind(f.path),
            "service": not f.path.startswith(SOURCES),
            "uploaded": bool(uploaded),
            "links": shown.get(f.path, []),
        }
        for f, uploaded in files
    ]


def _options(question: Question, client_letters: list[str]) -> list[dict[str, Any]]:
    options = list(question.options or [])
    letters = [o.get("letter") for o in options]
    recommended = set(statuses.letters_of(question.recommended, letters))
    repository = set(statuses.letters_of(question.answer, letters))
    client = set(client_letters)
    result = []
    for option in options:
        letter = option.get("letter")
        marks = [
            mark
            for mark, chosen in (
                ("recommended", recommended),
                ("repository", repository),
                ("client", client),
            )
            if letter in chosen
        ]
        result.append({"letter": letter, "text": option.get("text", ""), "marks": marks})
    return result


async def change_page(
    session: AsyncSession, project: Project, change: Change, filter: str
) -> dict[str, Any]:
    questions = list(
        await session.scalars(
            select(Question)
            .where(Question.change_id == change.id, Question.present.is_(True))
            .order_by(Question.number)
        )
    )
    # The latest sent client answer of each question, over every link of the change.
    latest: dict[int, tuple[ClientAnswer, Link]] = {}
    for answer, link in await session.execute(
        select(ClientAnswer, Link)
        .join(Link, Link.id == ClientAnswer.link_id)
        .where(Link.change_id == change.id)
        .order_by(ClientAnswer.sent_at, ClientAnswer.id)
    ):
        latest[answer.question_number] = (answer, link)
    on_open: dict[int, Link] = {}
    for number, link in await session.execute(
        select(LinkQuestion.question_number, Link)
        .join(Link, Link.id == LinkQuestion.link_id)
        .where(
            LinkQuestion.change_id == change.id,
            LinkQuestion.open.is_(True),
            Link.closed_at.is_(None),
            Link.expires_at > clock.now(),
        )
    ):
        on_open[number] = link

    cards = []
    for q in questions:
        sent = latest.get(q.number)
        open_link = on_open.get(q.number)
        client_answered = sent is not None
        repository = q.answer if statuses.has_text(q.answer) else None
        client = None
        if sent is not None:
            answer, link = sent
            client = {
                "letters": list(answer.letters or []),
                "other": answer.other,
                "note": answer.note,
                "sentAt": iso(answer.sent_at),
                "link": {"id": str(link.id), "name": link.name},
            }
        cards.append(
            {
                "number": q.number,
                "round": q.round,
                "followUpOf": list(q.follow_up_of or []),
                "text": q.text,
                "why": q.why,
                "multiple": q.multiple,
                "recommended": q.recommended,
                "options": _options(q, client["letters"] if client else []),
                "repositoryAnswer": repository,
                "clientAnswer": client,
                "status": statuses.status_of(client_answered, q.answer, open_link is not None),
                "answered": statuses.is_answered(client_answered, q.answer),
                "openLink": (
                    {"id": str(open_link.id), "name": open_link.name} if open_link else None
                ),
            }
        )

    total = len(cards)
    answered = sum(1 for c in cards if c["answered"])
    awaiting = sum(1 for c in cards if c["status"] in statuses.AWAITING)
    links = await _links(session, change)
    has_open_link = any(link["status"] == "open" for link in links)

    stale_days = None
    if change.last_upload_at is not None:
        age = clock.now() - change.last_upload_at
        if age >= timedelta(days=STALE_AFTER_DAYS):
            stale_days = math.floor(age / timedelta(days=1))

    shown = cards
    if filter == "answered":
        shown = [c for c in cards if c["answered"]]
    elif filter == "unanswered":
        shown = [c for c in cards if not c["answered"]]

    return {
        "change": {
            "id": str(change.id),
            "name": change.name,
            "branch": change.branch,
            "status": status_of_change(change),
            "archived": change.archived_at is not None,
            "archivedAt": iso(change.archived_at),
            "schema": change.schema,
            "kitVersion": change.kit_version,
            "lastUploadAt": iso(change.last_upload_at),
            "codingStarted": change.coding_started_at is not None,
            "codingStartedAt": iso(change.coding_started_at),
            "projectArchived": project.archived_at is not None,
            "canCreateLinks": change.archived_at is None and project.archived_at is None,
            "path": change_path(project, change.name),
        },
        "project": {"id": str(project.id), "name": project.name, "slug": project.slug},
        "counters": {
            "total": total,
            "answered": answered,
            "unanswered": total - answered,
            "awaitingClient": awaiting,
        },
        "filter": filter,
        "filters": {"all": total, "unanswered": total - answered, "answered": answered},
        "questions": shown,
        "states": {
            "staleUploadDays": stale_days,
            "noQuestions": total == 0,
            "allAnswered": total > 0 and answered == total and has_open_link,
        },
        "links": links,
        "files": await _files(session, project, change),
    }
