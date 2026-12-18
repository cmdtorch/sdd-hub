"""One open link per question (client-links spec, One open link per question)."""

import asyncio

from tests.kit.helpers import question_row
from tests.links.helpers import (
    by_number,
    close_link,
    create_link,
    links_of,
    new_link_form,
    questions_on,
)

SLUG = "lumen-crm"
CHANGE = "add-invoice-export"
LOCKED = "Unavailable: already in open link «Invoice export: details»"


# @scenario client-links :: Locked question shown
async def test_locked_question_shown(browser, frozen_clock, anna, change, details):
    as_anna = await browser(anna)

    form = (await new_link_form(as_anna, SLUG, CHANGE)).json()

    questions = by_number(form)
    for number in range(1, 8):
        assert questions[number]["locked"] == {
            "reason": "open_link",
            "link": {"id": str(details.id), "name": "Invoice export: details"},
            "message": LOCKED,
        }
    for number in range(8, 12):
        assert questions[number]["locked"] is None


# @scenario client-links :: Conflicting request refused
async def test_question_on_an_open_link_refused(db, browser, frozen_clock, anna, change, details):
    as_anna = await browser(anna)

    response = await create_link(as_anna, SLUG, CHANGE, "Again", [1, 9])

    assert response.status_code == 409
    error = response.json()["error"]
    assert error["code"] == "question_locked"
    assert error["message"] == f"Question 1: {LOCKED}"
    assert [link.id for link in await links_of(db, change.id)] == [details.id]
    assert (await question_row(db, change.id, 9)).synced is None


# @scenario client-links :: Conflicting request refused
async def test_two_developers_at_the_same_time(db, browser, frozen_clock, anna, igor, change):
    as_anna, as_igor = await browser(anna), await browser(igor)

    for attempt in range(5):
        responses = await asyncio.gather(
            create_link(as_anna, SLUG, CHANGE, f"Anna {attempt}", [9, 10]),
            create_link(as_igor, SLUG, CHANGE, f"Igor {attempt}", [9, 11]),
        )

        assert sorted(r.status_code for r in responses) == [201, 409]
        [refused] = [r for r in responses if r.status_code == 409]
        assert refused.json()["error"]["code"] == "question_locked"
        links = await links_of(db, change.id)
        open_links = [link for link in links if link.closed_at is None]
        assert len(open_links) == 1
        [created] = [r for r in responses if r.status_code == 201]
        assert open_links[0].name == created.json()["link"]["name"]
        # Free question 9 for the next attempt.
        assert (await close_link(as_anna, open_links[0].id)).status_code == 200


# @scenario client-links :: Question free again after close
async def test_question_free_again_after_close(db, browser, frozen_clock, anna, change, details):
    as_anna = await browser(anna)

    closed = await close_link(as_anna, details.id)
    form = (await new_link_form(as_anna, SLUG, CHANGE)).json()
    response = await create_link(as_anna, SLUG, CHANGE, "Format again", [1])

    assert closed.status_code == 200
    assert by_number(form)[1]["locked"] is None
    assert response.status_code == 201
    new = response.json()["link"]
    assert await questions_on(db, int(new["id"]), open_only=True) == [1]
    assert await questions_on(db, details.id, open_only=True) == []


# @scenario client-links :: Team answer hint
async def test_team_answer_hint(db, browser, anna, change):
    question = await question_row(db, change.id, 8)
    question.answer = "B"
    await db.commit()
    as_anna = await browser(anna)

    form = (await new_link_form(as_anna, SLUG, CHANGE)).json()

    questions = by_number(form)
    assert questions[8]["teamAnswer"] == "B"
    assert questions[9]["teamAnswer"] is None
    assert questions[8]["text"] == "Question 8?" and questions[8]["round"] == "Main"
