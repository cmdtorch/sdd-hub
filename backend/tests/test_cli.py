"""`python -m hub.cli contract-session` (task 20.2): a session for the contract test without a
sign-in letter, run on the Hub's own machine, never through the web."""

from sqlalchemy import select

from hub import cli
from hub.auth.sessions import SESSION_COOKIE
from hub.models import User


async def test_contract_session_creates_a_developer_and_a_working_session(client, db):
    cookie = await cli.contract_session("Contract@Example.test", "Contract test")

    user = await db.scalar(select(User).where(User.email == "contract@example.test"))
    assert user is not None and user.role == "developer" and user.access == "open"
    client.cookies.set(SESSION_COOKIE, cookie)
    me = await client.get("/api/web/me")
    assert me.status_code == 200
    assert me.json()["email"] == "contract@example.test"


async def test_contract_session_reuses_the_user(client, db):
    await cli.contract_session("contract@example.test", "Contract test")
    await cli.contract_session("contract@example.test", "Contract test")

    users = (await db.scalars(select(User).where(User.email == "contract@example.test"))).all()
    assert len(users) == 1


async def test_contract_session_refuses_a_closed_user(db, factory):
    await factory.user(email="closed@example.test", access="closed")
    await db.commit()

    try:
        await cli.contract_session("closed@example.test", "x")
    except cli.CliError as err:
        assert "closed" in str(err)
    else:
        raise AssertionError("expected CliError")


async def test_contract_session_with_role_admin_makes_an_administrator(client, db):
    cookie = await cli.contract_session("e2e-admin@example.test", "E2E admin", role="admin")

    user = await db.scalar(select(User).where(User.email == "e2e-admin@example.test"))
    assert user is not None and user.role == "admin"
    client.cookies.set(SESSION_COOKIE, cookie)
    me = await client.get("/api/web/me")
    assert me.json()["role"] == "admin"


async def test_contract_session_role_option_is_parsed():
    args = cli.parse_args(["contract-session", "--email", "a@example.test", "--role", "admin"])
    assert args.role == "admin"
    assert cli.parse_args(["contract-session", "--email", "a@example.test"]).role is None
