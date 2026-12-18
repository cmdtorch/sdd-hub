"""The link follows the latest upload (specs/client-answering: Latest wording)."""

from tests.changes.helpers import by_number as page_questions
from tests.changes.helpers import change_page
from tests.client.helpers import (
    CHANGE,
    answer,
    by_number,
    link_page,
    questions,
    send,
    upload_change,
)
from tests.kit.helpers import get_answers

MULTIPLE_Q2 = {
    "text": "Which formats does the export offer?",
    "multiple": False,
}


async def _kit_answers(client, lumen) -> dict[int, dict]:
    return {
        a["question"]: a
        for a in (await get_answers(client, lumen.plain_token, CHANGE)).json()["answers"]
    }


# @scenario client-answering :: Wording updated
async def test_wording_updated(client, link, lumen):
    await answer(client, link.token, 2, ["A", "B"])

    await upload_change(
        client,
        lumen.plain_token,
        questions(
            q2={"text": "Which file formats should the export offer? (select all that apply)"}
        ),
    )

    q2 = by_number((await link_page(client, link.token)).json())[2]
    assert q2["text"] == "Which file formats should the export offer?"
    assert q2["draft"] == {"letters": ["A", "B"], "other": None, "note": None}


async def test_wording_updated_keeps_a_sent_answer(client, link, lumen):
    await answer(client, link.token, 2, ["A", "B"])
    await send(client, link.token)

    await upload_change(
        client,
        lumen.plain_token,
        questions(q2={"text": "Which file formats? (select all that apply)"}),
    )

    q2 = by_number((await link_page(client, link.token)).json())[2]
    assert q2["text"] == "Which file formats?"
    assert q2["sent"]["letters"] == ["A", "B"]
    # The kit still sees the wording the client answered.
    assert (await _kit_answers(client, lumen))[2]["asked"]["text"] == (
        "Which formats does the export offer? (select all that apply)"
    )


# @scenario client-answering :: Question removed
async def test_question_removed(client, link, lumen):
    await upload_change(client, lumen.plain_token, questions(q7=None))

    page = (await link_page(client, link.token)).json()

    assert [q["number"] for q in page["questions"]] == [1, 2, 3, 4, 5, 6]
    assert page["progress"]["total"] == 6
    assert page["progress"]["minutes"] == 6
    response = await answer(client, link.token, 7, ["A"])
    assert response.status_code == 404


# @scenario client-answering :: Question switches to single choice
async def test_question_switches_to_single_choice(client, link, lumen):
    await answer(client, link.token, 2, ["A", "B"])

    await upload_change(client, lumen.plain_token, questions(q2=MULTIPLE_Q2))

    page = (await link_page(client, link.token)).json()
    q2 = by_number(page)[2]
    assert q2["multiple"] is False
    assert q2["draft"] is None
    assert q2["answered"] is False
    assert page["progress"]["answered"] == 0


# @scenario client-answering :: Sent answer of a removed question stays for the kit
async def test_sent_answer_of_a_removed_question_stays_for_the_kit(client, link, lumen):
    await answer(client, link.token, 7, ["B"])
    await send(client, link.token)

    await upload_change(client, lumen.plain_token, questions(q7=None))

    sent = await _kit_answers(client, lumen)
    assert sent[7]["choice"]["letters"] == ["B"]
    assert [q["number"] for q in (await link_page(client, link.token)).json()["questions"]] == [
        1,
        2,
        3,
        4,
        5,
        6,
    ]


# @scenario client-answering :: Removed option leaves the draft
async def test_removed_option_leaves_the_draft(client, link, lumen):
    await answer(client, link.token, 2, ["A", "C"])
    await answer(client, link.token, 3, ["C"])
    without_c = [
        {"letter": "A", "text": "CSV"},
        {"letter": "B", "text": "XLSX"},
        {"letter": "X", "text": "Other"},
    ]

    await upload_change(
        client,
        lumen.plain_token,
        questions(
            q2={"options": without_c},
            q3={"options": [{"letter": "A", "text": "Yes"}, {"letter": "B", "text": "No"}]},
        ),
    )

    page = (await link_page(client, link.token)).json()
    q = by_number(page)
    assert q[2]["draft"] == {"letters": ["A"], "other": None, "note": None}
    assert q[2]["answered"] is True
    assert q[3]["draft"] is None
    assert q[3]["answered"] is False
    assert page["progress"]["answered"] == 1


# @scenario client-answering :: Sent answer kept when its option is removed
async def test_sent_answer_kept_when_its_option_is_removed(client, browser, anna, link, lumen):
    await answer(client, link.token, 2, ["C"])
    await send(client, link.token)

    await upload_change(
        client,
        lumen.plain_token,
        questions(
            q2={"options": [{"letter": "A", "text": "CSV"}, {"letter": "B", "text": "XLSX"}]}
        ),
    )

    as_anna = await browser(anna)
    card = page_questions((await change_page(as_anna, "lumen-crm", CHANGE)).json())[2]
    assert card["clientAnswer"]["letters"] == ["C"]
    assert by_number((await link_page(client, link.token)).json())[2]["sent"]["letters"] == ["C"]
    assert (await _kit_answers(client, lumen))[2]["choice"]["letters"] == ["C"]
