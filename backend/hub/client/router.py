"""The client API: `/api/client/{token}`, addressed by the link token (the credential; no
session, no CSRF). Expired links are closed (lazily) before anything is read or written.
Errors use the website error body `{"error": {"code", "message", "field"?}}`.

- `GET  /api/client/{token}` → the link page (`read_models.link_page`): `{project: {name},
  link: {name, status: "open"|"closed", author: {name}|null, createdAt, expiresAt, closedAt,
  closeReason: null|"manual"|"expired"|"archived"|"coding"|"project archived", closedBy:
  {name}|null, sentOnce}, progress: {total, answered, sent, unanswered, awaitingConfirmation,
  minutes, continueFrom}, materials: [{path, name, type, kind, size, url}], questions:
  [{number, position, round, roundKind: "general"|"technical"|"clarification", text, why,
  multiple, options: [{letter, text}], teamAnswer: {text, letters, other}|null, draft:
  {letters, other, note}|null, sent: {letters, other, note, sentAt}|null, answered, state:
  "sent"|"answered"|"awaiting_confirmation"|"unanswered"}]}`
- `PUT  /api/client/{token}/questions/{number}/answer` `{letters, other?, note?}` → the link
  page. Before the first send it saves the draft (an empty choice removes it). After the
  first send a counting answer reaches the team at once (a new `answerId` when it changed);
  one that does not count stays a draft, and on a question with a sent answer it is refused
  with `422 answer_required` (a sent answer is never emptied).
- `POST /api/client/{token}/send` → the link page; sends every counting draft;
  `422 nothing_to_send` when no answer counts and none was sent.
- `GET  /api/client/{token}/files/{path}` → a file chosen for the link (open links only), as an
  attachment with `Content-Security-Policy: sandbox` and `X-Content-Type-Options: nosniff`.

`404 not_found` for an unknown link, a question not on the link, or a file not chosen for it;
`409 link_closed` for a write to a closed link (nothing changes); `422 invalid` (field
`letters`, `other`, `note` or `body`) for a malformed choice.
"""

import json
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel, ValidationError
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from hub import client_answers, links_lifetime
from hub.audit import events as audit
from hub.auth.errors import WebError
from hub.changes.router import _content_type, _disposition
from hub.client import read_models, rules
from hub.db import get_session
from hub.kit.blob_store import blob_path
from hub.models import Blob, Change, ChangeFile, Draft, Link, LinkFile, Project, Question
from hub.settings import get_settings

DbSession = Annotated[AsyncSession, Depends(get_session)]
SECURITY_HEADERS = {
    "Content-Security-Policy": "sandbox",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
}

router = APIRouter(prefix="/api/client")


class AnswerIn(BaseModel):
    letters: list[str]
    other: str | None = None
    note: str | None = None


def _not_found() -> WebError:
    return WebError(404, "not_found", "Page not found")


def _closed() -> WebError:
    return WebError(409, "link_closed", "Answers closed: the link is closed")


async def _link(session: AsyncSession, token: str, for_update: bool = False) -> Link:
    """The link of `token` after lazy expiry (committed), or `404`. With `for_update` the
    link row is locked again, so a close waits for the write that follows."""
    link = await session.scalar(select(Link).where(Link.token == token))
    if link is None:
        raise _not_found()
    if await links_lifetime.expire_links(session, change_id=link.change_id):
        await session.commit()
    query = select(Link).where(Link.id == link.id).execution_options(populate_existing=True)
    if for_update:
        query = query.with_for_update()
    link = await session.scalar(query)
    assert link is not None
    return link


async def _open_link(session: AsyncSession, token: str) -> Link:
    link = await _link(session, token, for_update=True)
    if not links_lifetime.is_open(link):
        raise _closed()
    return link


async def _answer_body(request: Request) -> AnswerIn:
    try:
        return AnswerIn.model_validate(json.loads(await request.body()))
    except ValueError as exc:  # JSON errors and ValidationError
        field = "body"
        if isinstance(exc, ValidationError) and exc.errors():
            field = ".".join(str(p) for p in exc.errors()[0]["loc"]) or "body"
        raise WebError(422, "invalid", "Malformed answer", field) from exc


async def _question(session: AsyncSession, link: Link, number: int) -> Question:
    question = next(
        (q for q in await read_models.link_questions(session, link) if q.number == number), None
    )
    if question is None:
        raise WebError(404, "not_found", "The question is not on this link")
    return question


async def _save_draft(session: AsyncSession, link: Link, number: int, choice: rules.Choice) -> None:
    draft = await session.scalar(
        select(Draft).where(Draft.link_id == link.id, Draft.question_number == number)
    )
    if choice.empty:
        if draft is not None:
            await session.delete(draft)
        return
    if draft is None:
        draft = Draft(link_id=link.id, question_number=number)
        session.add(draft)
    draft.letters = list(choice.letters)
    draft.other = choice.other
    draft.note = choice.note


async def _drop_draft(session: AsyncSession, link: Link, number: int) -> None:
    await session.execute(
        delete(Draft).where(Draft.link_id == link.id, Draft.question_number == number)
    )


async def _record_sent(session: AsyncSession, link: Link) -> None:
    """The audit event "Sent answers in «link» — N of M": N questions of the link hold a
    sent answer, of its M questions."""
    numbers = {q.number for q in await read_models.link_questions(session, link)}
    total = len(numbers)
    sent = len(numbers & set(await read_models.sent_of(session, link)))
    row = await session.execute(
        select(Project.id, Project.name)
        .join(Change, Change.project_id == Project.id)
        .where(Change.id == link.change_id)
    )
    project_id, project_name = row.one()
    await audit.record(
        session,
        audit.LINK_ANSWERS_SENT,
        "client",
        {
            "linkId": link.id,
            "link": link.name,
            "projectId": project_id,
            "project": project_name,
            "sent": sent,
            "total": total,
        },
        project_id,
    )


async def _page(session: AsyncSession, link: Link) -> dict[str, Any]:
    return await read_models.link_page(session, link)


@router.get("/{token}")
async def get_link(token: str, session: DbSession) -> dict:
    link = await _link(session, token)
    await session.commit()
    return await _page(session, link)


@router.put("/{token}/questions/{number}/answer")
async def put_answer(token: str, number: int, request: Request, session: DbSession) -> dict:
    body = await _answer_body(request)
    link = await _open_link(session, token)
    question = await _question(session, link, number)
    try:
        choice = rules.parse_choice(question, body.letters, body.other, body.note)
    except rules.InvalidChoice as exc:
        raise WebError(422, "invalid", exc.message, exc.field) from exc

    sent = await read_models.sent_of(session, link)
    if not sent:
        await _save_draft(session, link, number, choice)
    elif choice.complete:
        before = sent[number].answer_id if number in sent else None
        answer = await client_answers.send_answer(
            session, link, number, choice.letters, choice.other, choice.note
        )
        await _drop_draft(session, link, number)
        if answer.answer_id != before:
            await _record_sent(session, link)
    elif number in sent:
        raise WebError(
            422, "answer_required", "A sent answer can be changed but not removed", "letters"
        )
    else:
        await _save_draft(session, link, number, choice)
    await session.commit()
    return await _page(session, link)


@router.post("/{token}/send")
async def send_answers(token: str, session: DbSession) -> dict:
    link = await _open_link(session, token)
    questions = {q.number: q for q in await read_models.link_questions(session, link)}
    drafts = await read_models.drafts_of(session, link)
    ready = []
    for number, draft in sorted(drafts.items()):
        question = questions.get(number)
        if question is None:
            continue
        choice = read_models.draft_choice(draft, question)
        if choice.complete:
            ready.append((number, choice))
    if not ready and not await read_models.sent_of(session, link):
        raise WebError(422, "nothing_to_send", "Answer at least one question to send")
    for number, choice in ready:
        await client_answers.send_answer(
            session, link, number, choice.letters, choice.other, choice.note
        )
        await _drop_draft(session, link, number)
    if ready:
        await _record_sent(session, link)
    await session.commit()
    return await _page(session, link)


@router.get("/{token}/files/{path:path}")
async def get_file(token: str, path: str, session: DbSession) -> FileResponse:
    """Only a file chosen for the open link and listed by the change's latest upload."""
    link = await _link(session, token)
    await session.commit()
    if not links_lifetime.is_open(link):
        raise _not_found()
    listed = await session.scalar(
        select(ChangeFile)
        .join(LinkFile, (LinkFile.path == ChangeFile.path) & (LinkFile.link_id == link.id))
        .where(ChangeFile.change_id == link.change_id, ChangeFile.path == path)
    )
    if listed is None:
        raise _not_found()
    change = await session.get(Change, link.change_id)
    assert change is not None
    blob = await session.scalar(
        select(Blob).where(Blob.project_id == change.project_id, Blob.sha256 == listed.sha256)
    )
    stored = blob_path(get_settings().blob_dir, change.project_id, listed.sha256)
    if blob is None or not stored.is_file():
        raise WebError(404, "not_uploaded", "The file is not uploaded yet")
    return FileResponse(
        stored,
        media_type=_content_type(path),
        headers={"Content-Disposition": _disposition(path), **SECURITY_HEADERS},
    )
