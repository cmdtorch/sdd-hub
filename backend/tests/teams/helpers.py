"""Helpers of the teams and admin tests: the teams API and the admin projects API."""

import httpx

from tests.auth.helpers import csrf_headers
from tests.users.helpers import post, put

TEAMS = "/api/web/admin/teams"
ADMIN_PROJECTS = "/api/web/admin/projects"


async def teams_page(client: httpx.AsyncClient) -> httpx.Response:
    return await client.get(TEAMS)


async def create_team(client: httpx.AsyncClient, name: str) -> httpx.Response:
    return await post(client, TEAMS, {"name": name})


async def team_page(client: httpx.AsyncClient, team_id) -> httpx.Response:
    return await client.get(f"{TEAMS}/{team_id}")


async def rename_team(client: httpx.AsyncClient, team_id, name: str) -> httpx.Response:
    return await client.patch(
        f"{TEAMS}/{team_id}", json={"name": name}, headers=await csrf_headers(client)
    )


async def delete_team(client: httpx.AsyncClient, team_id, confirm: bool | None = True):
    body = {} if confirm is None else {"confirm": confirm}
    return await post(client, f"{TEAMS}/{team_id}/delete", body)


async def team_candidates(client: httpx.AsyncClient, team_id, q: str = "") -> httpx.Response:
    return await client.get(f"{TEAMS}/{team_id}/member-candidates", params={"q": q})


async def add_team_member(client: httpx.AsyncClient, team_id, user_id) -> httpx.Response:
    return await post(client, f"{TEAMS}/{team_id}/members", {"userId": str(user_id)})


async def remove_team_member(client: httpx.AsyncClient, team_id, user_id) -> httpx.Response:
    return await client.delete(
        f"{TEAMS}/{team_id}/members/{user_id}", headers=await csrf_headers(client)
    )


async def admin_projects(client: httpx.AsyncClient) -> httpx.Response:
    return await client.get(ADMIN_PROJECTS)


async def admin_project(client: httpx.AsyncClient, slug: str) -> httpx.Response:
    return await client.get(f"{ADMIN_PROJECTS}/{slug}")


async def set_project_teams(client: httpx.AsyncClient, slug: str, teams) -> httpx.Response:
    return await put(
        client, f"{ADMIN_PROJECTS}/{slug}/teams", {"teamIds": [str(t.id) for t in teams]}
    )


def team_row(page: dict, name: str) -> dict:
    return next(t for t in page["teams"] if t["name"] == name)


def names(items: list[dict]) -> list[str]:
    return [i["name"] for i in items]
