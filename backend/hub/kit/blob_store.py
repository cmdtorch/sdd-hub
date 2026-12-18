"""File bodies on the server's disk: `<BLOB_DIR>/<project>/<sha256[:2]>/<sha256>`.

The one small interface the rest of the Hub uses, so an object store can replace it later.
"""

import hashlib
import os
import tempfile
from collections.abc import AsyncIterator
from pathlib import Path

import anyio

MAX_BLOB_SIZE = 52_428_800  # 50 MB


class BlobTooLarge(Exception):
    pass


class BlobHashMismatch(Exception):
    pass


def blob_path(root: Path, project_id: int, sha256: str) -> Path:
    return Path(root) / str(project_id) / sha256[:2] / sha256


async def receive(
    root: Path,
    project_id: int,
    sha256: str,
    chunks: AsyncIterator[bytes],
    limit: int = MAX_BLOB_SIZE,
) -> tuple[Path, int]:
    """Stream `chunks` to a temporary file while hashing; keep it only when it is at most
    `limit` bytes and hashes to `sha256`. Returns the stored path and size."""
    incoming = Path(root) / ".incoming"
    incoming.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=incoming, prefix=sha256[:8] + "-")
    tmp = Path(tmp_name)
    digest = hashlib.sha256()
    size = 0
    try:
        with os.fdopen(fd, "wb") as out:
            async for chunk in chunks:
                if not chunk:
                    continue
                size += len(chunk)
                if size > limit:
                    raise BlobTooLarge()
                digest.update(chunk)
                await anyio.to_thread.run_sync(out.write, chunk)
        if digest.hexdigest() != sha256:
            raise BlobHashMismatch()
        target = blob_path(root, project_id, sha256)
        target.parent.mkdir(parents=True, exist_ok=True)
        os.replace(tmp, target)
        return target, size
    finally:
        tmp.unlink(missing_ok=True)
