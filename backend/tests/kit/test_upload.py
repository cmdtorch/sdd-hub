"""Kit API: `POST /api/v1/changes/{change}/upload` (kit-api spec, Upload of a change)."""

from datetime import timedelta

import pytest

from hub.models import Blob
from tests.kit.helpers import (
    changes_of,
    file_entry,
    files_of,
    kit_headers,
    put_blob,
    question,
    questions_of,
    sha,
    upload,
    upload_body,
)

CLARIFICATIONS = b"# Clarifications\n" * 200
CHECKOUT_PNG = b"\x89PNG fake screenshot" * 50
PROPOSAL = b"# Proposal\n"
A_PDF = b"%PDF-1.7 fake"


@pytest.fixture
async def lumen(factory):
    return await factory.project(name="Lumen CRM")


@pytest.fixture
async def other(factory):
    return await factory.project(name="Other Shop")


# @scenario kit-api :: First upload creates the change
async def test_first_upload_creates_the_change(client, db, frozen_clock, lumen, other):
    files = [
        file_entry("clarifications.md", CLARIFICATIONS),
        file_entry("sources/ui/checkout.png", CHECKOUT_PNG),
    ]
    questions = [
        question(
            1,
            "Which formats does the export offer? (select all that apply)",
            multiple=True,
            options=[
                {"letter": "A", "text": "CSV"},
                {"letter": "B", "text": "XLSX"},
                {"letter": "X", "text": "Other"},
            ],
            recommended="A, B",
        ),
        question(2, "Who exports?", answer="B", why=None, recommended=None),
        question(3, "How often?", followUpOf=[1, 2], round="Technical"),
    ]

    response = await upload(
        client, lumen.plain_token, "add-export", upload_body(files, questions, "feature/export")
    )

    assert response.status_code == 200
    assert response.json() == {
        "url": "http://testserver/p/lumen-crm/changes/add-export",
        "missing": [sha(CLARIFICATIONS), sha(CHECKOUT_PNG)],
    }
    [change] = await changes_of(db, lumen.id)
    assert change.name == "add-export"
    assert change.branch == "feature/export"
    assert change.schema == "clarify"
    assert change.kit_version == "0.10.0"
    assert change.last_upload_at == frozen_clock.current
    assert change.archived_at is None
    assert await files_of(db, change.id) == [
        ("clarifications.md", sha(CLARIFICATIONS), len(CLARIFICATIONS)),
        ("sources/ui/checkout.png", sha(CHECKOUT_PNG), len(CHECKOUT_PNG)),
    ]
    stored = await questions_of(db, change.id)
    assert [
        (
            q.number,
            q.round,
            q.text,
            q.why,
            q.multiple,
            q.options,
            q.recommended,
            q.answer,
            q.follow_up_of,
        )
        for q in stored
    ] == [
        (
            1,
            "Main",
            "Which formats does the export offer? (select all that apply)",
            "Why 1.",
            True,
            [
                {"letter": "A", "text": "CSV"},
                {"letter": "B", "text": "XLSX"},
                {"letter": "X", "text": "Other"},
            ],
            "A, B",
            "",
            [],
        ),
        (
            2,
            "Main",
            "Who exports?",
            None,
            False,
            [{"letter": "A", "text": "Yes"}, {"letter": "B", "text": "No"}],
            None,
            "B",
            [],
        ),
        (
            3,
            "Technical",
            "How often?",
            "Why 3.",
            False,
            [{"letter": "A", "text": "Yes"}, {"letter": "B", "text": "No"}],
            "A",
            "",
            [1, 2],
        ),
    ]
    assert await changes_of(db, other.id) == []


async def test_change_name_is_a_url_encoded_path_segment(client, db, lumen):
    response = await client.post(
        "/api/v1/changes/add%20export%C3%A9/upload",
        json=upload_body(),
        headers=kit_headers(lumen.plain_token),
    )

    assert response.status_code == 200
    assert response.json()["url"] == "http://testserver/p/lumen-crm/changes/add%20export%C3%A9"
    assert [c.name for c in await changes_of(db, lumen.id)] == ["add exporté"]


# @scenario kit-api :: File list is replaced
async def test_file_list_is_replaced(client, db, lumen):
    first = upload_body([file_entry("proposal.md", PROPOSAL), file_entry("sources/a.pdf", A_PDF)])
    await upload(client, lumen.plain_token, "add-export", first)

    response = await upload(
        client, lumen.plain_token, "add-export", upload_body([file_entry("proposal.md", PROPOSAL)])
    )

    assert response.status_code == 200
    assert response.json()["missing"] == [sha(PROPOSAL)]
    [change] = await changes_of(db, lumen.id)
    assert await files_of(db, change.id) == [("proposal.md", sha(PROPOSAL), len(PROPOSAL))]


async def test_changed_contents_of_a_path_replace_its_hash(client, db, lumen):
    await upload(
        client, lumen.plain_token, "add-export", upload_body([file_entry("proposal.md", PROPOSAL)])
    )
    new = b"# Proposal v2\n"

    response = await upload(
        client, lumen.plain_token, "add-export", upload_body([file_entry("proposal.md", new)])
    )

    assert response.json()["missing"] == [sha(new)]
    [change] = await changes_of(db, lumen.id)
    assert await files_of(db, change.id) == [("proposal.md", sha(new), len(new))]


# @scenario kit-api :: Questions are replaced
async def test_questions_are_replaced(client, db, frozen_clock, lumen):
    first = [question(n) for n in range(1, 6)]
    await upload(client, lumen.plain_token, "add-export", upload_body(questions=first))
    frozen_clock.advance(timedelta(hours=2))
    second = [question(1), question(2), question(3, "Which formats, now?"), question(4)]

    response = await upload(client, lumen.plain_token, "add-export", upload_body(questions=second))

    assert response.status_code == 200
    [change] = await changes_of(db, lumen.id)
    assert change.last_upload_at == frozen_clock.current
    assert [(q.number, q.text) for q in await questions_of(db, change.id)] == [
        (1, "Question 1?"),
        (2, "Question 2?"),
        (3, "Which formats, now?"),
        (4, "Question 4?"),
    ]
    assert [q.number for q in await questions_of(db, change.id, present=False)] == [5]


async def test_dropped_question_comes_back_when_listed_again(client, db, lumen):
    await upload(client, lumen.plain_token, "c", upload_body(questions=[question(1), question(2)]))
    await upload(client, lumen.plain_token, "c", upload_body(questions=[question(1)]))

    await upload(
        client, lumen.plain_token, "c", upload_body(questions=[question(1), question(2, "Back?")])
    )

    [change] = await changes_of(db, lumen.id)
    assert [(q.number, q.text) for q in await questions_of(db, change.id)] == [
        (1, "Question 1?"),
        (2, "Back?"),
    ]
    assert await questions_of(db, change.id, present=False) == []


async def test_upload_keeps_the_synced_value_of_a_question(client, db, factory, lumen):
    change = await factory.change(
        project=lumen, name="add-export", questions=[{"number": 3, "synced": "A"}]
    )

    await upload(
        client, lumen.plain_token, "add-export", upload_body(questions=[question(3, answer="B")])
    )

    [q] = await questions_of(db, change.id)
    assert (q.answer, q.synced) == ("B", "A")


# @scenario kit-api :: Files already held are not requested
async def test_files_already_held_are_not_requested(client, db, lumen):
    await upload(
        client,
        lumen.plain_token,
        "first",
        upload_body([file_entry("a/checkout.png", CHECKOUT_PNG)]),
    )
    stored = await put_blob(client, lumen.plain_token, sha(CHECKOUT_PNG), CHECKOUT_PNG)
    assert stored.status_code == 204

    response = await upload(
        client,
        lumen.plain_token,
        "second",
        upload_body(
            [file_entry("sources/checkout.png", CHECKOUT_PNG), file_entry("proposal.md", PROPOSAL)]
        ),
    )

    assert response.status_code == 200
    assert response.json()["missing"] == [sha(PROPOSAL)]


async def test_listed_but_not_stored_file_stays_missing(client, db, lumen):
    await upload(
        client, lumen.plain_token, "first", upload_body([file_entry("a.png", CHECKOUT_PNG)])
    )

    response = await upload(
        client, lumen.plain_token, "second", upload_body([file_entry("b.png", CHECKOUT_PNG)])
    )

    assert response.json()["missing"] == [sha(CHECKOUT_PNG)]


async def test_same_contents_listed_twice_are_requested_once(client, lumen):
    response = await upload(
        client,
        lumen.plain_token,
        "add-export",
        upload_body([file_entry("a.md", PROPOSAL), file_entry("copy/a.md", PROPOSAL)]),
    )

    assert response.json()["missing"] == [sha(PROPOSAL)]


# @scenario kit-api :: Files of another project are requested
async def test_files_of_another_project_are_requested(client, db, lumen, other):
    await upload(
        client, other.plain_token, "theirs", upload_body([file_entry("x.png", CHECKOUT_PNG)])
    )
    assert (
        await put_blob(client, other.plain_token, sha(CHECKOUT_PNG), CHECKOUT_PNG)
    ).status_code == 204

    response = await upload(
        client, lumen.plain_token, "add-export", upload_body([file_entry("x.png", CHECKOUT_PNG)])
    )

    assert response.status_code == 200
    assert response.json()["missing"] == [sha(CHECKOUT_PNG)]
    blobs = (await db.execute(Blob.__table__.select())).all()
    assert [(b.project_id, b.sha256) for b in blobs] == [(other.id, sha(CHECKOUT_PNG))]


# @scenario kit-api :: Two branches update one change
async def test_two_branches_update_one_change(client, db, lumen):
    await upload(
        client,
        lumen.plain_token,
        "add-export",
        upload_body([file_entry("proposal.md", PROPOSAL)], branch="a"),
    )

    response = await upload(
        client,
        lumen.plain_token,
        "add-export",
        upload_body([file_entry("design.md", b"# Design\n")], branch="b"),
    )

    assert response.status_code == 200
    changes = await changes_of(db, lumen.id)
    assert [(c.name, c.branch) for c in changes] == [("add-export", "b")]
    assert await files_of(db, changes[0].id) == [("design.md", sha(b"# Design\n"), 9)]


async def test_upload_leaves_an_archived_change_archived(client, db, factory, frozen_clock, lumen):
    archived_at = frozen_clock.current - timedelta(days=1)
    await factory.change(project=lumen, name="add-export", archived_at=archived_at)

    response = await upload(
        client, lumen.plain_token, "add-export", upload_body([file_entry("notes.md", b"n")])
    )

    assert response.status_code == 200
    [change] = await changes_of(db, lumen.id)
    assert change.archived_at == archived_at
    assert await files_of(db, change.id) == [("notes.md", sha(b"n"), 1)]


MALFORMED = [
    pytest.param(b"{not json", id="not JSON"),
    pytest.param(b'{"branch": "b", "questions": []}', id="no files"),
    pytest.param(b'{"branch": "b", "files": []}', id="no questions"),
    pytest.param(b"[]", id="not an object"),
    pytest.param(b'{"files": {}, "questions": []}', id="files not a list"),
    pytest.param(b'{"files": [{"path": "a.md"}], "questions": []}', id="file without sha256"),
    pytest.param(
        b'{"files": [{"path": "a.md", "sha256": "xyz", "size": 1}], "questions": []}',
        id="sha256 not hex",
    ),
    pytest.param(b'{"files": [], "questions": [{"text": "No number?"}]}', id="question no number"),
    pytest.param(
        b'{"files": [], "questions": [{"number": 1, "text": "a"}, {"number": 1, "text": "b"}]}',
        id="duplicate question",
    ),
    pytest.param(
        b'{"files": [{"path": "a", "sha256": "' + b"a" * 64 + b'", "size": 1},'
        b' {"path": "a", "sha256": "' + b"b" * 64 + b'", "size": 1}], "questions": []}',
        id="duplicate path",
    ),
]


# @scenario kit-api :: Malformed upload body
@pytest.mark.parametrize("raw", MALFORMED)
async def test_malformed_upload_body(client, db, factory, frozen_clock, lumen, raw):
    before = frozen_clock.current - timedelta(days=1)
    await factory.change(
        project=lumen,
        name="add-export",
        branch="main",
        last_upload_at=before,
        questions=3,
        files=[("proposal.md", sha(PROPOSAL), len(PROPOSAL))],
    )
    headers = kit_headers(lumen.plain_token)
    headers["Content-Type"] = "application/json"

    response = await client.post("/api/v1/changes/add-export/upload", content=raw, headers=headers)

    assert response.status_code == 400
    assert isinstance(response.json()["error"], str)
    [change] = await changes_of(db, lumen.id)
    assert (change.branch, change.last_upload_at) == ("main", before)
    assert await files_of(db, change.id) == [("proposal.md", sha(PROPOSAL), len(PROPOSAL))]
    assert [q.number for q in await questions_of(db, change.id)] == [1, 2, 3]


# @scenario kit-api :: Malformed upload body
async def test_malformed_first_upload_creates_no_change(client, db, lumen):
    headers = kit_headers(lumen.plain_token)
    headers["Content-Type"] = "application/json"

    response = await client.post(
        "/api/v1/changes/new-one/upload", content=b'{"files": []}', headers=headers
    )

    assert response.status_code == 400
    assert await changes_of(db, lumen.id) == []
