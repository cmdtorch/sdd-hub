"""Links and the coding stage (change-tracking spec, Coding stage)."""

from datetime import timedelta

from hub.links_lifetime import is_open
from tests.kit.helpers import file_entry, question, send_answer, upload, upload_body
from tests.links.helpers import by_number, create_link, links_of, new_link_form

SLUG = "lumen-crm"
CHANGE = "add-invoice-export"
TASKS = file_entry("tasks.md", b"# Tasks\n")
QUESTIONS = [question(n) for n in range(1, 12)]
APPLY = [*QUESTIONS, question(12, round="Apply")]


# @scenario change-tracking :: Later link stays open
async def test_later_link_stays_open(
    client, db, browser, frozen_clock, anna, lumen, change, details
):
    started = await upload(client, lumen.plain_token, CHANGE, upload_body([TASKS], QUESTIONS))
    assert started.status_code == 200
    frozen_clock.advance(timedelta(hours=1))
    await upload(client, lumen.plain_token, CHANGE, upload_body([TASKS], APPLY))
    as_anna = await browser(anna)

    created = await create_link(as_anna, SLUG, CHANGE, "Apply question", [12])
    frozen_clock.advance(timedelta(hours=1))
    again = await upload(client, lumen.plain_token, CHANGE, upload_body([TASKS], APPLY))

    assert created.status_code == 201
    assert again.status_code == 200
    first, later = await links_of(db, change.id)
    assert first.close_reason == "coding"
    assert later.name == "Apply question"
    assert is_open(later) and later.close_reason is None


# @scenario change-tracking :: Answer sent before coding stays locked
async def test_answer_sent_before_coding_stays_locked(
    client, db, browser, frozen_clock, anna, lumen, change, details
):
    await send_answer(db, details, 2, ["A"])
    frozen_clock.advance(timedelta(hours=1))
    await upload(client, lumen.plain_token, CHANGE, upload_body([TASKS], QUESTIONS))
    as_anna = await browser(anna)

    form = (await new_link_form(as_anna, SLUG, CHANGE)).json()
    refused = await create_link(as_anna, SLUG, CHANGE, "Again", [2, 3])
    allowed = await create_link(as_anna, SLUG, CHANGE, "Unanswered", [3])

    questions = by_number(form)
    assert questions[2]["locked"] == {
        "reason": "answered_before_coding",
        "link": None,
        "message": "Unavailable: answered before coding started",
    }
    assert questions[3]["locked"] is None
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "answered_before_coding"
    assert allowed.status_code == 201
    assert [link.name for link in await links_of(db, change.id)] == [
        "Invoice export: details",
        "Unanswered",
    ]


async def test_answer_before_coding_is_not_locked_without_coding(
    db, browser, frozen_clock, anna, change, details, factory
):
    await send_answer(db, details, 2, ["A"])
    await factory.close_link(details)
    as_anna = await browser(anna)

    form = (await new_link_form(as_anna, SLUG, CHANGE)).json()
    response = await create_link(as_anna, SLUG, CHANGE, "Ask again", [2])

    assert by_number(form)[2]["locked"] is None
    assert response.status_code == 201
