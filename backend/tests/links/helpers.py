"""Helpers of the client-links tests: the links API of the website and the change of the
scenarios (add-invoice-export: 11 questions, `proposal.md` and two `sources/` files)."""

from urllib.parse import quote

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.models import Change, Link, LinkFile, LinkQuestion, Project
from tests.users.helpers import post

BASE = "/api/web/projects"
FILES = [
    ("proposal.md", "a" * 64, 120),
    ("sources/Export mockup.pdf", "b" * 64, 240_000),
    ("sources/ui/1C settings.png", "c" * 64, 180_000),
]


async def lumen_change(factory, project: Project, name: str = "add-invoice-export") -> Change:
    return await factory.change(project, name, questions=11, files=FILES)


def _change_path(slug: str, change: str) -> str:
    return f"{BASE}/{slug}/changes/{quote(change, safe='')}"


async def new_link_form(client: httpx.AsyncClient, slug: str, change: str) -> httpx.Response:
    return await client.get(f"{_change_path(slug, change)}/links/new")


async def create_link(
    client: httpx.AsyncClient,
    slug: str,
    change: str,
    name: str = "Logo and export size",
    questions=(9, 10, 11),
    files=(),
) -> httpx.Response:
    body = {"name": name, "questions": list(questions), "files": list(files)}
    return await post(client, f"{_change_path(slug, change)}/links", body)


async def close_link(
    client: httpx.AsyncClient, link_id, confirm: bool | None = True
) -> httpx.Response:
    body = {} if confirm is None else {"confirm": confirm}
    return await post(client, f"/api/web/links/{link_id}/close", body)


async def admin_links(client: httpx.AsyncClient, **params) -> httpx.Response:
    return await client.get("/api/web/admin/links", params=params)


async def change_page(client: httpx.AsyncClient, slug: str, change: str) -> httpx.Response:
    return await client.get(_change_path(slug, change))


def by_number(form: dict) -> dict[int, dict]:
    return {q["number"]: q for q in form["questions"]}


# --- read-back (fresh rows: the app wrote them in its own sessions) ---------------------


async def links_of(db: AsyncSession, change_id: int) -> list[Link]:
    rows = await db.scalars(
        select(Link)
        .where(Link.change_id == change_id)
        .order_by(Link.id)
        .execution_options(populate_existing=True)
    )
    return list(rows.all())


async def questions_on(db: AsyncSession, link_id: int, open_only: bool = False) -> list[int]:
    query = select(LinkQuestion.question_number).where(LinkQuestion.link_id == link_id)
    if open_only:
        query = query.where(LinkQuestion.open.is_(True))
    return list((await db.scalars(query.order_by(LinkQuestion.question_number))).all())


async def files_on(db: AsyncSession, link_id: int) -> list[str]:
    rows = await db.scalars(
        select(LinkFile.path).where(LinkFile.link_id == link_id).order_by(LinkFile.path)
    )
    return list(rows.all())
