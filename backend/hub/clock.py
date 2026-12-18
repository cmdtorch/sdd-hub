"""The application clock.

All code reads the current time through `now()`, so tests can freeze and move it
(`set_clock`, the `frozen_clock` fixture).
"""

from collections.abc import Callable
from datetime import UTC, datetime


def _system_now() -> datetime:
    return datetime.now(UTC)


_source: Callable[[], datetime] = _system_now


def now() -> datetime:
    """The current time, timezone-aware (UTC)."""
    return _source()


def set_clock(source: Callable[[], datetime] | None) -> None:
    """Replace the time source; `None` restores the system clock."""
    global _source
    _source = source or _system_now
