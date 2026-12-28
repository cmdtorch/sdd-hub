"""How much time a client link has left, for the developer's list of links.

A link is open when `closed_at` is null and now < `expires_at` (see `links_lifetime`).
"""

from datetime import datetime

from hub import clock
from hub.models import Link


def days_left(link: Link, now: datetime | None = None) -> int:
    """Whole days until the link expires; 0 for a closed or an expired link."""
    now = now or clock.now()
    if link.closed_at is not None or now >= link.expires_at:
        return 0
    return (link.expires_at - now).seconds // 86400
