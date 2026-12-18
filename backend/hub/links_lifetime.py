"""The life of a client link: questions put on it, closing and lazy expiry.

Shared by the kit API and the website (design.md, Link lifetime). A link is open when
`closed_at` is null and now < `expires_at`. Closing a link sets `link_questions.open` to
false in the same transaction, so the one-open-link index frees its questions. Each close
records its audit event in the same transaction: "Closed link" by the developer (reason
`manual`), else "Link closed: <reason>" by the Hub. Callers commit.
"""

from collections.abc import Iterable
from datetime import datetime

from sqlalchemy import ColumnElement, and_, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.audit import events as audit
from hub.models import Change, Link, LinkQuestion, Project, Question

MANUAL = "manual"


def is_open(link: Link, now: datetime | None = None) -> bool:
    now = now or clock.now()
    return link.closed_at is None and now < link.expires_at


async def _close(
    session: AsyncSession,
    where: ColumnElement[bool],
    reason: str,
    closed_at: ColumnElement[datetime] | datetime,
    closed_by_id: int | None = None,
) -> list[int]:
    ids = list(
        await session.scalars(
            update(Link)
            .where(Link.closed_at.is_(None), where)
            .values(closed_at=closed_at, close_reason=reason, closed_by_id=closed_by_id)
            .returning(Link.id)
            .execution_options(synchronize_session=False)
        )
    )
    if ids:
        await session.execute(
            update(LinkQuestion)
            .where(LinkQuestion.link_id.in_(ids))
            .values(open=False)
            .execution_options(synchronize_session=False)
        )
        await _record_closes(session, ids, reason, closed_by_id)
    return ids


async def _record_closes(
    session: AsyncSession, ids: list[int], reason: str, closed_by_id: int | None
) -> None:
    rows = await session.execute(
        select(Link.id, Link.name, Project.id, Project.name)
        .join(Change, Change.id == Link.change_id)
        .join(Project, Project.id == Change.project_id)
        .where(Link.id.in_(ids))
        .order_by(Link.id)
    )
    for link_id, link_name, project_id, project_name in rows.all():
        params = {
            "linkId": link_id,
            "link": link_name,
            "projectId": project_id,
            "project": project_name,
        }
        if reason == MANUAL and closed_by_id is not None:
            await audit.record(session, audit.LINK_CLOSED, closed_by_id, params, project_id)
        else:
            params["reason"] = reason
            await audit.record(session, audit.LINK_CLOSED_BY_HUB, "hub", params, project_id)


async def expire_links(
    session: AsyncSession, *, change_id: int | None = None, project_id: int | None = None
) -> list[int]:
    """Close every not yet closed link whose `expires_at` has passed, with reason `expired`
    and `closed_at` = `expires_at`; limited to a change or a project. Returns their ids."""
    where = Link.expires_at <= clock.now()
    if change_id is not None:
        where = and_(where, Link.change_id == change_id)
    if project_id is not None:
        where = and_(
            where,
            Link.change_id.in_(select(Change.id).where(Change.project_id == project_id)),
        )
    return await _close(session, where, "expired", Link.expires_at)


async def close_open_links(
    session: AsyncSession, change_id: int, reason: str, closed_by_id: int | None = None
) -> list[int]:
    """Close every open link of a change now with `reason` (`archived`, `coding`, …).
    Links already expired are closed as `expired` first. Returns the ids closed with `reason`."""
    await expire_links(session, change_id=change_id)
    return await _close(session, Link.change_id == change_id, reason, clock.now(), closed_by_id)


async def close_link(
    session: AsyncSession, link: Link, reason: str, closed_by_id: int | None = None
) -> bool:
    """Close one link now with `reason` (`manual`, …), unless it is already closed; an
    expired one is closed as `expired` instead. Returns whether this call closed it with
    `reason`."""
    await expire_links(session, change_id=link.change_id)
    closed = await _close(session, Link.id == link.id, reason, clock.now(), closed_by_id)
    return bool(closed)


async def put_questions_on_link(session: AsyncSession, link: Link, numbers: Iterable[int]) -> None:
    """Put questions on an open link and set each question's `synced` to its repository
    answer from the latest upload (an empty string when blank). A question already on
    another open link fails the one-open-link index (the caller answers `409`)."""
    numbers = list(dict.fromkeys(numbers))
    if not numbers:
        return
    session.add_all(
        LinkQuestion(link_id=link.id, change_id=link.change_id, question_number=n, open=True)
        for n in numbers
    )
    await session.flush()
    await session.execute(
        update(Question)
        .where(Question.change_id == link.change_id, Question.number.in_(numbers))
        .values(synced=func.coalesce(Question.answer, ""))
        .execution_options(synchronize_session=False)
    )
