"""Kit API: `PUT /api/v1/blobs/{sha256}` (kit-api spec, Blob upload)."""

from pathlib import Path

import pytest

from tests.kit.helpers import (
    big_body,
    blobs_of,
    file_entry,
    put_blob,
    sha,
    upload,
    upload_body,
)

LIMIT = 52_428_800
CLARIFICATIONS = (b"# Clarifications of add-export\n" * 200)[:4210]


@pytest.fixture
async def lumen(factory):
    return await factory.project(name="Lumen CRM")


@pytest.fixture
async def other(factory):
    return await factory.project(name="Other Shop")


def files_under(root: Path) -> list[Path]:
    return sorted(p for p in root.rglob("*") if p.is_file())


async def list_files(client, project, *entries, change="add-export"):
    response = await upload(client, project.plain_token, change, upload_body(list(entries)))
    assert response.status_code == 200
    return response.json()["missing"]


# @scenario kit-api :: Blob stored
async def test_blob_stored(client, db, blob_dir, lumen):
    assert len(CLARIFICATIONS) == 4210
    digest = sha(CLARIFICATIONS)
    entry = file_entry("clarifications.md", CLARIFICATIONS)
    assert await list_files(client, lumen, entry) == [digest]

    response = await put_blob(client, lumen.plain_token, digest, CLARIFICATIONS)

    assert response.status_code == 204
    assert response.content == b""
    path = blob_dir / str(lumen.id) / digest[:2] / digest
    assert path.read_bytes() == CLARIFICATIONS
    assert files_under(blob_dir) == [path]
    [blob] = await blobs_of(db, lumen.id)
    assert (blob.sha256, blob.size, blob.stored_path) == (digest, 4210, str(path))
    assert await list_files(client, lumen, entry) == []


async def test_blob_sent_again_is_accepted_once_stored(client, db, blob_dir, lumen):
    digest = sha(CLARIFICATIONS)
    await list_files(client, lumen, file_entry("clarifications.md", CLARIFICATIONS))
    await put_blob(client, lumen.plain_token, digest, CLARIFICATIONS)

    response = await put_blob(client, lumen.plain_token, digest, CLARIFICATIONS)

    assert response.status_code == 204
    assert len(await blobs_of(db, lumen.id)) == 1
    assert files_under(blob_dir) == [blob_dir / str(lumen.id) / digest[:2] / digest]


async def test_same_bytes_are_stored_per_project(client, db, blob_dir, lumen, other):
    digest = sha(CLARIFICATIONS)
    for project in (lumen, other):
        await list_files(client, project, file_entry("clarifications.md", CLARIFICATIONS))
        assert (
            await put_blob(client, project.plain_token, digest, CLARIFICATIONS)
        ).status_code == 204

    assert files_under(blob_dir) == sorted(
        blob_dir / str(p.id) / digest[:2] / digest for p in (lumen, other)
    )
    assert [b.sha256 for b in await blobs_of(db, lumen.id)] == [digest]
    assert [b.sha256 for b in await blobs_of(db, other.id)] == [digest]


# @scenario kit-api :: Blob too large
async def test_blob_too_large(client, db, blob_dir, lumen):
    digest, body = big_body(LIMIT + 1)
    entry = {"path": "sources/video.bin", "sha256": digest, "size": LIMIT + 1}
    assert await list_files(client, lumen, entry) == [digest]

    response = await put_blob(client, lumen.plain_token, digest, body)

    assert response.status_code == 413
    assert files_under(blob_dir) == []
    assert await blobs_of(db, lumen.id) == []
    assert await list_files(client, lumen, entry) == [digest]


async def test_blob_declared_too_large_is_refused_before_reading(client, db, blob_dir, lumen):
    digest = "b" * 64
    await list_files(client, lumen, {"path": "big.bin", "sha256": digest, "size": LIMIT + 1})

    response = await client.put(
        f"/api/v1/blobs/{digest}",
        content=b"x",
        headers={
            "Authorization": f"Bearer {lumen.plain_token}",
            "X-SDD-Hub-API": "1",
            "Content-Type": "application/octet-stream",
            "Content-Length": str(LIMIT + 1),
        },
    )

    assert response.status_code == 413
    assert files_under(blob_dir) == []
    assert await blobs_of(db, lumen.id) == []


# @scenario kit-api :: File of exactly 50 MB accepted
async def test_file_of_exactly_50_mb_accepted(client, db, blob_dir, lumen):
    digest, body = big_body(LIMIT)
    await list_files(client, lumen, {"path": "sources/video.bin", "sha256": digest, "size": LIMIT})

    response = await put_blob(client, lumen.plain_token, digest, body)

    assert response.status_code == 204
    path = blob_dir / str(lumen.id) / digest[:2] / digest
    assert path.stat().st_size == LIMIT
    assert [(b.sha256, b.size) for b in await blobs_of(db, lumen.id)] == [(digest, LIMIT)]


# @scenario kit-api :: Hash mismatch
async def test_hash_mismatch(client, db, blob_dir, lumen):
    digest = sha(CLARIFICATIONS)
    await list_files(client, lumen, file_entry("clarifications.md", CLARIFICATIONS))

    response = await put_blob(client, lumen.plain_token, digest, CLARIFICATIONS + b"tampered")

    assert response.status_code == 400
    assert response.json() == {"error": "The bytes do not hash to the SHA-256 in the path"}
    assert files_under(blob_dir) == []
    assert await blobs_of(db, lumen.id) == []
    assert await list_files(client, lumen, file_entry("clarifications.md", CLARIFICATIONS)) == [
        digest
    ]


# @scenario kit-api :: Unlisted blob refused
async def test_unlisted_blob_refused(client, db, blob_dir, lumen):
    await list_files(client, lumen, file_entry("proposal.md", b"# Proposal\n"))

    response = await put_blob(client, lumen.plain_token, sha(CLARIFICATIONS), CLARIFICATIONS)

    assert response.status_code == 400
    assert response.json() == {"error": "The SHA-256 is not listed by any change of the project"}
    assert files_under(blob_dir) == []
    assert await blobs_of(db, lumen.id) == []


# @scenario kit-api :: Unlisted blob refused
async def test_blob_listed_only_by_another_project_refused(client, db, blob_dir, lumen, other):
    await list_files(client, other, file_entry("clarifications.md", CLARIFICATIONS))

    response = await put_blob(client, lumen.plain_token, sha(CLARIFICATIONS), CLARIFICATIONS)

    assert response.status_code == 400
    assert files_under(blob_dir) == []
    assert await blobs_of(db, lumen.id) == []
    assert await blobs_of(db, other.id) == []


# @scenario kit-api :: Unlisted blob refused
async def test_blob_no_longer_listed_refused(client, db, blob_dir, lumen):
    await list_files(client, lumen, file_entry("clarifications.md", CLARIFICATIONS))
    await list_files(client, lumen)

    response = await put_blob(client, lumen.plain_token, sha(CLARIFICATIONS), CLARIFICATIONS)

    assert response.status_code == 400
    assert files_under(blob_dir) == []


@pytest.mark.parametrize("bad", ["abc", "A" * 64, "g" * 64, "a" * 65])
async def test_malformed_sha256_refused(client, db, blob_dir, lumen, bad):
    response = await put_blob(client, lumen.plain_token, bad, b"x")

    assert response.status_code == 400
    assert files_under(blob_dir) == []
