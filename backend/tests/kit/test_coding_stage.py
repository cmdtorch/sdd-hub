"""Upload: the coding stage (change-tracking spec, Coding stage)."""

from datetime import timedelta

import pytest

from tests.kit.helpers import (
    changes_of,
    file_entry,
    link_rows,
    open_link_questions,
    question,
    upload,
    upload_body,
)

CLARIFICATIONS = file_entry("clarifications.md", b"# Clarifications\n")
TASKS = file_entry("tasks.md", b"# Tasks\n")
NESTED_TASKS = file_entry("sources/tasks.md", b"# Not the tasks\n")
QUESTIONS = [question(n) for n in range(1, 12)]


@pytest.fixture
async def lumen(factory):
    return await factory.project(name="Lumen CRM")


@pytest.fixture
async def change(factory, lumen):
    return await factory.change(project=lumen, name="add-invoice-export", questions=11)


# @scenario change-tracking :: Tasks file closes the open links
async def test_tasks_file_closes_the_open_links(client, db, frozen_clock, lumen, change, factory):
    link = await factory.link(change=change, questions=[1, 2, 3])

    response = await upload(
        client, lumen.plain_token, change.name, upload_body([CLARIFICATIONS, TASKS], QUESTIONS)
    )

    assert response.status_code == 200
    [row] = await link_rows(db, change.id)
    assert row.closed_at == frozen_clock.current
    assert row.close_reason == "coding"
    assert await open_link_questions(db, link.id) == []
    [stored] = await changes_of(db, lumen.id)
    assert stored.coding_started_at == frozen_clock.current


async def test_tasks_file_keeps_the_reason_of_an_expired_link(
    client, db, frozen_clock, lumen, change, factory
):
    await factory.link(change=change, questions=[1])
    frozen_clock.advance(timedelta(days=7, minutes=1))

    await upload(client, lumen.plain_token, change.name, upload_body([TASKS], QUESTIONS))

    [row] = await link_rows(db, change.id)
    assert row.close_reason == "expired"


async def test_later_upload_with_tasks_does_not_close_a_later_link(
    client, db, frozen_clock, lumen, change, factory
):
    await upload(client, lumen.plain_token, change.name, upload_body([TASKS], QUESTIONS))
    started = frozen_clock.current
    frozen_clock.advance(timedelta(hours=1))
    later = await factory.link(change=change, questions=[11])

    response = await upload(client, lumen.plain_token, change.name, upload_body([TASKS], QUESTIONS))

    assert response.status_code == 200
    [row] = await link_rows(db, change.id)
    assert row.id == later.id and row.closed_at is None
    assert await open_link_questions(db, later.id) == [11]
    [stored] = await changes_of(db, lumen.id)
    assert stored.coding_started_at == started


async def test_first_upload_with_tasks_starts_coding(client, db, frozen_clock, lumen):
    response = await upload(client, lumen.plain_token, "brand-new", upload_body([TASKS], []))

    assert response.status_code == 200
    [stored] = await changes_of(db, lumen.id)
    assert stored.coding_started_at == frozen_clock.current


# @scenario change-tracking :: Nested tasks file does not count
async def test_nested_tasks_file_does_not_count(client, db, frozen_clock, lumen, change, factory):
    link = await factory.link(change=change, questions=[1, 2])

    response = await upload(
        client,
        lumen.plain_token,
        change.name,
        upload_body([CLARIFICATIONS, NESTED_TASKS], QUESTIONS),
    )

    assert response.status_code == 200
    [row] = await link_rows(db, change.id)
    assert row.closed_at is None
    assert await open_link_questions(db, link.id) == [1, 2]
    [stored] = await changes_of(db, lumen.id)
    assert stored.coding_started_at is None
