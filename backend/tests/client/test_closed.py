"""Closed and unknown links (specs/client-answering: Answers closed; specs/projects: Project
archived, the client side)."""

from datetime import timedelta

from sqlalchemy import func, select

from hub.models import ClientAnswer, Draft
from tests.changes.helpers import by_number as page_questions
from tests.changes.helpers import change_page
from tests.client.helpers import CHANGE, LINK_NAME, answer, by_number, link_page, send
from tests.kit.helpers import file_entry, get_answers, post_archive, upload, upload_body
from tests.links.helpers import close_link
from tests.projects.helpers import archive


async def _send_five(client, link) -> None:
    for number, letters in ((1, ["A"]), (2, ["A", "B"]), (3, ["C"]), (4, ["B"]), (7, ["A"])):
        assert (await answer(client, link.token, number, letters)).status_code == 200
    assert (await send(client, link.token)).status_code == 200


async def _kit_answers(client, lumen) -> dict[int, dict]:
    return {
        a["question"]: a
        for a in (await get_answers(client, lumen.plain_token, CHANGE)).json()["answers"]
    }


async def _rows(db, link) -> tuple[int, int]:
    drafts = await db.scalar(
        select(func.count()).select_from(Draft).where(Draft.link_id == link.id)
    )
    sent = await db.scalar(
        select(func.count()).select_from(ClientAnswer).where(ClientAnswer.link_id == link.id)
    )
    return drafts, sent


# @scenario client-answering :: Closed by a developer
async def test_closed_by_a_developer(client, browser, anna, link, december):
    await _send_five(client, link)
    december.advance(timedelta(days=6))  # 18 December
    assert (await close_link(await browser(anna), link.id)).status_code == 200

    response = await link_page(client, link.token)

    assert response.status_code == 200
    page = response.json()
    assert page["link"]["status"] == "closed"
    assert page["link"]["name"] == LINK_NAME
    assert page["link"]["closeReason"] == "manual"
    assert page["link"]["closedBy"] == {"name": "Anna Petrova"}
    assert page["link"]["closedAt"] == "2026-12-18T10:00:00+00:00"
    assert page["progress"]["sent"] == 5
    assert page["progress"]["total"] == 7


# @scenario client-answering :: Closed for the coding stage
async def test_closed_for_the_coding_stage(client, link, lumen):
    from tests.client.helpers import FILES, questions

    files = [file_entry(p, d) for p, d in FILES.items()] + [file_entry("tasks.md", b"# Tasks\n")]
    response = await upload(
        client, lumen.plain_token, CHANGE, upload_body(files=files, questions=questions())
    )
    assert response.status_code == 200

    page = (await link_page(client, link.token)).json()

    assert page["link"]["status"] == "closed"
    assert page["link"]["closeReason"] == "coding"
    assert page["link"]["closedBy"] is None


# @scenario client-answering :: Closed after expiry
async def test_closed_after_expiry(client, link, december):
    december.advance(timedelta(days=7, minutes=1))

    page = (await link_page(client, link.token)).json()

    assert page["link"]["status"] == "closed"
    assert page["link"]["closeReason"] == "expired"
    assert page["link"]["closedAt"] == "2026-12-19T10:00:00+00:00"
    refused = await answer(client, link.token, 1, ["A"])
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "link_closed"


# @scenario client-answering :: Closed after the change was archived
async def test_closed_after_the_change_was_archived(client, link, lumen):
    assert (await post_archive(client, lumen.plain_token, CHANGE)).status_code == 204

    page = (await link_page(client, link.token)).json()

    assert page["link"]["status"] == "closed"
    assert page["link"]["closeReason"] == "archived"


# @scenario client-answering :: Closed after the project was archived
# @scenario projects :: Project archived
async def test_closed_after_the_project_was_archived(client, browser, anna, link):
    assert (await archive(await browser(anna), "lumen-crm")).status_code == 200

    page = (await link_page(client, link.token)).json()

    assert page["link"]["status"] == "closed"
    assert page["link"]["closeReason"] == "project archived"
    refused = await send(client, link.token)
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "link_closed"


# @scenario client-answering :: Link closes while the client answers
async def test_link_closes_while_the_client_answers(client, db, browser, anna, link, lumen):
    await answer(client, link.token, 1, ["A"])
    opened = (await link_page(client, link.token)).json()
    assert opened["link"]["status"] == "open"
    await close_link(await browser(anna), link.id)

    changed = await answer(client, link.token, 1, ["B"])
    sent = await send(client, link.token)

    for response in (changed, sent):
        assert response.status_code == 409
        assert response.json()["error"] == {
            "code": "link_closed",
            "message": "Answers closed: the link is closed",
        }
    assert await _kit_answers(client, lumen) == {}
    assert await _rows(db, link) == (1, 0)
    page = (await link_page(client, link.token)).json()
    assert page["link"]["status"] == "closed"
    assert by_number(page)[1]["sent"] is None


# @scenario client-answering :: Unknown link address
async def test_unknown_link_address(client, link):
    response = await link_page(client, "no-such-link-token")

    assert response.status_code == 404
    assert response.json()["error"] == {"code": "not_found", "message": "Page not found"}


async def test_writes_to_an_unknown_link(client, link):
    assert (await answer(client, "no-such-link-token", 1, ["A"])).status_code == 404
    assert (await send(client, "no-such-link-token")).status_code == 404


# @scenario client-answering :: View answers read-only
async def test_view_answers_read_only(client, browser, anna, link):
    await _send_five(client, link)
    await close_link(await browser(anna), link.id)

    page = (await link_page(client, link.token)).json()

    answered = {q["number"]: q["sent"]["letters"] for q in page["questions"] if q["sent"]}
    assert answered == {1: ["A"], 2: ["A", "B"], 3: ["C"], 4: ["B"], 7: ["A"]}
    refused = await answer(client, link.token, 2, ["C"])
    assert refused.status_code == 409
    assert by_number((await link_page(client, link.token)).json())[2]["sent"]["letters"] == [
        "A",
        "B",
    ]


# @scenario client-answering :: Unsent drafts stay unsent
async def test_unsent_drafts_stay_unsent(client, browser, anna, link, lumen):
    await _send_five(client, link)
    await answer(client, link.token, 6, ["A"])  # after the first send: goes to the team
    await answer(client, link.token, 5, ["X"], other="")  # incomplete: stays a draft
    as_anna = await browser(anna)
    await close_link(as_anna, link.id)

    page = (await link_page(client, link.token)).json()

    q5 = by_number(page)[5]
    assert q5["sent"] is None
    assert q5["draft"] is None
    assert 5 not in {q["number"] for q in page["questions"] if q["sent"]}
    cards = page_questions((await change_page(as_anna, "lumen-crm", CHANGE)).json())
    assert cards[5]["clientAnswer"] is None
    assert 5 not in await _kit_answers(client, lumen)


async def test_unsent_draft_before_the_first_send_stays_unsent(client, browser, anna, link, lumen):
    await answer(client, link.token, 6, ["A"])
    as_anna = await browser(anna)
    await close_link(as_anna, link.id)

    page = (await link_page(client, link.token)).json()

    assert by_number(page)[6]["sent"] is None
    assert by_number(page)[6]["draft"] is None
    assert page["progress"]["sent"] == 0
    cards = page_questions((await change_page(as_anna, "lumen-crm", CHANGE)).json())
    assert cards[6]["clientAnswer"] is None
    assert await _kit_answers(client, lumen) == {}


# @scenario client-answering :: Sending to a closed link refused
async def test_sending_to_a_closed_link_refused(client, db, factory, link, lumen):
    await answer(client, link.token, 1, ["A"])
    await factory.close_link(link)

    response = await send(client, link.token)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "link_closed"
    assert await _rows(db, link) == (1, 0)
    assert await _kit_answers(client, lumen) == {}
