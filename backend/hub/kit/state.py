"""`GET /api/v1/changes/{change}` and `POST /api/v1/changes/{change}/archive`."""

from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock, links_lifetime
from hub.kit.errors import not_found
from hub.kit.upload import change_url
from hub.models import Change, ClientAnswer, Link, LinkQuestion, Project


async def find_change(
    session: AsyncSession, project: Project, name: str, for_update: bool = False
) -> Change:
    """The change `name` of the project, or `404`."""
    query = select(Change).where(Change.project_id == project.id, Change.name == name)
    if for_update:
        query = query.with_for_update()
    change = await session.scalar(query)
    if change is None:
        raise not_found()
    return change


async def change_state(session: AsyncSession, project: Project, name: str) -> dict[str, object]:
    change = await find_change(session, project, name)
    await links_lifetime.expire_links(session, change_id=change.id)
    await session.commit()

    links = list(
        await session.scalars(
            select(Link).where(Link.change_id == change.id).order_by(Link.created_at, Link.id)
        )
    )
    ids = [link.id for link in links]
    questions: dict[int, list[int]] = defaultdict(list)
    answered: dict[int, list[int]] = defaultdict(list)
    if ids:
        for link_id, number in await session.execute(
            select(LinkQuestion.link_id, LinkQuestion.question_number)
            .where(LinkQuestion.link_id.in_(ids))
            .order_by(LinkQuestion.question_number)
        ):
            questions[link_id].append(number)
        for link_id, number in await session.execute(
            select(ClientAnswer.link_id, ClientAnswer.question_number)
            .where(ClientAnswer.link_id.in_(ids))
            .order_by(ClientAnswer.question_number)
        ):
            answered[link_id].append(number)
    now = clock.now()
    return {
        "url": change_url(project, change.name),
        "archived": change.archived_at is not None,
        "links": [
            {
                "label": link.name,
                "open": links_lifetime.is_open(link, now),
                "questions": questions[link.id],
                "answered": answered[link.id],
            }
            for link in links
        ],
    }


async def archive_change(session: AsyncSession, project: Project, name: str) -> None:
    """Mark the change archived and close its open links (reason `archived`); a change
    already archived is left as it is."""
    change = await find_change(session, project, name, for_update=True)
    if change.archived_at is None:
        change.archived_at = clock.now()
        await links_lifetime.close_open_links(session, change.id, "archived")
    await session.commit()
