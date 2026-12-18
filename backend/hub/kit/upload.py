"""`POST /api/v1/changes/{change}/upload`: create or replace a change's files and questions."""

import json
from urllib.parse import quote

from pydantic import ValidationError
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock, links_lifetime
from hub.kit.errors import bad_request
from hub.kit.schemas import UploadIn
from hub.models import Blob, Change, ChangeFile, Project, Question
from hub.settings import get_settings

MAX_CHANGE_NAME = 200
TASKS_FILE = "tasks.md"  # at the top of the change folder: the change moves on to code


def change_url(project: Project, change_name: str) -> str:
    """The address of the change page on the Hub website."""
    base = get_settings().hub_base_url.rstrip("/")
    return f"{base}/p/{quote(project.slug, safe='')}/changes/{quote(change_name, safe='')}"


def parse_upload(raw: bytes) -> UploadIn:
    try:
        data = json.loads(raw)
    except ValueError as exc:
        raise bad_request("The upload body is not valid JSON") from exc
    try:
        return UploadIn.model_validate(data)
    except ValidationError as exc:
        first = exc.errors()[0]
        where = ".".join(str(p) for p in first["loc"]) or "body"
        raise bad_request(f"Malformed upload body: {where}: {first['msg']}") from exc


async def upload_change(
    session: AsyncSession, project: Project, name: str, raw: bytes
) -> dict[str, object]:
    if not name or len(name) > MAX_CHANGE_NAME:
        raise bad_request(f"The change name must be 1 to {MAX_CHANGE_NAME} characters")
    body = parse_upload(raw)
    now = clock.now()

    await session.execute(
        insert(Change)
        .values(project_id=project.id, name=name, created_at=now)
        .on_conflict_do_nothing(index_elements=[Change.project_id, Change.name])
    )
    change = await session.scalar(
        select(Change)
        .where(Change.project_id == project.id, Change.name == name)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    assert change is not None
    change.branch = body.branch
    change.schema = body.schema_name
    change.kit_version = body.kit_version
    change.last_upload_at = now

    await session.execute(delete(ChangeFile).where(ChangeFile.change_id == change.id))
    session.add_all(
        ChangeFile(change_id=change.id, path=f.path, sha256=f.sha256, size=f.size)
        for f in body.files
    )

    if change.coding_started_at is None and any(f.path == TASKS_FILE for f in body.files):
        change.coding_started_at = now
        await links_lifetime.close_open_links(session, change.id, "coding")

    existing = {
        q.number: q
        for q in await session.scalars(select(Question).where(Question.change_id == change.id))
    }
    listed = set()
    for q in body.questions:
        listed.add(q.number)
        row = existing.get(q.number)
        if row is None:
            row = Question(change_id=change.id, number=q.number)
            session.add(row)
        row.round = q.round
        row.text = q.text
        row.why = q.why
        row.multiple = q.multiple
        row.options = [o.model_dump() for o in q.options]
        row.recommended = q.recommended
        row.answer = q.answer
        row.follow_up_of = list(q.follow_up_of)
        row.present = True
    for number, row in existing.items():
        if number not in listed:
            row.present = False

    shas = list(dict.fromkeys(f.sha256 for f in body.files))
    held = set()
    if shas:
        held = set(
            await session.scalars(
                select(Blob.sha256).where(Blob.project_id == project.id, Blob.sha256.in_(shas))
            )
        )
    await session.commit()
    return {"url": change_url(project, name), "missing": [s for s in shas if s not in held]}
