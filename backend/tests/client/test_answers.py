"""Answering through the client API (specs/client-answering: Kinds of answers, Draft on the
Hub, Review and send, Changes after the first send)."""

import httpx

from hub.main import create_app
from tests.changes.helpers import by_number as page_questions
from tests.changes.helpers import change_page
from tests.client.helpers import CHANGE, answer, by_number, link_page, send
from tests.kit.helpers import get_answers, get_pending, get_state, post_pulled


def _new_device() -> httpx.AsyncClient:
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=create_app()), base_url="http://testserver"
    )


async def _kit_answers(client, lumen) -> dict[int, dict]:
    response = await get_answers(client, lumen.plain_token, CHANGE)
    assert response.status_code == 200
    return {a["question"]: a for a in response.json()["answers"]}


# --- Kinds of answers ---------------------------------------------------------------------


# @scenario client-answering :: Other with text
async def test_other_with_text(client, link, lumen):
    response = await answer(client, link.token, 2, ["X"], other="Finance director")

    assert response.status_code == 200
    q2 = by_number(response.json())[2]
    assert q2["draft"] == {"letters": ["X"], "other": "Finance director", "note": None}
    assert q2["answered"] is True

    await send(client, link.token)
    sent = await _kit_answers(client, lumen)
    assert sent[2]["choice"] == {"letters": ["X"], "other": "Finance director", "note": None}


# @scenario client-answering :: Other without text
async def test_other_without_text_counts_as_unanswered(client, link, lumen):
    response = await answer(client, link.token, 2, ["X"], other="  ")

    assert response.status_code == 200
    page = response.json()
    q2 = by_number(page)[2]
    assert q2["draft"] == {"letters": ["X"], "other": None, "note": None}
    assert q2["answered"] is False
    assert q2["state"] == "unanswered"
    assert page["progress"]["answered"] == 0
    # Nothing counts, so nothing can be sent.
    refused = await send(client, link.token)
    assert refused.status_code == 422
    assert refused.json()["error"]["code"] == "nothing_to_send"
    assert await _kit_answers(client, lumen) == {}


# @scenario client-answering :: Note added
async def test_note_added(client, link, lumen):
    response = await answer(client, link.token, 1, ["A"], note="Only for paid invoices")

    assert by_number(response.json())[1]["draft"]["note"] == "Only for paid invoices"
    await send(client, link.token)
    page = (await link_page(client, link.token)).json()
    assert by_number(page)[1]["sent"]["note"] == "Only for paid invoices"
    sent = await _kit_answers(client, lumen)
    assert sent[1]["choice"] == {"letters": ["A"], "other": None, "note": "Only for paid invoices"}


async def test_unknown_letter_refused(client, link):
    response = await answer(client, link.token, 1, ["C"])

    assert response.status_code == 422
    assert response.json()["error"] == {
        "code": "invalid",
        "message": "Unknown option C",
        "field": "letters",
    }


async def test_two_letters_on_single_choice_refused(client, link):
    response = await answer(client, link.token, 1, ["A", "B"])

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid"
    assert response.json()["error"]["field"] == "letters"
    assert by_number((await link_page(client, link.token)).json())[1]["draft"] is None


async def test_question_not_on_the_link(client, link):
    response = await answer(client, link.token, 8, ["A"])

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


# --- Draft on the Hub ---------------------------------------------------------------------


# @scenario client-answering :: Draft on another device
async def test_draft_on_another_device(client, link):
    await answer(client, link.token, 1, ["B"], note="From the laptop")

    async with _new_device() as phone:
        page = (await link_page(phone, link.token)).json()

    assert by_number(page)[1]["draft"] == {
        "letters": ["B"],
        "other": None,
        "note": "From the laptop",
    }
    assert page["progress"]["answered"] == 1


# @scenario client-answering :: Draft invisible to the team
async def test_draft_invisible_to_the_team(client, browser, anna, link, lumen):
    await answer(client, link.token, 1, ["A"])

    as_anna = await browser(anna)
    q1 = page_questions((await change_page(as_anna, "lumen-crm", CHANGE)).json())[1]
    assert q1["clientAnswer"] is None
    assert q1["status"] == "awaiting_client"
    assert await _kit_answers(client, lumen) == {}
    assert (await get_pending(client, lumen.plain_token)).json() == {"changes": []}
    [state_link] = (await get_state(client, lumen.plain_token, CHANGE)).json()["links"]
    assert state_link["answered"] == []


# --- Review and send ----------------------------------------------------------------------


# @scenario client-answering :: Partial send
async def test_partial_send(client, browser, anna, link, lumen):
    for number, letters in ((1, ["A"]), (2, ["A", "B"]), (3, ["C"]), (4, ["B"]), (7, ["A"])):
        await answer(client, link.token, number, letters)

    response = await send(client, link.token)

    assert response.status_code == 200
    page = response.json()
    assert page["progress"]["sent"] == 5
    assert page["progress"]["total"] == 7
    assert page["link"]["sentOnce"] is True
    as_anna = await browser(anna)
    cards = page_questions((await change_page(as_anna, "lumen-crm", CHANGE)).json())
    assert {n: (cards[n]["clientAnswer"] or {}).get("letters") for n in range(1, 8)} == {
        1: ["A"],
        2: ["A", "B"],
        3: ["C"],
        4: ["B"],
        5: None,
        6: None,
        7: ["A"],
    }
    pending = (await get_pending(client, lumen.plain_token)).json()["changes"]
    assert [q["number"] for q in pending[0]["questions"]] == [1, 2, 3, 4, 7]
    assert pending[0]["change"] == CHANGE
    sent = await _kit_answers(client, lumen)
    assert sent[2]["asked"] == {
        "text": "Which formats does the export offer? (select all that apply)",
        "options": [
            {"letter": "A", "text": "CSV"},
            {"letter": "B", "text": "XLSX"},
            {"letter": "C", "text": "PDF"},
            {"letter": "X", "text": "Other"},
        ],
    }
    assert all(a["answerId"].startswith("a-") for a in sent.values())


# @scenario client-answering :: Send disabled without answers
async def test_send_refused_without_answers(client, link, lumen):
    page = (await link_page(client, link.token)).json()
    assert page["progress"]["answered"] == 0

    response = await send(client, link.token)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "nothing_to_send"
    assert await _kit_answers(client, lumen) == {}


# @scenario client-answering :: Partial send warning
async def test_partial_send_warning_counts(client, link):
    for number, letters in ((1, ["A"]), (2, ["A"]), (4, ["B"]), (5, ["A"]), (7, ["A"])):
        await answer(client, link.token, number, letters)

    progress = (await link_page(client, link.token)).json()["progress"]

    # Question 6 is unanswered, question 3 has an unconfirmed team answer.
    assert progress == {
        "total": 7,
        "answered": 5,
        "sent": 0,
        "unanswered": 1,
        "awaitingConfirmation": 1,
        "minutes": 7,
        "continueFrom": 3,
    }


# --- Changes after the first send ---------------------------------------------------------


async def _sent_c_on_question_3(client, link):
    await answer(client, link.token, 3, ["C"])
    await send(client, link.token)


# @scenario client-answering :: Edited answer reaches the team
async def test_edited_answer_reaches_the_team(client, browser, anna, link, lumen):
    await _sent_c_on_question_3(client, link)
    first = (await _kit_answers(client, lumen))[3]["answerId"]
    assert (
        await post_pulled(
            client,
            lumen.plain_token,
            CHANGE,
            [{"question": 3, "answerId": first, "synced": "C (client)"}],
        )
    ).status_code == 204
    assert await _kit_answers(client, lumen) == {}

    response = await answer(client, link.token, 3, ["A"])

    assert response.status_code == 200
    q3 = by_number(response.json())[3]
    assert q3["sent"]["letters"] == ["A"]
    assert q3["draft"] is None
    sent = await _kit_answers(client, lumen)
    assert sent[3]["choice"]["letters"] == ["A"]
    assert sent[3]["answerId"] != first
    as_anna = await browser(anna)
    card = page_questions((await change_page(as_anna, "lumen-crm", CHANGE)).json())[3]
    assert card["clientAnswer"]["letters"] == ["A"]


async def test_unchanged_resend_keeps_the_answer_id(client, link, lumen):
    await _sent_c_on_question_3(client, link)
    first = (await _kit_answers(client, lumen))[3]["answerId"]

    await answer(client, link.token, 3, ["C"])

    assert (await _kit_answers(client, lumen))[3]["answerId"] == first


# @scenario client-answering :: Sent answer cannot be emptied
async def test_sent_answer_cannot_be_emptied(client, browser, anna, link, lumen):
    await _sent_c_on_question_3(client, link)
    first = (await _kit_answers(client, lumen))[3]

    response = await answer(client, link.token, 3, [])

    assert response.status_code == 422
    assert response.json()["error"] == {
        "code": "answer_required",
        "message": "A sent answer can be changed but not removed",
        "field": "letters",
    }
    assert (await _kit_answers(client, lumen))[3] == first
    q3 = by_number((await link_page(client, link.token)).json())[3]
    assert q3["sent"]["letters"] == ["C"]
    as_anna = await browser(anna)
    card = page_questions((await change_page(as_anna, "lumen-crm", CHANGE)).json())[3]
    assert card["clientAnswer"]["letters"] == ["C"]


async def test_sent_other_answer_cannot_lose_its_text(client, link, lumen):
    await answer(client, link.token, 2, ["X"], other="TXT")
    await send(client, link.token)

    response = await answer(client, link.token, 2, ["X"], other="")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "answer_required"
    assert (await _kit_answers(client, lumen))[2]["choice"]["other"] == "TXT"


# @scenario client-answering :: Remaining question answered later
async def test_remaining_question_answered_later(client, link, lumen):
    for number, letters in ((1, ["A"]), (2, ["A"]), (3, ["C"]), (4, ["B"]), (7, ["A"])):
        await answer(client, link.token, number, letters)
    await send(client, link.token)

    response = await answer(client, link.token, 6, ["B"])

    assert response.status_code == 200
    page = response.json()
    assert page["progress"]["sent"] == 6
    assert by_number(page)[6]["state"] == "sent"
    sent = await _kit_answers(client, lumen)
    assert sent[6]["choice"]["letters"] == ["B"]
    assert sorted(sent) == [1, 2, 3, 4, 6, 7]


async def test_client_api_needs_no_session_or_csrf(client, link):
    # The link token is the credential: no cookie is given or needed.
    response = await answer(client, link.token, 1, ["A"])

    assert response.status_code == 200
    assert response.headers.get_list("set-cookie") == []
    assert dict(client.cookies) == {}
