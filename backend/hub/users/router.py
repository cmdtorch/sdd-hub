"""Administration of users: list, page, invitations, roles, teams and closing access.

Every route needs a signed-in administrator (`404 not_found` to developers, `401` without a
session). Ids are strings in JSON.

- `GET  /api/web/admin/users` → `{users, noProjectUsers, canManageRoles}`
- `GET  /api/web/admin/users/preview-projects?teamId=…` → `{projects}`
- `POST /api/web/admin/users` `{email, name?, role, teamIds, language?}` → `201 {email, user}`;
  `422 invalid` (field `email` / `teamIds`), `409 email_taken` (field `email`),
  `403 forbidden` (role `admin` by another administrator), `503 mail_failed`
- `GET  /api/web/admin/users/{id}` → the user page
- `PUT  /api/web/admin/users/{id}/role` `{role}` → the user page; `403 forbidden`
- `PUT  /api/web/admin/users/{id}/teams` `{teamIds}` → the user page; `422 invalid`
- `POST /api/web/admin/users/{id}/close-access` `{confirm: true}` → the user page;
  `422 confirmation_required` without the confirmation; `403 forbidden`
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.audit import events as audit
from hub.auth.admin import configured_admin_email, find_user, is_configured_admin
from hub.auth.errors import WebError
from hub.auth.sessions import revoke_user_sessions
from hub.auth.sign_in_tokens import issue_sign_in_token, sign_in_url
from hub.db import get_session
from hub.mail import MailError, pick_language
from hub.mail.letters import send_invitation_letter
from hub.models import SignInToken, Team, TeamMember, User
from hub.permissions import (
    AdminUser,
    forbidden,
    manages_roles,
    may_close_access,
    may_invite_role,
    not_found,
)
from hub.users import read_models
from hub.users.schemas import CloseAccessRequest, InviteRequest, RoleRequest, TeamsRequest

EMAIL_TAKEN = "This person already has access"
DbSession = Annotated[AsyncSession, Depends(get_session)]

router = APIRouter(prefix="/api/web/admin/users")


def _invalid_teams() -> WebError:
    return WebError(422, "invalid", "Unknown team", "teamIds")


def _email_taken() -> WebError:
    return WebError(409, "email_taken", EMAIL_TAKEN, "email")


async def _teams(session: AsyncSession, ids: list[str]) -> list[Team]:
    try:
        wanted = {int(i) for i in ids}
    except ValueError:
        raise _invalid_teams() from None
    if not wanted:
        return []
    teams = list(await session.scalars(select(Team).where(Team.id.in_(wanted))))
    if len(teams) != len(wanted):
        raise _invalid_teams()
    return teams


async def _replace_teams(session: AsyncSession, user: User, teams: list[Team]) -> None:
    await session.execute(delete(TeamMember).where(TeamMember.user_id == user.id))
    session.add_all(TeamMember(team_id=t.id, user_id=user.id) for t in teams)
    await session.flush()


async def _user_or_404(session: AsyncSession, user_id: int) -> User:
    user = await session.get(User, user_id)
    if user is None:
        raise not_found()
    return user


@router.get("")
async def list_users(admin: AdminUser, session: DbSession) -> dict:
    return await read_models.users_page(session, admin)


@router.get("/preview-projects")
async def preview_projects(
    admin: AdminUser,
    session: DbSession,
    team_id: Annotated[list[str], Query(alias="teamId")] = [],  # noqa: B006
) -> dict:
    teams = await _teams(session, team_id)
    return {"projects": await read_models.projects_of_teams(session, [t.id for t in teams])}


@router.post("", status_code=201)
async def invite_user(
    body: InviteRequest,
    admin: AdminUser,
    session: DbSession,
    accept_language: Annotated[str | None, Header()] = None,
) -> dict:
    if not may_invite_role(admin, body.role):
        raise forbidden("Only the configured administrator invites administrators")
    teams = await _teams(session, body.team_ids)

    user = await find_user(session, body.email)
    if body.email == configured_admin_email() or (user is not None and user.access == "open"):
        raise _email_taken()
    if user is None:
        user = User(email=body.email, name=body.name or "", role=body.role, access="open")
        session.add(user)
    else:  # access closed: inviting again restores it
        user.access = "open"
        user.access_closed_at = None
        user.role = body.role
        if body.name:
            user.name = body.name
    try:
        await session.flush()
    except IntegrityError:
        await session.rollback()
        raise _email_taken() from None
    await _replace_teams(session, user, teams)
    await audit.record(
        session,
        audit.USER_INVITED,
        admin,
        {"userId": user.id, "user": audit.person(user), "role": body.role},
        team_ids=[t.id for t in teams],
    )
    token = await issue_sign_in_token(session, user, "invitation")
    language = pick_language(body.language or admin.language, accept_language)
    inviter = admin.name or admin.email
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise _email_taken() from None

    try:
        await send_invitation_letter(user.email, sign_in_url(token), language, inviter)
    except MailError as error:
        raise WebError(503, "mail_failed", "The invitation letter could not be sent") from error
    return {"email": user.email, "user": await read_models.user_page(session, admin, user)}


@router.get("/{user_id}")
async def get_user(user_id: int, admin: AdminUser, session: DbSession) -> dict:
    user = await _user_or_404(session, user_id)
    return await read_models.user_page(session, admin, user)


@router.put("/{user_id}/role")
async def set_role(user_id: int, body: RoleRequest, admin: AdminUser, session: DbSession) -> dict:
    user = await _user_or_404(session, user_id)
    if not manages_roles(admin):
        raise forbidden("Only the configured administrator changes roles")
    if is_configured_admin(user) and body.role != "admin":
        raise forbidden("The configured administrator stays an administrator")
    if user.role != body.role:
        await audit.record(
            session,
            audit.USER_ROLE_CHANGED,
            admin,
            {"userId": user.id, "user": audit.person(user), "role": body.role},
            team_ids=await audit.user_team_ids(session, user.id),
        )
    user.role = body.role
    await session.commit()
    return await read_models.user_page(session, admin, user)


@router.put("/{user_id}/teams")
async def set_teams(user_id: int, body: TeamsRequest, admin: AdminUser, session: DbSession) -> dict:
    user = await _user_or_404(session, user_id)
    teams = await _teams(session, body.team_ids)
    before = await audit.user_team_ids(session, user.id)
    await _replace_teams(session, user, teams)
    if set(before) != {t.id for t in teams}:
        await audit.record(
            session,
            audit.USER_TEAMS_CHANGED,
            admin,
            {
                "userId": user.id,
                "user": audit.person(user),
                "teams": sorted((t.name for t in teams), key=str.casefold),
            },
            team_ids=set(before) | {t.id for t in teams},
        )
    await session.commit()
    return await read_models.user_page(session, admin, user)


@router.post("/{user_id}/close-access")
async def close_access(
    user_id: int, body: CloseAccessRequest, admin: AdminUser, session: DbSession
) -> dict:
    """Close a user's access after the confirmation: sessions and unused sign-in links end at
    once; the user's client links keep working."""
    user = await _user_or_404(session, user_id)
    if not may_close_access(admin, user):
        if is_configured_admin(user):
            raise forbidden("The access of the configured administrator cannot be closed")
        raise forbidden("Only the configured administrator closes an administrator's access")
    if not body.confirm:
        raise WebError(422, "confirmation_required", "Confirm closing the access", "confirm")
    if user.access != "closed":
        now = clock.now()
        user.access = "closed"
        user.access_closed_at = now
        await revoke_user_sessions(session, user.id)
        await session.execute(
            update(SignInToken)
            .where(SignInToken.user_id == user.id, SignInToken.used_at.is_(None))
            .values(used_at=now)
        )
        await audit.record(
            session,
            audit.USER_ACCESS_CLOSED,
            admin,
            {"userId": user.id, "user": audit.person(user)},
            team_ids=await audit.user_team_ids(session, user.id),
        )
        await session.commit()
    return await read_models.user_page(session, admin, user)
