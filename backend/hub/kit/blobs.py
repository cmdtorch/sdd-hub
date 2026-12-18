"""`PUT /api/v1/blobs/{sha256}`: store the raw bytes of a listed file."""

import re
from collections.abc import AsyncIterator

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from hub.kit import blob_store
from hub.kit.errors import bad_request, too_large
from hub.models import Blob, Change, ChangeFile, Project
from hub.settings import get_settings

_SHA256 = re.compile(r"[0-9a-f]{64}")


async def store_blob(
    session: AsyncSession,
    project: Project,
    sha256: str,
    content_length: str | None,
    chunks: AsyncIterator[bytes],
) -> None:
    limit = blob_store.MAX_BLOB_SIZE
    if not _SHA256.fullmatch(sha256):
        raise bad_request("The SHA-256 must be 64 lower-case hex characters")
    listed = await session.scalar(
        select(ChangeFile.id)
        .join(Change, Change.id == ChangeFile.change_id)
        .where(Change.project_id == project.id, ChangeFile.sha256 == sha256)
        .limit(1)
    )
    if listed is None:
        raise bad_request("The SHA-256 is not listed by any change of the project")
    project_id = project.id
    # Release the connection while the body streams in.
    await session.commit()

    if content_length is not None and content_length.strip().isdigit():
        if int(content_length) > limit:
            raise too_large(limit)
    try:
        path, size = await blob_store.receive(
            get_settings().blob_dir, project_id, sha256, chunks, limit
        )
    except blob_store.BlobTooLarge as exc:
        raise too_large(limit) from exc
    except blob_store.BlobHashMismatch as exc:
        raise bad_request("The bytes do not hash to the SHA-256 in the path") from exc

    await session.execute(
        insert(Blob)
        .values(project_id=project_id, sha256=sha256, size=size, stored_path=str(path))
        .on_conflict_do_nothing(index_elements=[Blob.project_id, Blob.sha256])
    )
    await session.commit()
