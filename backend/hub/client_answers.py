"""Sent client answers: the rule shared by the client pages and the kit API.

Each time a client answer reaches the team, the first time or as a changed answer, it gets
a new `answerId` and is pending again until the kit marks that id as pulled.
"""

from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.models import ClientAnswer, Link, Question
from hub.tokens import new_answer_id


async def asked_of(session: AsyncSession, change_id: int, number: int) -> dict[str, Any]:
    """The question line and option lines as the client sees them now."""
    question = await session.scalar(
        select(Question).where(Question.change_id == change_id, Question.number == number)
    )
    if question is None:
        return {"text": "", "options": []}
    return {"text": question.text, "options": list(question.options or [])}


async def send_answer(
    session: AsyncSession,
    link: Link,
    number: int,
    letters: list[str],
    other: str | None = None,
    note: str | None = None,
    asked: dict[str, Any] | None = None,
) -> ClientAnswer:
    """Record a sent answer to question `number` on `link`. A new or changed answer gets a
    new `answer_id` and the wording the client saw (`asked`, default: the question now); an
    unchanged one is kept as it is. The caller commits."""
    row = await session.scalar(
        select(ClientAnswer)
        .where(ClientAnswer.link_id == link.id, ClientAnswer.question_number == number)
        .with_for_update()
    )
    if row is not None and (row.letters, row.other, row.note) == (list(letters), other, note):
        return row
    if asked is None:
        asked = await asked_of(session, link.change_id, number)
    if row is None:
        row = ClientAnswer(link_id=link.id, question_number=number)
        session.add(row)
    row.answer_id = new_answer_id()
    row.letters = list(letters)
    row.other = other
    row.note = note
    row.asked = asked
    row.sent_at = clock.now()
    await session.flush()
    return row
