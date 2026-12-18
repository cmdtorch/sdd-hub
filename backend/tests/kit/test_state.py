"""Kit API: state of a change, archiving and lazy link expiry (kit-api spec)."""

from datetime import timedelta

import pytest

from tests.kit.helpers import (
    changes_of,
    get_state,
    link_rows,
    open_link_questions,
    post_archive,
    send_answer,
)


@pytest.fixture
async def lumen(factory):
    return await factory.project(name="Lumen CRM")


@pytest.fixture
async def add_export(factory, lumen):
    return await factory.change(project=lumen, name="add-export", questions=5)


# @scenario kit-api :: Change with one link
async def test_change_with_one_link(client, db, frozen_clock, lumen, add_export, factory):
    link = await factory.link(change=add_export, questions=[3, 4, 5], name="Export formats")
    await send_answer(db, link, 3, ["A"])

    response = await get_state(client, lumen.plain_token, "add-export")

    assert response.status_code == 200
    assert response.json() == {
        "url": "http://testserver/p/lumen-crm/changes/add-export",
        "archived": False,
        "links": [
            {"label": "Export formats", "open": True, "questions": [3, 4, 5], "answered": [3]}
        ],
    }


async def test_state_lists_every_link_closed_ones_too(
    client, db, frozen_clock, lumen, add_export, factory
):
    first = await factory.link(change=add_export, questions=[1, 2], name="First")
    await send_answer(db, first, 2, ["B"])
    await factory.close_link(first)
    await factory.link(change=add_export, questions=[2], name="Second")

    response = await get_state(client, lumen.plain_token, "add-export")

    assert response.json()["links"] == [
        {"label": "First", "open": False, "questions": [1, 2], "answered": [2]},
        {"label": "Second", "open": True, "questions": [2], "answered": []},
    ]


# @scenario kit-api :: Unknown change
async def test_unknown_change(client, lumen, add_export, factory):
    other = await factory.project(name="Other Shop")
    await factory.change(project=other, name="only-elsewhere")

    never = await get_state(client, lumen.plain_token, "never-uploaded")
    of_other = await get_state(client, lumen.plain_token, "only-elsewhere")

    assert never.status_code == 404
    assert of_other.status_code == 404


# @scenario kit-api :: Draft answers are not counted
async def test_draft_answers_are_not_counted(client, db, frozen_clock, lumen, add_export, factory):
    link = await factory.link(change=add_export, questions=[3, 4, 5], name="Export formats")
    await send_answer(db, link, 3, ["A"])
    await factory.draft(link, 4, ["B"])

    response = await get_state(client, lumen.plain_token, "add-export")

    assert response.json()["links"][0]["answered"] == [3]


async def test_expired_link_is_closed_on_first_read(
    client, db, frozen_clock, lumen, add_export, factory
):
    link = await factory.link(change=add_export, questions=[1], name="Old")
    frozen_clock.advance(timedelta(days=7))

    response = await get_state(client, lumen.plain_token, "add-export")

    assert response.json()["links"][0]["open"] is False
    [row] = await link_rows(db, add_export.id)
    assert row.close_reason == "expired"
    assert row.closed_at == link.expires_at
    assert await open_link_questions(db, link.id) == []


async def test_link_is_open_just_before_7_days(
    client, db, frozen_clock, lumen, add_export, factory
):
    link = await factory.link(change=add_export, questions=[1], name="Young")
    frozen_clock.advance(timedelta(days=6, hours=23))

    response = await get_state(client, lumen.plain_token, "add-export")

    assert response.json()["links"][0]["open"] is True
    [row] = await link_rows(db, add_export.id)
    assert row.closed_at is None
    assert await open_link_questions(db, link.id) == [1]


# @scenario kit-api :: Archive closes links
async def test_archive_closes_links(client, db, frozen_clock, lumen, add_export, factory):
    link = await factory.link(change=add_export, questions=[1, 2], name="Export formats")

    response = await post_archive(client, lumen.plain_token, "add-export")

    assert response.status_code == 204
    assert response.content == b""
    state = (await get_state(client, lumen.plain_token, "add-export")).json()
    assert state["archived"] is True
    assert state["links"] == [
        {"label": "Export formats", "open": False, "questions": [1, 2], "answered": []}
    ]
    [row] = await link_rows(db, add_export.id)
    assert row.close_reason == "archived"
    assert row.closed_at == frozen_clock.current
    assert await open_link_questions(db, link.id) == []
    [change] = await changes_of(db, lumen.id)
    assert change.archived_at == frozen_clock.current


async def test_archive_keeps_the_reason_of_links_closed_before(
    client, db, frozen_clock, lumen, add_export, factory
):
    await factory.link(change=add_export, questions=[1], name="Manual", closed=True)
    await factory.link(change=add_export, questions=[2], name="Expired")
    frozen_clock.advance(timedelta(days=8))
    await factory.link(change=add_export, questions=[3], name="Open")

    await post_archive(client, lumen.plain_token, "add-export")

    rows = await link_rows(db, add_export.id)
    assert [(r.name, r.close_reason) for r in rows] == [
        ("Manual", "manual"),
        ("Expired", "expired"),
        ("Open", "archived"),
    ]


# @scenario kit-api :: Archive twice
async def test_archive_twice(client, db, frozen_clock, lumen, add_export, factory):
    await factory.link(change=add_export, questions=[1], name="Export formats")
    await post_archive(client, lumen.plain_token, "add-export")
    [first] = await link_rows(db, add_export.id)
    first_closed_at = first.closed_at
    frozen_clock.advance(timedelta(hours=1))

    response = await post_archive(client, lumen.plain_token, "add-export")

    assert response.status_code == 204
    [change] = await changes_of(db, lumen.id)
    assert change.archived_at == frozen_clock.current - timedelta(hours=1)
    [row] = await link_rows(db, add_export.id)
    assert (row.closed_at, row.close_reason) == (first_closed_at, "archived")


# @scenario kit-api :: Archive of an unknown change
async def test_archive_of_an_unknown_change(client, db, lumen, add_export, factory):
    other = await factory.project(name="Other Shop")
    elsewhere = await factory.change(project=other, name="only-elsewhere")

    never = await post_archive(client, lumen.plain_token, "never-uploaded")
    of_other = await post_archive(client, lumen.plain_token, "only-elsewhere")

    assert never.status_code == 404
    assert of_other.status_code == 404
    [change] = await changes_of(db, other.id)
    assert change.id == elsewhere.id and change.archived_at is None
