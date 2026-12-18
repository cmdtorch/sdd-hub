"""Kit API: pending answers, answer ids, pulled marks and `synced` (kit-api spec)."""

from datetime import timedelta

import pytest

from hub import links_lifetime
from tests.kit.helpers import (
    get_answers,
    get_pending,
    link_rows,
    post_pulled,
    question,
    question_row,
    send_answer,
    upload,
    upload_body,
)

FORMATS = [
    {"letter": "A", "text": "CSV"},
    {"letter": "B", "text": "XLSX"},
    {"letter": "X", "text": "Other"},
]
Q3_TEXT = "Which formats does the export offer? (select all that apply)"


@pytest.fixture
async def lumen(factory):
    return await factory.project(name="Lumen CRM")


@pytest.fixture
async def other(factory):
    return await factory.project(name="Other Shop")


@pytest.fixture
async def add_export(factory, lumen):
    return await factory.change(
        project=lumen,
        name="add-export",
        questions=[
            {"number": 1},
            {"number": 2},
            {"number": 3, "text": Q3_TEXT, "multiple": True, "options": FORMATS},
            {"number": 4, "answer": "B"},
            {"number": 5},
            {"number": 7},
        ],
    )


@pytest.fixture
async def link(factory, add_export):
    return await factory.link(change=add_export, questions=[3, 4, 5, 7], name="Export formats")


async def pending_ids(client, token, change="add-export") -> dict[int, str]:
    answers = (await get_answers(client, token, change)).json()["answers"]
    return {a["question"]: a["answerId"] for a in answers}


# --- Pending answers ---------------------------------------------------------------------


# @scenario kit-api :: Pending answers of the project
async def test_pending_answers_of_the_project(client, db, lumen, link):
    answer = await send_answer(db, link, 3, ["A"])

    response = await get_pending(client, lumen.plain_token)

    assert response.status_code == 200
    assert response.json() == {
        "changes": [
            {"change": "add-export", "questions": [{"number": 3, "answerId": answer.answer_id}]}
        ]
    }
    assert answer.answer_id.startswith("a-") and len(answer.answer_id) == 14


async def test_pending_lists_changes_by_name_and_skips_drafts(client, db, factory, lumen, link):
    beta = await factory.change(project=lumen, name="beta", questions=2)
    beta_link = await factory.link(change=beta, questions=[1, 2])
    quiet = await factory.change(project=lumen, name="quiet", questions=1)
    await factory.link(change=quiet, questions=[1])
    await factory.draft(link, 4, ["B"])
    b2 = await send_answer(db, beta_link, 2, ["B"])
    b1 = await send_answer(db, beta_link, 1, ["A"])
    a5 = await send_answer(db, link, 5, ["A"])

    response = await get_pending(client, lumen.plain_token)

    assert response.json() == {
        "changes": [
            {"change": "add-export", "questions": [{"number": 5, "answerId": a5.answer_id}]},
            {
                "change": "beta",
                "questions": [
                    {"number": 1, "answerId": b1.answer_id},
                    {"number": 2, "answerId": b2.answer_id},
                ],
            },
        ]
    }


# @scenario kit-api :: No pending answers
async def test_no_pending_answers(client, db, lumen, link):
    answer = await send_answer(db, link, 3, ["A"])
    pulled = await post_pulled(
        client,
        lumen.plain_token,
        "add-export",
        [{"question": 3, "answerId": answer.answer_id, "synced": "A (client)"}],
    )
    assert pulled.status_code == 204

    response = await get_pending(client, lumen.plain_token)

    assert response.status_code == 200
    assert response.json() == {"changes": []}


async def test_no_answers_at_all(client, lumen, link):
    response = await get_pending(client, lumen.plain_token)

    assert response.json() == {"changes": []}


# @scenario kit-api :: Valid token selects its project
async def test_valid_token_selects_its_project_on_pending(client, db, factory, lumen, other, link):
    mine = await send_answer(db, link, 3, ["A"])
    theirs_change = await factory.change(project=other, name="add-export", questions=3)
    theirs_link = await factory.link(change=theirs_change, questions=[1])
    await send_answer(db, theirs_link, 1, ["B"])

    response = await get_pending(client, lumen.plain_token)

    assert response.status_code == 200
    assert response.json() == {
        "changes": [
            {"change": "add-export", "questions": [{"number": 3, "answerId": mine.answer_id}]}
        ]
    }


async def test_answers_on_a_closed_link_stay_pending(client, db, factory, lumen, link):
    answer = await send_answer(db, link, 3, ["A"])
    await factory.close_link(link)

    response = await get_pending(client, lumen.plain_token)

    assert response.json()["changes"][0]["questions"] == [
        {"number": 3, "answerId": answer.answer_id}
    ]


async def test_reading_pending_closes_expired_links(
    client, db, frozen_clock, lumen, add_export, link
):
    frozen_clock.advance(timedelta(days=7))

    await get_pending(client, lumen.plain_token)

    [row] = await link_rows(db, add_export.id)
    assert row.close_reason == "expired"


# --- Pending answers of one change --------------------------------------------------------


# @scenario kit-api :: Answer with Other and a note
async def test_answer_with_other_and_a_note(client, db, lumen, link):
    answer = await send_answer(db, link, 3, ["A", "X"], other="PDF", note="PDF for the accountant")

    response = await get_answers(client, lumen.plain_token, "add-export")

    assert response.status_code == 200
    assert response.json() == {
        "answers": [
            {
                "question": 3,
                "answerId": answer.answer_id,
                "choice": {"letters": ["A", "X"], "other": "PDF", "note": "PDF for the accountant"},
                "asked": {"text": Q3_TEXT, "options": FORMATS},
                "synced": "",
            }
        ]
    }


async def test_answer_without_other_or_note(client, db, lumen, link):
    await send_answer(db, link, 5, ["B"])

    [answer] = (await get_answers(client, lumen.plain_token, "add-export")).json()["answers"]

    assert answer["choice"] == {"letters": ["B"], "other": None, "note": None}


# @scenario kit-api :: Asked keeps the wording the client saw
async def test_asked_keeps_the_wording_the_client_saw(client, db, lumen, link):
    await send_answer(db, link, 3, ["A"])
    body = upload_body(
        questions=[question(3, "Which export formats do you need?", options=FORMATS[:2])]
    )
    assert (await upload(client, lumen.plain_token, "add-export", body)).status_code == 200

    [answer] = (await get_answers(client, lumen.plain_token, "add-export")).json()["answers"]

    assert answer["asked"] == {"text": Q3_TEXT, "options": FORMATS}


# @scenario kit-api :: Unknown change for answers
async def test_unknown_change_for_answers(client, factory, lumen, other, link):
    await factory.change(project=other, name="only-elsewhere")

    never = await get_answers(client, lumen.plain_token, "never-uploaded")
    of_other = await get_answers(client, lumen.plain_token, "only-elsewhere")

    assert never.status_code == 404
    assert of_other.status_code == 404


async def test_answers_of_one_change_only(client, db, factory, lumen, link):
    beta = await factory.change(project=lumen, name="beta", questions=1)
    beta_link = await factory.link(change=beta, questions=[1])
    await send_answer(db, beta_link, 1, ["A"])
    await factory.draft(link, 4, ["B"])

    response = await get_answers(client, lumen.plain_token, "add-export")

    assert response.json() == {"answers": []}


# --- A new answer id on every client edit -------------------------------------------------


# @scenario kit-api :: Edited answer gets a new id
async def test_edited_answer_gets_a_new_id(client, db, lumen, link):
    first = (await send_answer(db, link, 3, ["A"])).answer_id
    await post_pulled(
        client,
        lumen.plain_token,
        "add-export",
        [{"question": 3, "answerId": first, "synced": "A (client)"}],
    )
    assert await pending_ids(client, lumen.plain_token) == {}

    await send_answer(db, link, 3, ["B"])

    pending = (await get_pending(client, lumen.plain_token)).json()["changes"]
    [entry] = pending[0]["questions"]
    assert entry["number"] == 3
    assert entry["answerId"] != first
    assert entry["answerId"].startswith("a-")


async def test_every_edit_gets_another_id(client, db, lumen, link):
    ids = {
        (await send_answer(db, link, 3, letters)).answer_id
        for letters in (["A"], ["B"], ["A", "B"])
    }

    assert len(ids) == 3
    assert list((await pending_ids(client, lumen.plain_token)).values())[0] in ids


# --- Marking answers as pulled ------------------------------------------------------------


# @scenario kit-api :: Pulled answer leaves the pending lists
async def test_pulled_answer_leaves_the_pending_lists(client, db, lumen, add_export, link):
    a3 = await send_answer(db, link, 3, ["A", "X"], other="PDF")
    a5 = await send_answer(db, link, 5, ["A"])

    response = await post_pulled(
        client,
        lumen.plain_token,
        "add-export",
        [{"question": 3, "answerId": a3.answer_id, "synced": "A, X — PDF (client)"}],
    )

    assert response.status_code == 204
    assert response.content == b""
    assert await pending_ids(client, lumen.plain_token) == {5: a5.answer_id}
    pending = (await get_pending(client, lumen.plain_token)).json()
    assert pending == {
        "changes": [
            {"change": "add-export", "questions": [{"number": 5, "answerId": a5.answer_id}]}
        ]
    }
    assert (await question_row(db, add_export.id, 3)).synced == "A, X — PDF (client)"


# @scenario kit-api :: Pulled answer of a removed question
async def test_pulled_answer_of_a_removed_question(client, db, lumen, add_export, link):
    answer = await send_answer(db, link, 7, ["B"])
    body = upload_body(questions=[question(n) for n in (1, 2, 3, 4, 5)])
    assert (await upload(client, lumen.plain_token, "add-export", body)).status_code == 200
    assert await pending_ids(client, lumen.plain_token) == {7: answer.answer_id}

    response = await post_pulled(
        client,
        lumen.plain_token,
        "add-export",
        [{"question": 7, "answerId": answer.answer_id, "synced": "B (client)"}],
    )

    assert response.status_code == 204
    assert await pending_ids(client, lumen.plain_token) == {}
    assert (await get_pending(client, lumen.plain_token)).json() == {"changes": []}


# @scenario kit-api :: Stale answer id ignored
async def test_stale_answer_id_ignored(client, db, lumen, add_export, link):
    old = (await send_answer(db, link, 3, ["A"])).answer_id
    new = (await send_answer(db, link, 3, ["B"])).answer_id
    before = (await question_row(db, add_export.id, 3)).synced

    response = await post_pulled(
        client,
        lumen.plain_token,
        "add-export",
        [{"question": 3, "answerId": old, "synced": "A (client)"}],
    )

    assert response.status_code == 204
    assert await pending_ids(client, lumen.plain_token) == {3: new}
    assert (await question_row(db, add_export.id, 3)).synced == before


async def test_pulled_item_of_another_change_or_question_is_ignored(
    client, db, factory, lumen, add_export, link
):
    answer = await send_answer(db, link, 3, ["A"])
    await factory.change(project=lumen, name="beta", questions=3)

    other_change = await post_pulled(
        client,
        lumen.plain_token,
        "beta",
        [{"question": 3, "answerId": answer.answer_id, "synced": "A"}],
    )
    other_question = await post_pulled(
        client,
        lumen.plain_token,
        "add-export",
        [{"question": 4, "answerId": answer.answer_id, "synced": "A"}],
    )

    assert other_change.status_code == 204
    assert other_question.status_code == 204
    assert await pending_ids(client, lumen.plain_token) == {3: answer.answer_id}
    assert (await question_row(db, add_export.id, 4)).synced is None


async def test_pulled_of_an_unknown_change(client, lumen, link):
    response = await post_pulled(
        client,
        lumen.plain_token,
        "never-uploaded",
        [{"question": 3, "answerId": "a-000000000000", "synced": "A"}],
    )

    assert response.status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"items": "x"},
        {"items": [{"question": 3, "synced": "A"}]},
        {"items": [{"question": "three", "answerId": "a-1", "synced": "A"}]},
    ],
)
async def test_malformed_pulled_body(client, db, lumen, link, body):
    answer = await send_answer(db, link, 3, ["A"])

    response = await post_pulled(client, lumen.plain_token, "add-export", body)

    assert response.status_code == 400
    assert await pending_ids(client, lumen.plain_token) == {3: answer.answer_id}


# --- Synced value of a question -----------------------------------------------------------


# @scenario kit-api :: Synced set when the question goes on a link
async def test_synced_set_when_the_question_goes_on_a_link(client, db, factory, lumen, add_export):
    new_link = await factory.link(change=add_export, questions=[], name="Only Q4")
    await links_lifetime.put_questions_on_link(db, new_link, [4])
    await db.commit()
    await send_answer(db, new_link, 4, ["A"])

    [answer] = (await get_answers(client, lumen.plain_token, "add-export")).json()["answers"]

    assert answer["question"] == 4
    assert answer["synced"] == "B"


# @scenario kit-api :: Blank repository answer
async def test_blank_repository_answer(client, db, factory, lumen, add_export):
    new_link = await factory.link(change=add_export, questions=[], name="Only Q5")
    await links_lifetime.put_questions_on_link(db, new_link, [5])
    await db.commit()
    await send_answer(db, new_link, 5, ["A"])

    [answer] = (await get_answers(client, lumen.plain_token, "add-export")).json()["answers"]

    assert answer["question"] == 5
    assert answer["synced"] == ""
    assert (await question_row(db, add_export.id, 5)).synced == ""


async def test_pulled_synced_replaces_the_link_value(client, db, factory, lumen, add_export):
    new_link = await factory.link(change=add_export, questions=[], name="Only Q4")
    await links_lifetime.put_questions_on_link(db, new_link, [4])
    await db.commit()
    first = await send_answer(db, new_link, 4, ["A"])
    await post_pulled(
        client,
        lumen.plain_token,
        "add-export",
        [{"question": 4, "answerId": first.answer_id, "synced": "A (client)"}],
    )

    await send_answer(db, new_link, 4, ["B"])

    [answer] = (await get_answers(client, lumen.plain_token, "add-export")).json()["answers"]
    assert answer["synced"] == "A (client)"
