"""Command line of the Hub, run on the Hub's own machine (`uv run python -m hub.cli ...`, or
`docker compose exec app python -m hub.cli ...`).

- `contract-session --email <e> [--name <n>]`: prints the value of a `hub_session` cookie of the
  user `<e>`, created as a developer with open access when missing. The contract test
  (`contract/run.mjs`) uses it to call the website API without a sign-in letter. It needs the
  database and the session secret, so only who runs the Hub can use it; the web API has no such
  door.
"""

import argparse
import asyncio
import sys

from hub import db as hub_db
from hub.auth.admin import find_user, is_configured_admin, normalize_email
from hub.auth.sessions import new_session_cookie
from hub.models import User


class CliError(Exception):
    pass


ROLES = ("developer", "admin")


async def contract_session(email: str, name: str, role: str | None = None) -> str:
    """The signed session cookie value of the user `email` (created as a developer if missing).
    `role` sets the user's role when given."""
    email = normalize_email(email)
    async with hub_db.get_sessionmaker()() as session:
        user = await find_user(session, email)
        if user is None:
            user = User(email=email, name=name, role=role or "developer", access="open")
            session.add(user)
            await session.flush()
        elif user.access != "open" and not is_configured_admin(user):
            raise CliError(f"the access of {email} is closed")
        elif role is not None and user.role != role:
            user.role = role
            await session.flush()
        cookie = await new_session_cookie(session, user)
        await session.commit()
    return cookie


async def _run(args: argparse.Namespace) -> None:
    try:
        print(await contract_session(args.email, args.name, args.role))
    finally:
        await hub_db.dispose()


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="python -m hub.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    contract = commands.add_parser("contract-session", help="print a session cookie value")
    contract.add_argument("--email", required=True)
    contract.add_argument("--name", default="Contract test")
    contract.add_argument("--role", choices=ROLES, default=None)
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        asyncio.run(_run(args))
    except CliError as err:
        print(f"error: {err}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
