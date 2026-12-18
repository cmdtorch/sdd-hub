"""The link page payload (specs/client-answering: Link page, Question card data, Team answer
to confirm)."""

from tests.client.helpers import LINK_NAME, answer, by_number, link_page, send


# @scenario client-answering :: Link page before sending
async def test_link_page_before_sending(client, factory, link):
    await factory.draft(link, 1, ["A"])

    response = await link_page(client, link.token)

    assert response.status_code == 200
    page = response.json()
    assert page["project"] == {"name": "Lumen CRM"}
    assert page["link"] == {
        "name": LINK_NAME,
        "status": "open",
        "author": {"name": "Anna Petrova"},
        "createdAt": "2026-12-12T10:00:00+00:00",
        "expiresAt": "2026-12-19T10:00:00+00:00",
        "closedAt": None,
        "closeReason": None,
        "closedBy": None,
        "sentOnce": False,
    }
    assert page["progress"] == {
        "total": 7,
        "answered": 1,
        "sent": 0,
        "unanswered": 4,
        "awaitingConfirmation": 2,
        "minutes": 7,
        "continueFrom": 2,
    }
    assert [q["number"] for q in page["questions"]] == [1, 2, 3, 4, 5, 6, 7]
    assert [q["position"] for q in page["questions"]] == [1, 2, 3, 4, 5, 6, 7]
    states = {q["number"]: q["state"] for q in page["questions"]}
    assert states == {
        1: "answered",
        2: "unanswered",
        3: "awaiting_confirmation",
        4: "unanswered",
        5: "awaiting_confirmation",
        6: "unanswered",
        7: "unanswered",
    }
    assert by_number(page)[1]["draft"] == {"letters": ["A"], "other": None, "note": None}
    assert [m["name"] for m in page["materials"]] == [
        "Export mockup.pdf",
        "1C settings.png",
        "Roles.md",
    ]


# @scenario client-answering :: Continue from the first unanswered question
async def test_continue_from_the_first_unanswered_question(client, factory, link):
    await factory.draft(link, 1, ["A"])
    await factory.draft(link, 2, ["B"])

    page = (await link_page(client, link.token)).json()

    assert page["progress"]["continueFrom"] == 3
    assert page["progress"]["answered"] == 2


# @scenario client-answering :: Link page after sending
async def test_link_page_after_sending(client, link):
    for number, letters in ((1, ["A"]), (2, ["A", "B"]), (3, ["C"]), (4, ["B"]), (7, ["A"])):
        assert (await answer(client, link.token, number, letters)).status_code == 200
    assert (await send(client, link.token)).status_code == 200

    page = (await link_page(client, link.token)).json()

    assert page["link"]["sentOnce"] is True
    assert page["progress"]["sent"] == 5
    assert page["progress"]["total"] == 7
    assert page["progress"]["total"] - page["progress"]["sent"] == 2
    assert page["progress"]["continueFrom"] == 5
    assert {q["number"]: q["state"] for q in page["questions"]} == {
        1: "sent",
        2: "sent",
        3: "sent",
        4: "sent",
        5: "awaiting_confirmation",
        6: "unanswered",
        7: "sent",
    }


async def test_question_card_data(client, link):
    page = (await link_page(client, link.token)).json()
    q = by_number(page)

    assert q[2]["text"] == "Which formats does the export offer?"
    assert q[2]["why"] == "The export screen lists one button per format."
    assert q[2]["multiple"] is True
    assert q[2]["roundKind"] == "general"
    assert [o["letter"] for o in q[2]["options"]] == ["A", "B", "C", "X"]
    assert q[4]["roundKind"] == "clarification"
    assert q[7]["roundKind"] == "technical"
    assert q[1]["multiple"] is False
    assert q[1]["why"] is None


# @scenario client-answering :: Team answer preselected
async def test_team_answer_preselected(client, link):
    page = (await link_page(client, link.token)).json()
    q3 = by_number(page)[3]

    assert q3["teamAnswer"] == {"text": "C", "letters": ["C"], "other": None}
    assert q3["state"] == "awaiting_confirmation"
    assert q3["draft"] is None


# @scenario client-answering :: Team answer with Other text
async def test_team_answer_with_other_text(client, link):
    q5 = by_number((await link_page(client, link.token)).json())[5]

    assert q5["teamAnswer"] == {
        "text": "A, X — finance director",
        "letters": ["A", "X"],
        "other": "finance director",
    }


# @scenario client-answering :: Team answer without letters
async def test_team_answer_without_letters(client, link):
    q6 = by_number((await link_page(client, link.token)).json())[6]

    assert q6["teamAnswer"] == {"text": "depends on the accountant", "letters": [], "other": None}
    assert q6["state"] == "unanswered"


# @scenario client-answering :: Recommendation hidden
async def test_recommendation_hidden(client, link):
    response = await link_page(client, link.token)
    q4 = by_number(response.json())[4]

    assert q4["teamAnswer"] is None
    assert q4["draft"] is None
    assert q4["options"] == [{"letter": "A", "text": "Yes"}, {"letter": "B", "text": "No"}]
    assert "recommended" not in q4
    assert "recommend" not in response.text.lower()


# @scenario client-answering :: Confirming the team answer
async def test_confirming_the_team_answer(client, link, lumen):
    response = await answer(client, link.token, 3, ["C"])

    assert response.status_code == 200
    q3 = by_number(response.json())[3]
    assert q3["draft"] == {"letters": ["C"], "other": None, "note": None}
    assert q3["answered"] is True
    assert q3["state"] == "answered"
    assert response.json()["progress"]["answered"] == 1


# @scenario client-answering :: Unconfirmed team answer does not count
async def test_unconfirmed_team_answer_does_not_count(client, link, lumen):
    from tests.client.helpers import CHANGE
    from tests.kit.helpers import get_answers

    await answer(client, link.token, 1, ["A"])

    page = (await send(client, link.token)).json()

    assert by_number(page)[3]["answered"] is False
    assert by_number(page)[3]["sent"] is None
    assert page["progress"]["sent"] == 1
    sent = (await get_answers(client, lumen.plain_token, CHANGE)).json()["answers"]
    assert [a["question"] for a in sent] == [1]
