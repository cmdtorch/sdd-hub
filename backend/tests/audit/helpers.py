"""Helpers of the audit tests: the admin Audit API and the client API of a link."""

import httpx

from tests.users.helpers import post

AUDIT = "/api/web/admin/audit"


async def audit_page(client: httpx.AsyncClient, team=None) -> httpx.Response:
    params = {} if team is None else {"teamId": str(team.id)}
    return await client.get(AUDIT, params=params)


async def events(client: httpx.AsyncClient, team=None) -> list[dict]:
    response = await audit_page(client, team)
    assert response.status_code == 200, response.text
    return response.json()["events"]


def texts(rows: list[dict]) -> list[str]:
    return [r["text"] for r in rows]


def team_names(row: dict) -> list[str]:
    return [t["name"] for t in row["teams"]]


def entry(rows: list[dict], text: str) -> dict:
    found = [r for r in rows if r["text"] == text]
    assert len(found) == 1, f"{text!r} not once in {texts(rows)}"
    return found[0]


async def client_answer(client: httpx.AsyncClient, token: str, number: int, letters=("A",)):
    response = await client.put(
        f"/api/client/{token}/questions/{number}/answer", json={"letters": list(letters)}
    )
    assert response.status_code == 200, response.text
    return response


async def client_send(client: httpx.AsyncClient, token: str) -> httpx.Response:
    response = await client.post(f"/api/client/{token}/send")
    assert response.status_code == 200, response.text
    return response


__all__ = ["AUDIT", "audit_page", "client_answer", "client_send", "entry", "events", "post"]
