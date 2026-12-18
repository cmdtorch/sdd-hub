"""Data model: the one-open-link index and the shared test fixtures."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from hub import clock
from hub.models import LinkQuestion, Project


async def test_second_open_link_with_same_question_fails(db, factory):
    change = await factory.change()
    await factory.link(change=change, questions=[1, 2])

    with pytest.raises(IntegrityError):
        await factory.link(change=change, questions=[2, 3])


async def test_closed_link_does_not_hold_its_questions(db, factory):
    change = await factory.change()
    await factory.link(change=change, questions=[1], closed=True)
    await factory.link(change=change, questions=[1], closed=True)

    link = await factory.link(change=change, questions=[1])

    rows = (await db.scalars(select(LinkQuestion).where(LinkQuestion.change_id == change.id))).all()
    assert len(rows) == 3
    assert [r.link_id for r in rows if r.open] == [link.id]


async def test_closing_a_link_frees_its_questions(db, factory):
    change = await factory.change()
    first = await factory.link(change=change, questions=[1])

    await factory.close_link(first, reason="manual")
    second = await factory.link(change=change, questions=[1])

    assert second.id != first.id


async def test_same_question_number_on_another_change_is_free(db, factory):
    project = await factory.project()
    one = await factory.change(project=project, name="one")
    two = await factory.change(project=project, name="two")
    await factory.link(change=one, questions=[1])

    await factory.link(change=two, questions=[1])


async def test_fixture_creates_and_reads_back_a_project(db, factory):
    owner = await factory.user(email="anna@example.com", name="Anna Petrova")
    project = await factory.project(name="Lumen CRM", owner=owner, token="hub_secret-token")

    db.expunge_all()
    stored = await db.scalar(select(Project).where(Project.slug == "lumen-crm"))

    assert stored is not None
    assert stored.id == project.id
    assert stored.name == "Lumen CRM"
    assert stored.owner_id == owner.id
    assert stored.token_hash == factory.token_hash("hub_secret-token")
    assert stored.token_last4 == "oken"


async def test_tables_are_empty_at_the_start_of_each_test(db):
    assert (await db.scalars(select(Project))).all() == []


def test_clock_is_controllable(frozen_clock):
    start = datetime(2026, 3, 1, 9, 0, tzinfo=UTC)
    frozen_clock.set(start)
    assert clock.now() == start

    frozen_clock.advance(timedelta(days=7))
    assert clock.now() == start + timedelta(days=7)


def test_blob_dir_is_temporary(blob_dir, settings):
    assert blob_dir.is_dir()
    assert list(blob_dir.iterdir()) == []
    assert settings.blob_dir == blob_dir


async def test_smtp_sink_captures_letters(smtp_sink, settings):
    import aiosmtplib

    await aiosmtplib.send(
        "Subject: Hello\r\n\r\nBody",
        sender="hub@localhost",
        recipients=["anna@example.com"],
        hostname=settings.smtp_host,
        port=settings.smtp_port,
    )

    assert len(smtp_sink.messages) == 1
    letter = smtp_sink.messages[0]
    assert letter.recipients == ["anna@example.com"]
    assert letter.message["Subject"] == "Hello"
