"""Sign-in with GitHub and the refusal of people who were not invited (developer-access spec)."""

from urllib.parse import parse_qs, urlsplit

from hub.models import User
from tests.auth.helpers import count, github_sign_in, me, sessions_of


# @scenario developer-access :: Invited user signs in with GitHub
async def test_invited_user_signs_in_with_github(client, factory, github, db):
    anna = await factory.user(email="anna@lumen.dev", name="Anna Petrova")
    github.account("anna.p@gmail.com", "anna@lumen.dev")

    response = await github_sign_in(client, code="code-anna")

    assert response.status_code == 303
    assert response.headers["location"] == "/projects"
    assert github.codes == ["code-anna"]
    signed_in = await me(client)
    assert signed_in.status_code == 200
    assert signed_in.json() == {
        "id": str(anna.id),
        "name": "Anna Petrova",
        "email": "anna@lumen.dev",
        "role": "developer",
    }
    assert await sessions_of(db, anna) == 1


# @scenario developer-access :: GitHub account without a known email
async def test_github_account_without_a_known_email(client, factory, github, db):
    await factory.user(email="anna@lumen.dev")
    github.account("someone@gmail.com", unverified=("anna@lumen.dev",))

    response = await github_sign_in(client)

    assert response.status_code == 303
    assert response.headers["location"] == "/login?error=access_denied"
    assert (await me(client)).status_code == 401
    assert await sessions_of(db) == 0


# @scenario developer-access :: Uninvited GitHub user refused
async def test_uninvited_github_user_refused(client, factory, github, db):
    await factory.user(email="anna@lumen.dev")
    github.account("stranger@mail.com")

    response = await github_sign_in(client)

    assert response.status_code == 303
    assert response.headers["location"] == "/login?error=access_denied"
    assert (await me(client)).status_code == 401
    assert await count(db, User) == 1
    assert await sessions_of(db) == 0


async def test_github_start_asks_for_the_email_scope(client, github):
    response = await client.get("/api/web/auth/github")

    assert response.status_code == 302
    query = parse_qs(urlsplit(response.headers["location"]).query)
    assert query["client_id"] == ["test-client-id"]
    assert query["redirect_uri"] == ["http://testserver/api/web/auth/github/callback"]
    assert "user:email" in query["scope"][0].split()
    assert query["state"][0]


async def test_callback_with_a_wrong_state_signs_nobody_in(client, factory, github, db):
    await factory.user(email="anna@lumen.dev")
    github.account("anna@lumen.dev")
    await client.get("/api/web/auth/github")

    response = await client.get(
        "/api/web/auth/github/callback", params={"code": "c", "state": "forged"}
    )

    assert response.status_code == 303
    assert response.headers["location"] == "/login?error=github_failed"
    assert github.codes == []
    assert await sessions_of(db) == 0


async def test_rejected_code_signs_nobody_in(client, factory, github, db):
    await factory.user(email="anna@lumen.dev")
    github.account("anna@lumen.dev")
    github.reject_code = True

    response = await github_sign_in(client)

    assert response.status_code == 303
    assert response.headers["location"] == "/login?error=github_failed"
    assert await sessions_of(db) == 0


async def test_cancelled_on_github_signs_nobody_in(client, github, db):
    await client.get("/api/web/auth/github")

    response = await client.get("/api/web/auth/github/callback", params={"error": "access_denied"})

    assert response.status_code == 303
    assert response.headers["location"] == "/login?error=github_failed"
    assert await sessions_of(db) == 0


async def test_closed_user_is_refused_on_github(client, factory, github, db):
    await factory.user(email="elena@lumen.dev", access="closed")
    github.account("elena@lumen.dev")

    response = await github_sign_in(client)

    assert response.headers["location"] == "/login?error=access_denied"
    assert await sessions_of(db) == 0
