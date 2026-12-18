"""Teams of the administration pages. Every route needs a signed-in administrator (`404
not_found` to developers, `401` without a session). Ids are strings in JSON.

- `GET    /api/web/admin/teams` → `{teams: [team], projectsWithoutTeams: [projectRef]}`;
  team = `{id, name, createdAt, memberCount, projectCount, members: [person], projects:
  [projectRef]}`, person = `{id, name, email, role, access}`, projectRef = `{id, name, slug,
  archived}`. Also the list of all teams for forms and chips.
- `POST   /api/web/admin/teams` `{name}` → `201 {team}`; `422 invalid` (field `name`),
  `409 name_taken` (field `name`)
- `GET    /api/web/admin/teams/{id}` → `{team}` (members also carry `otherTeams: [{id, name}]`)
- `PATCH  /api/web/admin/teams/{id}` `{name}` → `{team}`; `422 invalid`, `409 name_taken`
- `POST   /api/web/admin/teams/{id}/delete` `{confirm: true}` → the Teams page body;
  `422 confirmation_required` (field `confirm`). The team's projects stay.
- `GET    /api/web/admin/teams/{id}/member-candidates?q=` → `{users: [{id, name, email, role}]}`
- `POST   /api/web/admin/teams/{id}/members` `{userId}` → `{team}`; `422 invalid` (field `userId`)
- `DELETE /api/web/admin/teams/{id}/members/{userId}` → `{team}`

Team names are unique ignoring case. Changes take effect on the next request.
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from hub.audit import events as audit
from hub.auth.errors import WebError
from hub.db import get_session
from hub.models import Team, TeamMember, User
from hub.permissions import AdminUser, not_found
from hub.teams import read_models
from hub.teams.schemas import NAME_TAKEN, AddMemberRequest, ConfirmRequest, TeamNameRequest

DbSession = Annotated[AsyncSession, Depends(get_session)]

router = APIRouter(prefix="/api/web/admin/teams")


def _name_taken() -> WebError:
    return WebError(409, "name_taken", NAME_TAKEN, "name")


def _unknown_user() -> WebError:
    return WebError(422, "invalid", "No Hub user to add", "userId")


async def _team_or_404(session: AsyncSession, team_id: str) -> Team:
    try:
        key = int(team_id)
    except ValueError:
        raise not_found() from None
    team = await session.get(Team, key) if -(2**31) <= key < 2**31 else None
    if team is None:
        raise not_found()
    return team


async def _check_name_free(session: AsyncSession, name: str, team_id: int | None = None) -> None:
    query = select(Team.id).where(func.lower(Team.name) == name.lower())
    if team_id is not None:
        query = query.where(Team.id != team_id)
    if await session.scalar(query.limit(1)) is not None:
        raise _name_taken()


async def _commit_name(session: AsyncSession) -> None:
    try:
        await session.commit()
    except IntegrityError:  # the same name saved at the same moment by another request
        await session.rollback()
        raise _name_taken() from None


@router.get("")
async def list_teams(admin: AdminUser, session: DbSession) -> dict[str, Any]:
    return await read_models.teams_page(session)


@router.post("", status_code=201)
async def create_team(body: TeamNameRequest, admin: AdminUser, session: DbSession) -> dict:
    await _check_name_free(session, body.name)
    team = Team(name=body.name)
    session.add(team)
    try:
        await session.flush()
    except IntegrityError:  # the same name saved at the same moment by another request
        await session.rollback()
        raise _name_taken() from None
    await audit.record(
        session,
        audit.TEAM_CREATED,
        admin,
        {"teamId": team.id, "team": team.name},
        team_ids=[team.id],
    )
    await _commit_name(session)
    return await read_models.team_page(session, team)


@router.get("/{team_id}")
async def get_team(team_id: str, admin: AdminUser, session: DbSession) -> dict:
    return await read_models.team_page(session, await _team_or_404(session, team_id))


@router.patch("/{team_id}")
async def rename_team(
    team_id: str, body: TeamNameRequest, admin: AdminUser, session: DbSession
) -> dict:
    team = await _team_or_404(session, team_id)
    await _check_name_free(session, body.name, team.id)
    if team.name != body.name:
        await audit.record(
            session,
            audit.TEAM_RENAMED,
            admin,
            {"teamId": team.id, "old": team.name, "new": body.name},
            team_ids=[team.id],
        )
    team.name = body.name
    await _commit_name(session)
    return await read_models.team_page(session, team)


@router.post("/{team_id}/delete")
async def delete_team(
    team_id: str, body: ConfirmRequest, admin: AdminUser, session: DbSession
) -> dict:
    """Delete the team after the confirmation: its memberships and project grants go with it
    (cascade); the projects and the users stay."""
    team = await _team_or_404(session, team_id)
    if not body.confirm:
        raise WebError(422, "confirmation_required", "Confirm deleting the team", "confirm")
    await audit.record(
        session,
        audit.TEAM_DELETED,
        admin,
        {"teamId": team.id, "team": team.name},
        team_ids=[team.id],
    )
    await session.execute(delete(Team).where(Team.id == team.id))
    await session.commit()
    return await read_models.teams_page(session)


@router.get("/{team_id}/member-candidates")
async def member_candidates(
    team_id: str, admin: AdminUser, session: DbSession, q: Annotated[str, Query()] = ""
) -> dict:
    team = await _team_or_404(session, team_id)
    return {"users": await read_models.member_candidates(session, team, q)}


@router.post("/{team_id}/members")
async def add_member(
    team_id: str, body: AddMemberRequest, admin: AdminUser, session: DbSession
) -> dict:
    """Add a user with open access; adding a member again changes nothing."""
    team = await _team_or_404(session, team_id)
    try:
        user_id = int(body.user_id)
    except ValueError:
        raise _unknown_user() from None
    user = await session.get(User, user_id) if -(2**31) <= user_id < 2**31 else None
    if user is None or user.access != "open":
        raise _unknown_user()
    if await session.get(TeamMember, (team.id, user.id)) is None:
        await audit.record(
            session,
            audit.TEAM_MEMBER_ADDED,
            admin,
            {"teamId": team.id, "team": team.name, "userId": user.id, "user": audit.person(user)},
            team_ids=[team.id],
        )
        session.add(TeamMember(team_id=team.id, user_id=user.id))
        try:
            await session.commit()
        except IntegrityError:  # added at the same moment by another request
            await session.rollback()
    return await read_models.team_page(session, team)


@router.delete("/{team_id}/members/{user_id}")
async def remove_member(team_id: str, user_id: int, admin: AdminUser, session: DbSession) -> dict:
    team = await _team_or_404(session, team_id)
    removed = await session.scalars(
        delete(TeamMember)
        .where(TeamMember.team_id == team.id, TeamMember.user_id == user_id)
        .returning(TeamMember.user_id)
    )
    if removed.first() is not None:
        user = await session.get(User, user_id)
        assert user is not None
        await audit.record(
            session,
            audit.TEAM_MEMBER_REMOVED,
            admin,
            {"teamId": team.id, "team": team.name, "userId": user.id, "user": audit.person(user)},
            team_ids=[team.id],
        )
    await session.commit()
    return await read_models.team_page(session, team)
