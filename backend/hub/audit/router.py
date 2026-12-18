"""The administrators' Audit page (`/api/web/admin/audit`). A signed-in administrator only
(`404 not_found` to developers, `401` without a session). Ids are strings, dates ISO 8601 UTC.

- `GET /api/web/admin/audit?teamId=` → `{events: [event], teams: [{id, name}], filters:
  {team: {id, name} | null}}`, newest first; event = `{id, at, actor: {kind:
  "user"|"client"|"hub", id: str | null, name: str | null}, kind, params, text, teams:
  [{id, name}]}`. `text` is the English text of the entry; the website renders `kind` and
  `params` in the user's language. `teams` are the teams of the event's team or project at
  the time of the event (empty: "—"). With `teamId` only the entries whose teams include
  that team. `422 invalid` (field `teamId`) for an unknown team.
"""

from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.audit.events import person
from hub.audit.texts import ACTORS, text_of
from hub.auth.errors import WebError
from hub.db import get_session
from hub.links.read_models import all_teams
from hub.models import AuditEvent, Team, User
from hub.permissions import AdminUser

DbSession = Annotated[AsyncSession, Depends(get_session)]

router = APIRouter(prefix="/api/web/admin/audit")


def _iso(value: datetime) -> str:
    return value.astimezone(UTC).isoformat()


def _invalid_team() -> WebError:
    return WebError(422, "invalid", "Unknown teamId", "teamId")


async def _team(session: AsyncSession, team_id: str) -> Team:
    try:
        key = int(team_id)
    except ValueError:
        raise _invalid_team() from None
    team = await session.get(Team, key) if -(2**31) <= key < 2**31 else None
    if team is None:
        raise _invalid_team()
    return team


def _row(event: AuditEvent, users: dict[int, User], current: dict[int, str]) -> dict[str, Any]:
    params = dict(event.params or {})
    snapshot = params.pop("teamNames", {}) or {}
    if event.actor_kind == "user":
        user = users.get(event.actor_user_id) if event.actor_user_id is not None else None
        actor = {
            "kind": "user",
            "id": str(user.id) if user else None,
            "name": person(user) if user else None,
        }
    else:
        actor = {"kind": event.actor_kind, "id": None, "name": ACTORS.get(event.actor_kind)}
    return {
        "id": str(event.id),
        "at": _iso(event.at),
        "actor": actor,
        "kind": event.kind,
        "params": params,
        "text": text_of(event.kind, params),
        "teams": [
            {"id": str(i), "name": current.get(i) or snapshot.get(str(i), "")}
            for i in event.team_ids or []
        ],
    }


@router.get("")
async def audit_page(
    admin: AdminUser,
    session: DbSession,
    team_id: Annotated[str | None, Query(alias="teamId")] = None,
) -> dict:
    query = select(AuditEvent).order_by(AuditEvent.at.desc(), AuditEvent.id.desc())
    team = None
    if team_id:
        team = await _team(session, team_id)
        query = query.where(AuditEvent.team_ids.contains([team.id]))
    rows = list(await session.scalars(query))

    user_ids = {r.actor_user_id for r in rows if r.actor_user_id is not None}
    users = (
        {u.id: u for u in await session.scalars(select(User).where(User.id.in_(user_ids)))}
        if user_ids
        else {}
    )
    current = {t.id: t.name for t in await session.scalars(select(Team))}
    return {
        "events": [_row(r, users, current) for r in rows],
        "teams": await all_teams(session),
        "filters": {"team": {"id": str(team.id), "name": team.name} if team else None},
    }
