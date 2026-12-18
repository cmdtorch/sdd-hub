"""States of a change page (specs/change-tracking: Change states)."""

from datetime import timedelta

from tests.changes.helpers import change_page, lumen
from tests.kit.helpers import send_answer


async def _states(browser, anna, name="add-export") -> dict:
    page = (await change_page(await browser(anna), "lumen-crm", name)).json()
    return page["states"]


# @scenario change-tracking :: Stale upload warning
async def test_stale_upload_warning(browser, factory, anna, oleg, billing, frozen_clock):
    project = await lumen(factory, oleg, [billing])
    await factory.change(project, "add-export", questions=1)
    frozen_clock.advance(timedelta(days=3))

    states = await _states(browser, anna)

    assert states["staleUploadDays"] == 3


# @scenario change-tracking :: No warning for a recent upload
async def test_no_warning_for_a_recent_upload(browser, factory, anna, oleg, billing, frozen_clock):
    project = await lumen(factory, oleg, [billing])
    await factory.change(project, "add-export", questions=1)
    frozen_clock.advance(timedelta(days=2, hours=23))

    states = await _states(browser, anna)

    assert states["staleUploadDays"] is None


# @scenario change-tracking :: No questions yet
async def test_no_questions_yet(browser, factory, anna, oleg, billing):
    project = await lumen(factory, oleg, [billing])
    await factory.change(project, "add-export", questions=0)

    page = (await change_page(await browser(anna), "lumen-crm", "add-export")).json()

    assert page["states"]["noQuestions"] is True
    assert page["states"]["allAnswered"] is False
    assert page["questions"] == []
    assert page["counters"] == {"total": 0, "answered": 0, "unanswered": 0, "awaitingClient": 0}


# @scenario change-tracking :: All questions answered
async def test_all_questions_answered(db, browser, factory, anna, oleg, billing):
    project = await lumen(factory, oleg, [billing])
    questions = [{"number": n, "answer": "A" if n > 6 else ""} for n in range(1, 12)]
    change = await factory.change(project, "add-export", questions=questions)
    link = await factory.link(change, questions=range(1, 12), name="Everything")
    for n in range(1, 7):
        await send_answer(db, link, n, ["B"])

    page = (await change_page(await browser(anna), "lumen-crm", "add-export")).json()

    assert page["states"]["allAnswered"] is True
    assert page["states"]["noQuestions"] is False
    assert page["counters"]["total"] == 11
    assert page["counters"]["answered"] == 11
    assert [link["status"] for link in page["links"]] == ["open"]


async def test_all_answered_without_an_open_link(db, browser, factory, anna, oleg, billing):
    project = await lumen(factory, oleg, [billing])
    change = await factory.change(project, "add-export", questions=2)
    link = await factory.link(change, questions=[1, 2])
    await send_answer(db, link, 1, ["A"])
    await send_answer(db, link, 2, ["A"])
    await factory.close_link(link)

    states = await _states(browser, anna)

    assert states["allAnswered"] is False


async def test_expired_link_is_closed_before_reporting(
    db, browser, factory, anna, oleg, billing, frozen_clock
):
    project = await lumen(factory, oleg, [billing])
    change = await factory.change(project, "add-export", questions=1)
    link = await factory.link(change, questions=[1], expires_at=frozen_clock() + timedelta(hours=1))
    frozen_clock.advance(timedelta(hours=2))

    page = (await change_page(await browser(anna), "lumen-crm", "add-export")).json()

    [row] = page["links"]
    assert row["id"] == str(link.id)
    assert row["status"] == "closed"
    assert row["closeReason"] == "expired"
    assert page["questions"][0]["status"] == "no_answer"
    assert page["questions"][0]["openLink"] is None
