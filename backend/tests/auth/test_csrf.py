"""The CSRF cookie and header on the website API."""

from tests.auth.helpers import CSRF_COOKIE, csrf_headers


async def test_first_request_gives_a_readable_csrf_cookie(client):
    response = await client.get("/api/web/me")

    cookie = next(h for h in response.headers.get_list("set-cookie") if h.startswith("hub_csrf="))
    assert "httponly" not in cookie.lower()
    assert "path=/" in cookie.lower()
    assert client.cookies[CSRF_COOKIE]


async def test_csrf_cookie_is_kept_once_set(client):
    await client.get("/api/web/me")
    first = client.cookies[CSRF_COOKIE]

    response = await client.get("/api/web/me")

    assert "hub_csrf=" not in " ".join(response.headers.get_list("set-cookie"))
    assert client.cookies[CSRF_COOKIE] == first


async def test_unsafe_request_without_the_header_is_refused(client, factory, smtp_sink):
    await factory.user(email="igor@lumen.dev")
    await client.get("/api/web/me")

    response = await client.post("/api/web/auth/email", json={"email": "igor@lumen.dev"})

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "csrf_failed"
    assert smtp_sink.messages == []


async def test_unsafe_request_with_a_wrong_header_is_refused(client, factory, smtp_sink):
    await factory.user(email="igor@lumen.dev")
    await client.get("/api/web/me")

    response = await client.post(
        "/api/web/auth/email", json={"email": "igor@lumen.dev"}, headers={"X-CSRF-Token": "x"}
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "csrf_failed"


async def test_unsafe_request_with_the_header_passes(client, factory, smtp_sink):
    await factory.user(email="igor@lumen.dev")

    response = await client.post(
        "/api/web/auth/email",
        json={"email": "igor@lumen.dev"},
        headers=await csrf_headers(client),
    )

    assert response.status_code == 200


async def test_kit_api_is_not_under_the_csrf_check(client):
    # The kit sends no cookies: its requests are judged by the token only.
    response = await client.post("/api/v1/changes/x/archive", headers={"X-SDD-Hub-API": "1"})

    assert response.status_code == 401
    assert "hub_csrf=" not in " ".join(response.headers.get_list("set-cookie"))
