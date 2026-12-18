"""Users, sign-in tokens and sessions."""

from datetime import datetime

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column

from hub.models.base import Base, created_at

ROLES = ("developer", "admin")
ACCESS = ("open", "closed")
LANGUAGES = ("ru", "en", "az")
TOKEN_PURPOSES = ("sign_in", "invitation")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        Index("uq_users_email_lower", text("lower(email)"), unique=True),
        CheckConstraint("role IN ('developer', 'admin')", name="role"),
        CheckConstraint("access IN ('open', 'closed')", name="access"),
        CheckConstraint("language IS NULL OR language IN ('ru', 'en', 'az')", name="language"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320))
    name: Mapped[str] = mapped_column(String(200), default="")
    role: Mapped[str] = mapped_column(String(16), default="developer")
    access: Mapped[str] = mapped_column(String(16), default="open")
    language: Mapped[str | None] = mapped_column(String(8))
    created_at: Mapped[datetime] = created_at()
    last_sign_in_at: Mapped[datetime | None]
    access_closed_at: Mapped[datetime | None]


class SignInToken(Base):
    """A single-use sign-in or invitation token, stored as a SHA-256 hash."""

    __tablename__ = "sign_in_tokens"
    __table_args__ = (CheckConstraint("purpose IN ('sign_in', 'invitation')", name="purpose"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(16))
    created_at: Mapped[datetime] = created_at()
    expires_at: Mapped[datetime]
    used_at: Mapped[datetime | None]


class Session(Base):
    """A server-side session; the signed cookie holds its id."""

    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = created_at()
    expires_at: Mapped[datetime]
    revoked_at: Mapped[datetime | None]
