"""Helpers of the change-tracking tests: the changes API of the website and the Lumen CRM
project of the scenarios."""

from urllib.parse import quote

import httpx

from hub.models import Change, Project, User

BASE = "/api/web/projects"


async def changes_list(
    client: httpx.AsyncClient, slug: str, status: str | None = None
) -> httpx.Response:
    params = {"status": status} if status is not None else {}
    return await client.get(f"{BASE}/{slug}/changes", params=params)


async def change_page(
    client: httpx.AsyncClient, slug: str, change: str, filter: str | None = None
) -> httpx.Response:
    params = {"filter": filter} if filter is not None else {}
    return await client.get(f"{BASE}/{slug}/changes/{quote(change, safe='')}", params=params)


async def change_file(
    client: httpx.AsyncClient, slug: str, change: str, path: str
) -> httpx.Response:
    return await client.get(
        f"{BASE}/{slug}/changes/{quote(change, safe='')}/files/{quote(path, safe='/')}"
    )


def names(response: httpx.Response) -> list[str]:
    return [c["name"] for c in response.json()["changes"]]


def by_number(page: dict) -> dict[int, dict]:
    return {q["number"]: q for q in page["questions"]}


async def lumen(factory, owner: User, teams=()) -> Project:
    return await factory.project("Lumen CRM", owner=owner, teams=teams)


async def change_named(factory, project: Project, name: str, **fields) -> Change:
    return await factory.change(project, name, **fields)
