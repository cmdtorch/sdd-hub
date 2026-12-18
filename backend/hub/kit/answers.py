"""Client answers for the kit: the two pending lists and the pulled marks."""

import json

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import and_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from hub import links_lifetime
from hub.kit.errors import bad_request
from hub.kit.state import find_change
from hub.models import Change, ClientAnswer, Link, Project, Question

_PENDING = ClientAnswer.pulled_answer_id.is_distinct_from(ClientAnswer.answer_id)


class PulledItem(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    question: int
    answer_id: str = Field(alias="answerId")
    synced: str


class PulledIn(BaseModel):
    items: list[PulledItem]


async def pending_answers(session: AsyncSession, project: Project) -> dict[str, object]:
    await links_lifetime.expire_links(session, project_id=project.id)
    await session.commit()
    rows = await session.execute(
        select(Change.name, ClientAnswer.question_number, ClientAnswer.answer_id)
        .join(Link, Link.id == ClientAnswer.link_id)
        .join(Change, Change.id == Link.change_id)
        .where(Change.project_id == project.id, _PENDING)
        .order_by(Change.name, ClientAnswer.question_number, ClientAnswer.sent_at, ClientAnswer.id)
    )
    changes: dict[str, list[dict[str, object]]] = {}
    for name, number, answer_id in rows:
        changes.setdefault(name, []).append({"number": number, "answerId": answer_id})
    return {"changes": [{"change": n, "questions": q} for n, q in changes.items()]}


async def change_answers(
    session: AsyncSession, project: Project, name: str, pending_only: bool
) -> dict[str, object]:
    change = await find_change(session, project, name)
    await links_lifetime.expire_links(session, change_id=change.id)
    await session.commit()
    query = (
        select(ClientAnswer, Question.synced)
        .join(Link, Link.id == ClientAnswer.link_id)
        .outerjoin(
            Question,
            and_(
                Question.change_id == Link.change_id,
                Question.number == ClientAnswer.question_number,
            ),
        )
        .where(Link.change_id == change.id)
        .order_by(ClientAnswer.question_number, ClientAnswer.sent_at, ClientAnswer.id)
    )
    if pending_only:
        query = query.where(_PENDING)
    answers = []
    for answer, synced in await session.execute(query):
        asked = answer.asked or {}
        answers.append(
            {
                "question": answer.question_number,
                "answerId": answer.answer_id,
                "choice": {
                    "letters": list(answer.letters or []),
                    "other": answer.other,
                    "note": answer.note,
                },
                "asked": {"text": asked.get("text", ""), "options": asked.get("options", [])},
                "synced": synced or "",
            }
        )
    return {"answers": answers}


def parse_pulled(raw: bytes) -> PulledIn:
    try:
        return PulledIn.model_validate(json.loads(raw))
    except ValueError as exc:  # JSON errors and ValidationError
        if isinstance(exc, ValidationError):
            first = exc.errors()[0]
            where = ".".join(str(p) for p in first["loc"]) or "body"
            raise bad_request(f"Malformed pulled body: {where}: {first['msg']}") from exc
        raise bad_request("The pulled body is not valid JSON") from exc


async def mark_pulled(session: AsyncSession, project: Project, name: str, raw: bytes) -> None:
    """For each item whose `answerId` is the current answer of its question, mark it pulled
    and store its `synced`; other items are ignored."""
    change = await find_change(session, project, name)
    body = parse_pulled(raw)
    for item in body.items:
        answer = await session.scalar(
            select(ClientAnswer)
            .join(Link, Link.id == ClientAnswer.link_id)
            .where(
                Link.change_id == change.id,
                ClientAnswer.question_number == item.question,
                ClientAnswer.answer_id == item.answer_id,
            )
            .with_for_update(of=ClientAnswer)
        )
        if answer is None:
            continue
        answer.pulled_answer_id = answer.answer_id
        await session.execute(
            update(Question)
            .where(Question.change_id == change.id, Question.number == item.question)
            .values(synced=item.synced)
            .execution_options(synchronize_session=False)
        )
    await session.commit()
