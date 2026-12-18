"""Helpers of the projects tests: the projects API of the website."""

import httpx

from tests.auth.helpers import csrf_headers
from tests.users.helpers import post

BASE = "/api/web/projects"


async def create_project(client: httpx.AsyncClient, name: str) -> httpx.Response:
    return await post(client, BASE, {"name": name})


async def list_projects(client: httpx.AsyncClient, q: str | None = None) -> httpx.Response:
    params = {"q": q} if q is not None else {}
    return await client.get(BASE, params=params)


async def project_page(client: httpx.AsyncClient, slug: str) -> httpx.Response:
    return await client.get(f"{BASE}/{slug}")


async def reissue(client: httpx.AsyncClient, slug: str, confirm: bool | None = True):
    body = {} if confirm is None else {"confirm": confirm}
    return await post(client, f"{BASE}/{slug}/token/reissue", body)


async def archive(client: httpx.AsyncClient, slug: str, confirm: bool | None = True):
    body = {} if confirm is None else {"confirm": confirm}
    return await post(client, f"{BASE}/{slug}/archive", body)


async def candidates(client: httpx.AsyncClient, slug: str, q: str) -> httpx.Response:
    return await client.get(f"{BASE}/{slug}/member-candidates", params={"q": q})


async def add_member(client: httpx.AsyncClient, slug: str, user_id) -> httpx.Response:
    return await post(client, f"{BASE}/{slug}/members", {"userId": str(user_id)})


async def remove_member(client: httpx.AsyncClient, slug: str, user_id) -> httpx.Response:
    return await client.delete(
        f"{BASE}/{slug}/members/{user_id}", headers=await csrf_headers(client)
    )


def names(response: httpx.Response) -> list[str]:
    return [p["name"] for p in response.json()["projects"]]
