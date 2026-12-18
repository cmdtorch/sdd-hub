"""Project addresses (`/p/{slug}`): made once from the name at creation, unique, never
changed afterwards (the kit is given change addresses built on them)."""

import re
import unicodedata

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hub.models import Project

SLUG_MAX = 60


def slugify(name: str) -> str:
    """Lower-case ASCII words joined by `-`; `project` when nothing is left."""
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_name.lower()).strip("-")
    return slug[:SLUG_MAX].strip("-") or "project"


async def free_slug(session: AsyncSession, name: str) -> str:
    """The slug of `name`, or `<slug>-2`, `<slug>-3`, … when it is taken."""
    base = slugify(name)
    taken = set(
        await session.scalars(
            select(Project.slug).where(
                (Project.slug == base) | Project.slug.startswith(base + "-", autoescape=True)
            )
        )
    )
    if base not in taken:
        return base
    n = 2
    while f"{base}-{n}" in taken:
        n += 1
    return f"{base}-{n}"
