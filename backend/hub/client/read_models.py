"""What the client link page shows (specs/client-answering).

Callers apply lazy expiry first. Drafts are shown only while the link is open: a closed link
shows the sent answers, read-only, and its unsent drafts stay unsent.
"""

from pathlib import PurePosixPath
from typing import Any
from urllib.parse import quote

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub import links_lifetime
from hub.changes.read_models import file_kind, file_type
from hub.client import rules
from hub.models import (
    Change,
    ChangeFile,
    ClientAnswer,
    Draft,
    Link,
    LinkFile,
    LinkQuestion,
    Project,
    Question,
    User,
)
from hub.projects.read_models import iso

MINUTES_PER_QUESTION = 1


def file_url(link: Link, path: str) -> str:
    return f"/api/client/{quote(link.token, safe='')}/files/{quote(path, safe='/')}"


async def link_questions(session: AsyncSession, link: Link) -> list[Question]:
    """The questions of the link that the latest upload holds, in number order."""
    return list(
        await session.scalars(
            select(Question)
            .join(
                LinkQuestion,
                (LinkQuestion.change_id == Question.change_id)
                & (LinkQuestion.question_number == Question.number),
            )
            .where(LinkQuestion.link_id == link.id, Question.present.is_(True))
            .order_by(Question.number)
        )
    )


async def drafts_of(session: AsyncSession, link: Link) -> dict[int, Draft]:
    rows = await session.scalars(select(Draft).where(Draft.link_id == link.id))
    return {d.question_number: d for d in rows}


async def sent_of(session: AsyncSession, link: Link) -> dict[int, ClientAnswer]:
    rows = await session.scalars(select(ClientAnswer).where(ClientAnswer.link_id == link.id))
    return {a.question_number: a for a in rows}


def draft_choice(draft: Draft, question: Question) -> rules.Choice:
    choice = rules.Choice(list(draft.letters or []), draft.other, draft.note)
    return rules.follow_upload(choice, question)


async def _materials(session: AsyncSession, link: Link) -> list[dict[str, Any]]:
    """The files chosen for the link that the change's latest upload still lists."""
    rows = await session.execute(
        select(LinkFile.path, ChangeFile.size)
        .join(
            ChangeFile,
            (ChangeFile.change_id == link.change_id) & (ChangeFile.path == LinkFile.path),
        )
        .where(LinkFile.link_id == link.id)
        .order_by(ChangeFile.id)
    )
    return [
        {
            "path": path,
            "name": PurePosixPath(path).name,
            "type": file_type(path),
            "kind": file_kind(path),
            "size": size,
            "url": file_url(link, path),
        }
        for path, size in rows
    ]


async def _name(session: AsyncSession, user_id: int | None) -> dict[str, str] | None:
    if user_id is None:
        return None
    user = await session.get(User, user_id)
    return {"name": user.name} if user is not None else None


async def link_page(session: AsyncSession, link: Link) -> dict[str, Any]:
    change = await session.get(Change, link.change_id)
    assert change is not None
    project = await session.get(Project, change.project_id)
    assert project is not None
    open_ = links_lifetime.is_open(link)
    questions = await link_questions(session, link)
    drafts = await drafts_of(session, link) if open_ else {}
    sent = await sent_of(session, link)
    sent_once = bool(sent)

    cards = []
    for position, q in enumerate(questions, start=1):
        answer = sent.get(q.number)
        draft = draft_choice(drafts[q.number], q) if q.number in drafts else None
        if draft is not None and draft.empty:
            draft = None
        team = rules.team_answer(q)
        if answer is not None:
            state = "sent"
        elif draft is not None and draft.complete:
            state = "answered"
        elif open_ and draft is None and team is not None and team["letters"]:
            state = "awaiting_confirmation"
        else:
            state = "unanswered"
        cards.append(
            {
                "number": q.number,
                "position": position,
                "round": q.round,
                "roundKind": rules.round_kind(q.round),
                "text": rules.client_text(q.text),
                "why": q.why,
                "multiple": q.multiple,
                "options": [
                    {"letter": o.get("letter"), "text": o.get("text", "")} for o in q.options or []
                ],
                "teamAnswer": team,
                "draft": draft.body() if draft is not None else None,
                "sent": (
                    {
                        "letters": list(answer.letters or []),
                        "other": answer.other,
                        "note": answer.note,
                        "sentAt": iso(answer.sent_at),
                    }
                    if answer is not None
                    else None
                ),
                "answered": state in ("sent", "answered"),
                "state": state,
            }
        )

    total = len(cards)
    answered = sum(1 for c in cards if c["answered"])
    awaiting = sum(1 for c in cards if c["state"] == "awaiting_confirmation")
    continue_from = next((c["number"] for c in cards if not c["answered"]), None)
    return {
        "project": {"name": project.name},
        "link": {
            "name": link.name,
            "status": "open" if open_ else "closed",
            "author": await _name(session, link.author_id),
            "createdAt": iso(link.created_at),
            "expiresAt": iso(link.expires_at),
            "closedAt": iso(link.closed_at),
            "closeReason": link.close_reason,
            "closedBy": await _name(session, link.closed_by_id),
            "sentOnce": sent_once,
        },
        "progress": {
            "total": total,
            "answered": answered,
            "sent": sum(1 for c in cards if c["sent"] is not None),
            "unanswered": total - answered - awaiting,
            "awaitingConfirmation": awaiting,
            "minutes": total * MINUTES_PER_QUESTION,
            "continueFrom": continue_from,
        },
        "materials": await _materials(session, link) if open_ else [],
        "questions": cards,
    }
