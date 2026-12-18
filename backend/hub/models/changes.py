"""Changes uploaded by the kit: files, questions and blobs."""

from datetime import datetime
from typing import Any

from sqlalchemy import BigInteger, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from hub.models.base import Base, created_at


class Change(Base):
    __tablename__ = "changes"
    __table_args__ = (UniqueConstraint("project_id", "name"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(200))
    branch: Mapped[str | None] = mapped_column(String(500))
    schema: Mapped[str | None] = mapped_column(String(100))
    kit_version: Mapped[str | None] = mapped_column(String(50))
    created_at: Mapped[datetime] = created_at()
    last_upload_at: Mapped[datetime | None]
    archived_at: Mapped[datetime | None]
    coding_started_at: Mapped[datetime | None]


class ChangeFile(Base):
    __tablename__ = "change_files"
    __table_args__ = (UniqueConstraint("change_id", "path"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    change_id: Mapped[int] = mapped_column(ForeignKey("changes.id", ondelete="CASCADE"))
    path: Mapped[str] = mapped_column(Text)
    sha256: Mapped[str] = mapped_column(String(64))
    size: Mapped[int] = mapped_column(BigInteger)


class Question(Base):
    """A question of a change as in the latest upload (`present=false` when dropped)."""

    __tablename__ = "questions"
    __table_args__ = (UniqueConstraint("change_id", "number"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    change_id: Mapped[int] = mapped_column(ForeignKey("changes.id", ondelete="CASCADE"))
    number: Mapped[int]
    round: Mapped[str] = mapped_column(String(200))
    text: Mapped[str] = mapped_column(Text)
    why: Mapped[str | None] = mapped_column(Text)
    multiple: Mapped[bool] = mapped_column(default=False)
    options: Mapped[list[Any]] = mapped_column(default=list)
    recommended: Mapped[str | None] = mapped_column(Text)
    answer: Mapped[str] = mapped_column(Text, default="")
    follow_up_of: Mapped[list[int]] = mapped_column(default=list)
    synced: Mapped[str | None] = mapped_column(Text)
    present: Mapped[bool] = mapped_column(default=True)


class Blob(Base):
    """A stored file body, per project."""

    __tablename__ = "blobs"
    __table_args__ = (UniqueConstraint("project_id", "sha256"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    sha256: Mapped[str] = mapped_column(String(64))
    size: Mapped[int] = mapped_column(BigInteger)
    stored_path: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = created_at()
