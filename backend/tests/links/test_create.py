"""Creating a link (client-links spec, Creating a link; projects spec, Archiving a project)."""

import re
from datetime import UTC, datetime, timedelta

from hub import clock
from hub.models import Question
from tests.kit.helpers import question_row
from tests.links.helpers import (
    by_number,
    change_page,
    create_link,
    files_on,
    links_of,
    new_link_form,
    questions_on,
)
from tests.projects.helpers import archive

SLUG = "lumen-crm"
CHANGE = "add-invoice-export"
TOKEN = re.compile(r"^[A-Za-z0-9_-]{32}$")  # 24 random bytes in base64url


# @scenario client-links :: Link created
async def test_link_created(db, browser, frozen_clock, anna, change, details):
    as_anna = await browser(anna)

    response = await create_link(as_anna, SLUG, CHANGE, "Logo and export size", [9, 10, 11])

    assert response.status_code == 201
    link = response.json()["link"]
    week = (frozen_clock.current + timedelta(days=7)).isoformat()
    assert link["name"] == "Logo and export size"
    assert link["status"] == "open"
    assert link["expiresAt"] == week
    assert (link["sent"], link["total"]) == (0, 3)
    assert link["questions"] == [9, 10, 11]
    assert link["author"]["name"] == "Anna Petrova"
    token = link["url"].removeprefix("http://testserver/l/")
    assert TOKEN.match(token)

    page = (await change_page(as_anna, SLUG, CHANGE)).json()
    [shown] = [row for row in page["links"] if row["name"] == "Logo and export size"]
    assert shown["status"] == "open"
    assert shown["expiresAt"] == week
    assert shown["url"] == link["url"]
    assert (shown["sent"], shown["total"]) == (0, 3)
    rows = await links_of(db, change.id)
    created = rows[-1]
    assert created.token == token and created.author_id == anna.id
    assert await questions_on(db, created.id, open_only=True) == [9, 10, 11]
    assert await files_on(db, created.id) == []


async def test_two_links_get_different_addresses(browser, frozen_clock, anna, change):
    as_anna = await browser(anna)

    first = (await create_link(as_anna, SLUG, CHANGE, "One", [1])).json()["link"]
    second = (await create_link(as_anna, SLUG, CHANGE, "Two", [2])).json()["link"]

    assert first["url"] != second["url"]


async def test_questions_get_synced_from_the_latest_upload(db, browser, anna, change):
    question = await question_row(db, change.id, 9)
    question.answer = "A"
    await db.commit()
    as_anna = await browser(anna)

    response = await create_link(as_anna, SLUG, CHANGE, "Logo", [9, 10])

    assert response.status_code == 201
    assert (await question_row(db, change.id, 9)).synced == "A"
    assert (await question_row(db, change.id, 10)).synced == ""


async def test_files_are_put_on_the_link(db, browser, anna, change):
    as_anna = await browser(anna)

    response = await create_link(as_anna, SLUG, CHANGE, "Logo", [9], ["sources/Export mockup.pdf"])

    assert response.status_code == 201
    assert response.json()["link"]["attachments"] == 1
    [link] = await links_of(db, change.id)
    assert await files_on(db, link.id) == ["sources/Export mockup.pdf"]


# @scenario client-links :: Name required
async def test_name_required(db, browser, anna, change):
    as_anna = await browser(anna)

    for name in ("", "   "):
        response = await create_link(as_anna, SLUG, CHANGE, name, [9])

        assert response.status_code == 422
        assert response.json()["error"] == {
            "code": "invalid",
            "message": "Enter a link name",
            "field": "name",
        }
    assert await links_of(db, change.id) == []


async def test_name_of_at_most_120_characters(db, browser, anna, change):
    as_anna = await browser(anna)

    too_long = await create_link(as_anna, SLUG, CHANGE, "x" * 121, [9])
    longest = await create_link(as_anna, SLUG, CHANGE, "x" * 120, [9])

    assert too_long.status_code == 422
    assert too_long.json()["error"]["field"] == "name"
    assert longest.status_code == 201
    assert len(await links_of(db, change.id)) == 1


# @scenario client-links :: Question required
async def test_question_required(db, browser, anna, change):
    as_anna = await browser(anna)

    response = await create_link(as_anna, SLUG, CHANGE, "Logo", [])

    assert response.status_code == 422
    assert response.json()["error"] == {
        "code": "invalid",
        "message": "Choose at least one question",
        "field": "questions",
    }
    assert await links_of(db, change.id) == []


async def test_unknown_question_refused(db, browser, anna, change):
    db.add(Question(change_id=change.id, number=12, round="Main", text="Gone?", present=False))
    await db.commit()
    as_anna = await browser(anna)

    for number in (12, 99):
        response = await create_link(as_anna, SLUG, CHANGE, "Logo", [9, number])

        assert response.status_code == 422
        assert response.json()["error"]["field"] == "questions"
    assert await links_of(db, change.id) == []


# @scenario client-links :: Only sources files offered
async def test_only_sources_files_offered(db, browser, anna, change):
    as_anna = await browser(anna)

    form = (await new_link_form(as_anna, SLUG, CHANGE)).json()
    refused = await create_link(as_anna, SLUG, CHANGE, "Logo", [9], ["proposal.md"])
    unknown = await create_link(as_anna, SLUG, CHANGE, "Logo", [9], ["sources/other.pdf"])

    assert [f["path"] for f in form["files"]] == [
        "sources/Export mockup.pdf",
        "sources/ui/1C settings.png",
    ]
    assert form["files"][0]["kind"] == "pdf" and form["files"][0]["size"] == 240_000
    for response in (refused, unknown):
        assert response.status_code == 422
        assert response.json()["error"]["field"] == "files"
    assert await links_of(db, change.id) == []


# @scenario client-links :: Summary of what the client sees
async def test_summary_data_of_the_new_link_form(browser, frozen_clock, anna, change):
    as_anna = await browser(anna)

    response = await new_link_form(as_anna, SLUG, CHANGE)

    assert response.status_code == 200
    form = response.json()
    assert form["author"]["name"] == "Anna Petrova"
    assert form["lifetimeDays"] == 7
    assert form["expiresAt"] == (frozen_clock.current + timedelta(days=7)).isoformat()
    assert form["change"]["name"] == CHANGE and form["change"]["canCreateLinks"] is True
    assert form["project"] == {"id": str(change.project_id), "name": "Lumen CRM", "slug": SLUG}
    assert sorted(by_number(form)) == list(range(1, 12))


# @scenario client-links :: No link on an archived change
async def test_no_link_on_an_archived_change(db, browser, anna, change):
    change.archived_at = clock.now()
    await db.commit()
    as_anna = await browser(anna)

    form = (await new_link_form(as_anna, SLUG, CHANGE)).json()
    page = (await change_page(as_anna, SLUG, CHANGE)).json()
    response = await create_link(as_anna, SLUG, CHANGE, "Logo", [9])

    assert form["change"]["canCreateLinks"] is False
    assert page["change"]["canCreateLinks"] is False
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "change_archived"
    assert await links_of(db, change.id) == []


# @scenario projects :: No new links in an archived project
async def test_no_new_links_in_an_archived_project(db, browser, anna, change):
    as_anna = await browser(anna)
    await archive(as_anna, SLUG)

    form = (await new_link_form(as_anna, SLUG, CHANGE)).json()
    response = await create_link(as_anna, SLUG, CHANGE, "Logo", [9])

    assert form["change"]["canCreateLinks"] is False
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "project_archived"
    assert await links_of(db, change.id) == []


async def test_hidden_project_answers_404(db, browser, factory, change):
    stranger = await factory.user(email="stranger@example.com")
    as_stranger = await browser(stranger)

    form = await new_link_form(as_stranger, SLUG, CHANGE)
    response = await create_link(as_stranger, SLUG, CHANGE, "Logo", [9])
    no_change = await create_link(await browser(await factory.admin()), SLUG, "nope", "L", [1])

    assert form.status_code == 404
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"
    assert no_change.status_code == 404
    assert await links_of(db, change.id) == []


async def test_signed_out_answers_401(browser, change):
    anonymous = await browser(None)

    assert (await new_link_form(anonymous, SLUG, CHANGE)).status_code == 401
    assert (await create_link(anonymous, SLUG, CHANGE)).status_code == 401


async def test_created_at_is_now(db, browser, frozen_clock, anna, change):
    frozen_clock.set(datetime(2026, 12, 12, 9, 30, tzinfo=UTC))
    as_anna = await browser(anna)

    await create_link(as_anna, SLUG, CHANGE, "Logo", [9])

    [link] = await links_of(db, change.id)
    assert link.created_at == frozen_clock.current
    assert link.expires_at == datetime(2026, 12, 19, 9, 30, tzinfo=UTC)
