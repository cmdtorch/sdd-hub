"""A change page: summary, question cards and the question filter
(specs/change-tracking: Change page summary, Question cards, Question filter)."""

from datetime import UTC, datetime, timedelta

import pytest

from tests.changes.helpers import by_number, change_page, lumen
from tests.kit.helpers import send_answer

FORMATS = [
    {"letter": "A", "text": "PDF — ready documents for printing"},
    {"letter": "B", "text": "Excel (XLSX)"},
    {"letter": "C", "text": "CSV — file for 1C"},
    {"letter": "X", "text": "Other"},
]
RATES = [
    {"letter": "A", "text": "In the original currency"},
    {"letter": "B", "text": "Convert at the rate of the invoice date"},
    {"letter": "C", "text": "Both amounts"},
]
NOTE = "If the invoice is paid, use the payment date rate"


async def _summary_change(db, factory, project, frozen_clock):
    """The change of "Summary counts": 11 questions; 1–6 with a client answer, 7 with only a
    repository answer and on an open link, 8 without any answer on an open link, 9–11
    without any answer on no link."""
    questions = [{"number": n} for n in range(1, 12)]
    questions[0] = {
        "number": 1,
        "text": "Which accounting format is the export for?",
        "why": "1C needs its own format.",
        "options": FORMATS,
        "recommended": "C",
    }
    questions[4] = {"number": 5, "round": "Technical", "options": RATES, "recommended": "B"}
    questions[6] = {"number": 7, "answer": "A — from the repository"}
    change = await factory.change(
        project, "add-invoice-export", branch="feature/invoice-export", questions=questions
    )
    first = await factory.link(change, questions=[1, 2, 3, 4, 5, 6], name="First round")
    frozen_clock.set(datetime(2026, 12, 12, 15, 10, tzinfo=UTC))
    await send_answer(db, first, 1, ["C"])
    for n in (2, 3, 4, 6):
        await send_answer(db, first, n, ["A"])
    await send_answer(db, first, 5, ["B"], note=NOTE)
    await factory.close_link(first)
    details = await factory.link(change, questions=[7, 8], name="Invoice export: details")
    return change, first, details


@pytest.fixture
async def summary(db, factory, oleg, billing, frozen_clock):
    project = await lumen(factory, oleg, [billing])
    return await _summary_change(db, factory, project, frozen_clock)


# @scenario change-tracking :: Summary counts
async def test_summary_counts(browser, anna, summary, frozen_clock):
    change, _, _ = summary

    response = await change_page(await browser(anna), "lumen-crm", "add-invoice-export")

    assert response.status_code == 200
    page = response.json()
    assert page["counters"] == {"total": 11, "answered": 7, "unanswered": 4, "awaitingClient": 2}
    head = page["change"]
    assert head["name"] == "add-invoice-export"
    assert head["status"] == "active"
    assert head["branch"] == "feature/invoice-export"
    assert head["lastUploadAt"] == change.last_upload_at.isoformat()
    assert head["canCreateLinks"] is True


# @scenario change-tracking :: Client answer shown
async def test_client_answer_shown(browser, anna, summary):
    _, first, _ = summary

    page = (await change_page(await browser(anna), "lumen-crm", "add-invoice-export")).json()

    q1 = by_number(page)[1]
    assert q1["status"] == "answered_by_client"
    assert q1["clientAnswer"] == {
        "letters": ["C"],
        "other": None,
        "note": None,
        "sentAt": "2026-12-12T15:10:00+00:00",
        "link": {"id": str(first.id), "name": "First round"},
    }
    marks = {o["letter"]: o["marks"] for o in q1["options"]}
    assert marks == {"A": [], "B": [], "C": ["recommended", "client"], "X": []}
    assert q1["options"][2]["text"] == "CSV — file for 1C"
    assert q1["text"] == "Which accounting format is the export for?"
    assert q1["why"] == "1C needs its own format."
    assert q1["repositoryAnswer"] is None


# @scenario change-tracking :: Client note shown
async def test_client_note_shown(browser, anna, summary):
    page = (await change_page(await browser(anna), "lumen-crm", "add-invoice-export")).json()

    q5 = by_number(page)[5]
    assert q5["clientAnswer"]["letters"] == ["B"]
    assert q5["clientAnswer"]["note"] == NOTE
    assert q5["round"] == "Technical"


# @scenario change-tracking :: Statuses of questions
async def test_statuses_of_questions(db, browser, factory, anna, oleg, billing):
    project = await lumen(factory, oleg, [billing])
    change = await factory.change(
        project,
        "add-invoice-export",
        questions=[
            {"number": 1},
            {"number": 3, "answer": "C — both", "follow_up_of": [1]},
            {"number": 7},
            {"number": 8, "answer": "A — 12 months", "recommended": "A"},
            {"number": 9},
        ],
    )
    link = await factory.link(change, questions=[1, 3, 7], name="Invoice export: details")
    await send_answer(db, link, 1, ["B"])

    page = (await change_page(await browser(anna), "lumen-crm", "add-invoice-export")).json()

    cards = by_number(page)
    assert [q["number"] for q in page["questions"]] == [1, 3, 7, 8, 9]
    assert cards[1]["status"] == "answered_by_client"
    assert cards[3]["status"] == "awaiting_confirmation"
    assert cards[7]["status"] == "awaiting_client"
    assert cards[8]["status"] == "answer_in_repository"
    assert cards[9]["status"] == "no_answer"
    on_link = {"id": str(link.id), "name": "Invoice export: details"}
    assert cards[3]["openLink"] == on_link
    assert cards[7]["openLink"] == on_link
    assert cards[8]["openLink"] is None
    assert cards[3]["followUpOf"] == [1]
    assert cards[3]["repositoryAnswer"] == "C — both"
    assert {o["letter"]: o["marks"] for o in cards[8]["options"]} == {
        "A": ["recommended", "repository"],
        "B": [],
    }


# @scenario change-tracking :: Drafts stay hidden
async def test_drafts_stay_hidden(browser, factory, anna, summary):
    _, _, details = summary
    await factory.draft(details, 8, letters=["B"], note="not sent yet")

    page = (await change_page(await browser(anna), "lumen-crm", "add-invoice-export")).json()

    q8 = by_number(page)[8]
    assert q8["clientAnswer"] is None
    assert q8["status"] == "awaiting_client"
    assert page["counters"]["awaitingClient"] == 2


async def test_latest_client_answer_wins(db, browser, factory, anna, oleg, billing, frozen_clock):
    project = await lumen(factory, oleg, [billing])
    change = await factory.change(project, "add-export", questions=1)
    old = await factory.link(change, questions=[1], name="Old")
    await send_answer(db, old, 1, ["A"])
    await factory.close_link(old)
    frozen_clock.advance(timedelta(minutes=1))
    new = await factory.link(change, questions=[1], name="New")
    await send_answer(db, new, 1, ["B"], other=None, note="changed my mind")

    page = (await change_page(await browser(anna), "lumen-crm", "add-export")).json()

    answer = by_number(page)[1]["clientAnswer"]
    assert answer["letters"] == ["B"]
    assert answer["link"]["name"] == "New"


async def test_dropped_questions_are_not_shown(browser, factory, anna, oleg, billing):
    project = await lumen(factory, oleg, [billing])
    await factory.change(
        project, "add-export", questions=[{"number": 1}, {"number": 2, "present": False}]
    )

    page = (await change_page(await browser(anna), "lumen-crm", "add-export")).json()

    assert [q["number"] for q in page["questions"]] == [1]
    assert page["counters"]["total"] == 1


# @scenario change-tracking :: Unanswered filter
async def test_unanswered_filter(browser, anna, summary):
    response = await change_page(
        await browser(anna), "lumen-crm", "add-invoice-export", "unanswered"
    )

    page = response.json()
    assert page["filter"] == "unanswered"
    assert page["filters"] == {"all": 11, "unanswered": 4, "answered": 7}
    assert [q["number"] for q in page["questions"]] == [8, 9, 10, 11]
    # The counters stay those of the whole change.
    assert page["counters"]["total"] == 11


# @scenario change-tracking :: Answered filter
async def test_answered_filter(browser, anna, summary):
    response = await change_page(await browser(anna), "lumen-crm", "add-invoice-export", "answered")

    page = response.json()
    assert page["filter"] == "answered"
    assert [q["number"] for q in page["questions"]] == [1, 2, 3, 4, 5, 6, 7]
    assert all(q["answered"] for q in page["questions"])


async def test_all_filter_is_the_default(browser, anna, summary):
    page = (await change_page(await browser(anna), "lumen-crm", "add-invoice-export")).json()

    assert page["filter"] == "all"
    assert page["filters"] == {"all": 11, "unanswered": 4, "answered": 7}
    assert [q["number"] for q in page["questions"]] == list(range(1, 12))


async def test_unknown_filter_is_invalid(browser, anna, summary):
    response = await change_page(await browser(anna), "lumen-crm", "add-invoice-export", "maybe")

    assert response.status_code == 422


async def test_links_of_the_change(browser, anna, summary, frozen_clock):
    _, first, details = summary

    page = (await change_page(await browser(anna), "lumen-crm", "add-invoice-export")).json()

    by_name = {link["name"]: link for link in page["links"]}
    assert [link["name"] for link in page["links"]] == ["Invoice export: details", "First round"]
    assert by_name["First round"]["status"] == "closed"
    assert by_name["First round"]["sent"] == 6
    assert by_name["First round"]["total"] == 6
    assert by_name["First round"]["lastSentAt"] == "2026-12-12T15:10:00+00:00"
    open_link = by_name["Invoice export: details"]
    assert open_link["status"] == "open"
    assert open_link["questions"] == [7, 8]
    assert open_link["sent"] == 0
    assert open_link["lastSentAt"] is None
    assert open_link["url"] == f"http://testserver/l/{details.token}"
    assert open_link["expiresAt"] == details.expires_at.isoformat()


async def test_unknown_change_is_not_found(browser, factory, anna, oleg, billing):
    await lumen(factory, oleg, [billing])

    response = await change_page(await browser(anna), "lumen-crm", "nope")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


async def test_hidden_project_change_is_not_found(browser, factory, anna, oleg):
    project = await lumen(factory, oleg)
    await factory.change(project, "add-export")

    response = await change_page(await browser(anna), "lumen-crm", "add-export")

    assert response.status_code == 404
