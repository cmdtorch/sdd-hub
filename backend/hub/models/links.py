"""Client links, their questions and files, drafts and sent client answers."""

from datetime import datetime
from typing import Any

from sqlalchemy import ForeignKey, Index, String, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column

from hub import clock
from hub.models.base import Base, created_at

CLOSE_REASONS = ("manual", "expired", "archived", "coding", "project archived")


class Link(Base):
    """A client link. Open when `closed_at` is null and now < `expires_at`."""

    __tablename__ = "links"

    id: Mapped[int] = mapped_column(primary_key=True)
    change_id: Mapped[int] = mapped_column(ForeignKey("changes.id", ondelete="CASCADE"), index=True)
    author_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    token: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = created_at()
    expires_at: Mapped[datetime]
    closed_at: Mapped[datetime | None]
    close_reason: Mapped[str | None] = mapped_column(String(32))
    closed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))


class LinkQuestion(Base):
    """A question on a link.

    `open` mirrors the link being open and is set to false in the same transaction that
    closes the link; the partial unique index keeps a question on at most one open link.
    """

    __tablename__ = "link_questions"
    __table_args__ = (
        Index(
            "uq_link_questions_open_question",
            "change_id",
            "question_number",
            unique=True,
            postgresql_where=text("open"),
        ),
    )

    link_id: Mapped[int] = mapped_column(
        ForeignKey("links.id", ondelete="CASCADE"), primary_key=True
    )
    question_number: Mapped[int] = mapped_column(primary_key=True)
    change_id: Mapped[int] = mapped_column(ForeignKey("changes.id", ondelete="CASCADE"))
    open: Mapped[bool] = mapped_column(default=True)


class LinkFile(Base):
    __tablename__ = "link_files"

    link_id: Mapped[int] = mapped_column(
        ForeignKey("links.id", ondelete="CASCADE"), primary_key=True
    )
    path: Mapped[str] = mapped_column(Text, primary_key=True)


class Draft(Base):
    """A client's unsent choice; never shown to the team."""

    __tablename__ = "drafts"
    __table_args__ = (UniqueConstraint("link_id", "question_number"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    link_id: Mapped[int] = mapped_column(ForeignKey("links.id", ondelete="CASCADE"))
    question_number: Mapped[int]
    letters: Mapped[list[str]] = mapped_column(default=list)
    other: Mapped[str | None] = mapped_column(Text)
    note: Mapped[str | None] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(default=clock.now, onupdate=clock.now)


class ClientAnswer(Base):
    """A sent client answer; every client edit gets a new `answer_id`."""

    __tablename__ = "client_answers"
    __table_args__ = (UniqueConstraint("link_id", "question_number"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    link_id: Mapped[int] = mapped_column(ForeignKey("links.id", ondelete="CASCADE"))
    question_number: Mapped[int]
    answer_id: Mapped[str] = mapped_column(String(32), unique=True)
    letters: Mapped[list[str]] = mapped_column(default=list)
    other: Mapped[str | None] = mapped_column(Text)
    note: Mapped[str | None] = mapped_column(Text)
    asked: Mapped[dict[str, Any]] = mapped_column(default=dict)
    sent_at: Mapped[datetime] = created_at()
    pulled_answer_id: Mapped[str | None] = mapped_column(String(32))
