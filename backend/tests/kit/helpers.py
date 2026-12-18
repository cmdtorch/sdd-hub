"""Helpers for the kit API tests: request headers, upload bodies, blob bodies, read-back."""

import hashlib
from collections.abc import AsyncIterator, Iterable
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub import client_answers
from hub.models import Blob, Change, ChangeFile, ClientAnswer, Link, LinkQuestion, Question


def kit_headers(token: str | None, version: str | None = "1") -> dict[str, str]:
    """The headers sdd-kit sends on every request (docs/hub-api.md, Every request)."""
    headers = {"Accept": "application/json"}
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    if version is not None:
        headers["X-SDD-Hub-API"] = version
    return headers


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def file_entry(path: str, data: bytes) -> dict[str, Any]:
    return {"path": path, "sha256": sha(data), "size": len(data)}


def question(number: int, text: str | None = None, answer: str = "", **fields: Any) -> dict:
    """A question as the kit parses it from clarifications.md."""
    body = {
        "number": number,
        "round": "Main",
        "text": text or f"Question {number}?",
        "why": f"Why {number}.",
        "multiple": False,
        "options": [{"letter": "A", "text": "Yes"}, {"letter": "B", "text": "No"}],
        "recommended": "A",
        "answer": answer,
        "followUpOf": [],
    }
    body.update(fields)
    return body


def upload_body(
    files: Iterable[dict[str, Any]] = (),
    questions: Iterable[dict[str, Any]] = (),
    branch: str = "feature/export",
    schema: str = "clarify",
    kit_version: str = "0.10.0",
) -> dict[str, Any]:
    return {
        "branch": branch,
        "schema": schema,
        "kitVersion": kit_version,
        "files": list(files),
        "questions": list(questions),
    }


async def upload(client, token: str, change: str, body: Any):
    return await client.post(
        f"/api/v1/changes/{change}/upload", json=body, headers=kit_headers(token)
    )


async def put_blob(client, token: str, sha256: str, content: Any):
    headers = kit_headers(token)
    headers["Content-Type"] = "application/octet-stream"
    return await client.put(f"/api/v1/blobs/{sha256}", content=content, headers=headers)


async def get_state(client, token: str, change: str):
    return await client.get(f"/api/v1/changes/{change}", headers=kit_headers(token))


async def get_pending(client, token: str):
    return await client.get("/api/v1/answers/pending", headers=kit_headers(token))


async def get_answers(client, token: str, change: str):
    return await client.get(
        f"/api/v1/changes/{change}/answers", params={"pending": "1"}, headers=kit_headers(token)
    )


async def post_pulled(client, token: str, change: str, items: Any):
    body = {"items": items} if isinstance(items, list) else items
    return await client.post(
        f"/api/v1/changes/{change}/answers/pulled", json=body, headers=kit_headers(token)
    )


async def post_archive(client, token: str, change: str):
    return await client.post(f"/api/v1/changes/{change}/archive", headers=kit_headers(token))


# --- client answers (the client API is built later: tests send through the shared rule) --


async def send_answer(
    db: AsyncSession,
    link: Link,
    number: int,
    letters: Iterable[str] = ("A",),
    other: str | None = None,
    note: str | None = None,
) -> ClientAnswer:
    """The client sends an answer on `link` (hub.client_answers.send_answer), committed."""
    answer = await client_answers.send_answer(db, link, number, list(letters), other, note)
    await db.commit()
    return answer


CHUNK = bytes(range(256)) * 4096  # 1 MiB


def big_body(size: int) -> tuple[str, AsyncIterator[bytes]]:
    """A body of `size` bytes streamed in 1 MiB chunks (never held whole) and its SHA-256."""
    digest = hashlib.sha256()
    full, rest = divmod(size, len(CHUNK))
    for _ in range(full):
        digest.update(CHUNK)
    digest.update(CHUNK[:rest])

    async def stream() -> AsyncIterator[bytes]:
        for _ in range(full):
            yield CHUNK
        if rest:
            yield CHUNK[:rest]

    return digest.hexdigest(), stream()


# --- read-back (fresh rows: the app wrote them in its own sessions) ---------------------


async def changes_of(db: AsyncSession, project_id: int) -> list[Change]:
    return list(
        (
            await db.scalars(
                select(Change)
                .where(Change.project_id == project_id)
                .order_by(Change.id)
                .execution_options(populate_existing=True)
            )
        ).all()
    )


async def files_of(db: AsyncSession, change_id: int) -> list[tuple[str, str, int]]:
    rows = await db.scalars(
        select(ChangeFile)
        .where(ChangeFile.change_id == change_id)
        .order_by(ChangeFile.path)
        .execution_options(populate_existing=True)
    )
    return [(f.path, f.sha256, f.size) for f in rows]


async def questions_of(db: AsyncSession, change_id: int, present: bool = True) -> list[Question]:
    rows = await db.scalars(
        select(Question)
        .where(Question.change_id == change_id, Question.present.is_(present))
        .order_by(Question.number)
        .execution_options(populate_existing=True)
    )
    return list(rows.all())


async def blobs_of(db: AsyncSession, project_id: int) -> list[Blob]:
    rows = await db.scalars(
        select(Blob)
        .where(Blob.project_id == project_id)
        .order_by(Blob.id)
        .execution_options(populate_existing=True)
    )
    return list(rows.all())


async def link_rows(db: AsyncSession, change_id: int) -> list[Link]:
    rows = await db.scalars(
        select(Link)
        .where(Link.change_id == change_id)
        .order_by(Link.id)
        .execution_options(populate_existing=True)
    )
    return list(rows.all())


async def open_link_questions(db: AsyncSession, link_id: int) -> list[int]:
    rows = await db.scalars(
        select(LinkQuestion.question_number)
        .where(LinkQuestion.link_id == link_id, LinkQuestion.open.is_(True))
        .order_by(LinkQuestion.question_number)
    )
    return list(rows.all())


async def question_row(db: AsyncSession, change_id: int, number: int) -> Question:
    row = await db.scalar(
        select(Question)
        .where(Question.change_id == change_id, Question.number == number)
        .execution_options(populate_existing=True)
    )
    assert row is not None
    return row
