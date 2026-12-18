"""Shared fixtures.

- Every test runs with test settings: `DATABASE_URL` is the test database, `BLOB_DIR` a
  temporary folder, SMTP the in-process sink. `settings` returns them.
- `db`: an `AsyncSession` on the test database, migrated once per session (from an empty
  schema, through Alembic) and truncated before each test. `client` uses the same database.
- `factory`: factories for users, teams, projects, changes and links (tests/factories.py).
- `frozen_clock`: freezes `hub.clock.now()`; `set()` and `advance()` move it.
- `smtp_sink`: the letters sent during the test.
"""

import email
import email.policy
import socket
from collections.abc import AsyncIterator, Iterator
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from email.message import EmailMessage
from pathlib import Path

import httpx
import pytest
from aiosmtpd.controller import Controller
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub import db as hub_db
from hub.main import create_app
from hub.models import Base
from hub.settings import Settings, get_settings
from tests.factories import Factory

BACKEND_DIR = Path(__file__).resolve().parents[1]
TEST_DATABASE_URL = get_settings().test_database_url


# --- SMTP sink -----------------------------------------------------------------------


@dataclass
class Letter:
    sender: str
    recipients: list[str]
    message: EmailMessage

    @property
    def subject(self) -> str:
        return str(self.message["Subject"] or "")

    @property
    def text(self) -> str:
        """The plain-text body (or the first body part)."""
        part = self.message.get_body(preferencelist=("plain", "html"))
        return part.get_content() if part is not None else ""


@dataclass
class SmtpSink:
    host: str
    port: int
    messages: list[Letter] = field(default_factory=list)

    async def handle_DATA(self, server, session, envelope):  # noqa: N802 (aiosmtpd hook)
        message = email.message_from_bytes(envelope.content, policy=email.policy.default)
        self.messages.append(Letter(envelope.mail_from, list(envelope.rcpt_tos), message))
        return "250 OK"

    def to(self, address: str) -> list[Letter]:
        return [m for m in self.messages if address in m.recipients]


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session")
def _smtp_server() -> Iterator[SmtpSink]:
    sink = SmtpSink(host="127.0.0.1", port=_free_port())
    controller = Controller(sink, hostname=sink.host, port=sink.port)
    controller.start()
    yield sink
    controller.stop()


@pytest.fixture
def smtp_sink(_smtp_server: SmtpSink) -> SmtpSink:
    """Letters sent during this test (`.messages`, `.to(address)`)."""
    _smtp_server.messages.clear()
    return _smtp_server


# --- settings --------------------------------------------------------------------------


@pytest.fixture(autouse=True)
def _test_env(monkeypatch, tmp_path: Path, _smtp_server: SmtpSink) -> Iterator[None]:
    blob_dir = tmp_path / "blobs"
    blob_dir.mkdir()
    monkeypatch.setenv("DATABASE_URL", TEST_DATABASE_URL)
    monkeypatch.setenv("BLOB_DIR", str(blob_dir))
    monkeypatch.setenv("HUB_BASE_URL", "http://testserver")
    monkeypatch.setenv("SMTP_HOST", _smtp_server.host)
    monkeypatch.setenv("SMTP_PORT", str(_smtp_server.port))
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def settings() -> Settings:
    return get_settings()


@pytest.fixture
def blob_dir(settings: Settings) -> Path:
    """A temporary, empty `BLOB_DIR` of this test."""
    return settings.blob_dir


# --- clock ----------------------------------------------------------------------------


class FrozenClock:
    def __init__(self, start: datetime) -> None:
        self.current = start

    def __call__(self) -> datetime:
        return self.current

    def set(self, at: datetime) -> None:
        self.current = at

    def advance(self, delta: timedelta) -> None:
        self.current += delta


@pytest.fixture
def frozen_clock() -> Iterator[FrozenClock]:
    """Freezes `hub.clock.now()` at 2026-03-02 10:00 UTC until moved."""
    frozen = FrozenClock(datetime(2026, 3, 2, 10, 0, tzinfo=UTC))
    clock.set_clock(frozen)
    yield frozen
    clock.set_clock(None)


# --- database --------------------------------------------------------------------------


@pytest.fixture(scope="session")
def _migrated_database() -> None:
    """Empty the test database and migrate it to head through Alembic."""
    engine = create_engine(TEST_DATABASE_URL)
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE"))
        conn.execute(text("CREATE SCHEMA public"))
    engine.dispose()

    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.attributes["url"] = TEST_DATABASE_URL
    config.attributes["configure_logger"] = False
    command.upgrade(config, "head")


@pytest.fixture(scope="session")
async def _engine(_migrated_database):
    engine = hub_db.configure(TEST_DATABASE_URL)
    yield engine
    await hub_db.dispose()


TABLES = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)


@pytest.fixture
async def db(_engine) -> AsyncIterator[AsyncSession]:
    """A session on the migrated test database; every table is emptied before the test."""
    async with _engine.begin() as conn:
        await conn.execute(text(f"TRUNCATE {TABLES} RESTART IDENTITY CASCADE"))
    async with hub_db.get_sessionmaker()() as session:
        yield session


@pytest.fixture
def factory(db: AsyncSession) -> Factory:
    return Factory(db)


# --- app -------------------------------------------------------------------------------


@pytest.fixture
async def client(db: AsyncSession) -> AsyncIterator[httpx.AsyncClient]:
    app = create_app()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as c:
        yield c
