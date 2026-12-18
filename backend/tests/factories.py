"""Factories for test data. Use them through the `factory` fixture.

Every method commits, so the rows are visible to the app under test (its own sessions).
On a database error the session is rolled back and the error re-raised.
"""

import itertools
import re
from collections.abc import Iterable
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession

from hub import clock
from hub.models import (
    Change,
    ChangeFile,
    Draft,
    Link,
    LinkFile,
    LinkQuestion,
    Project,
    ProjectMember,
    ProjectTeam,
    Question,
    Team,
    TeamMember,
    User,
)
from hub.tokens import hash_token, new_link_token, new_project_token

LINK_LIFETIME = timedelta(days=7)


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "project"


class Factory:
    token_hash = staticmethod(hash_token)

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self._seq = itertools.count(1)

    def _n(self) -> int:
        return next(self._seq)

    async def _save(self, *objects: Any) -> None:
        self.session.add_all(objects)
        try:
            await self.session.commit()
        except DBAPIError:
            await self.session.rollback()
            raise

    async def user(
        self,
        email: str | None = None,
        name: str | None = None,
        role: str = "developer",
        access: str = "open",
        language: str | None = None,
        **fields: Any,
    ) -> User:
        n = self._n()
        user = User(
            email=email or f"user{n}@example.com",
            name=name if name is not None else f"User {n}",
            role=role,
            access=access,
            language=language,
            **fields,
        )
        await self._save(user)
        return user

    async def admin(self, **fields: Any) -> User:
        return await self.user(role="admin", **fields)

    async def team(
        self, name: str | None = None, members: Iterable[User] = (), **fields: Any
    ) -> Team:
        team = Team(name=name or f"Team {self._n()}", **fields)
        await self._save(team)
        rows = [TeamMember(team_id=team.id, user_id=u.id) for u in members]
        if rows:
            await self._save(*rows)
        return team

    async def project(
        self,
        name: str | None = None,
        owner: User | None = None,
        token: str | None = None,
        slug: str | None = None,
        members: Iterable[User] = (),
        teams: Iterable[Team] = (),
        **fields: Any,
    ) -> Project:
        """A project; `token` is the plain kit token (stored hashed). Read it back as
        `project.plain_token`."""
        name = name or f"Project {self._n()}"
        owner = owner or await self.user()
        token = token or new_project_token()
        project = Project(
            name=name,
            slug=slug or slugify(name),
            owner_id=owner.id,
            token_hash=hash_token(token),
            token_last4=token[-4:],
            **fields,
        )
        await self._save(project)
        rows: list[Any] = [ProjectMember(project_id=project.id, user_id=u.id) for u in members]
        rows += [ProjectTeam(project_id=project.id, team_id=t.id) for t in teams]
        if rows:
            await self._save(*rows)
        project.plain_token = token  # type: ignore[attr-defined]
        return project

    async def change(
        self,
        project: Project | None = None,
        name: str | None = None,
        questions: int | Iterable[dict[str, Any]] = 0,
        files: Iterable[tuple[str, str, int]] = (),
        **fields: Any,
    ) -> Change:
        """A change. `questions` is a count (questions 1..n with two options) or a list of
        `Question` field dicts; `files` are `(path, sha256, size)`."""
        project = project or await self.project()
        fields.setdefault("last_upload_at", clock.now())
        change = Change(project_id=project.id, name=name or f"change-{self._n()}", **fields)
        await self._save(change)

        if isinstance(questions, int):
            questions = [{"number": i} for i in range(1, questions + 1)]
        rows: list[Any] = [self._question(change, q) for q in questions]
        rows += [
            ChangeFile(change_id=change.id, path=p, sha256=sha, size=size) for p, sha, size in files
        ]
        if rows:
            await self._save(*rows)
        return change

    @staticmethod
    def _question(change: Change, fields: dict[str, Any]) -> Question:
        number = fields["number"]
        values: dict[str, Any] = {
            "round": "Main",
            "text": f"Question {number}?",
            "options": [{"letter": "A", "text": "Yes"}, {"letter": "B", "text": "No"}],
        }
        values.update(fields)
        return Question(change_id=change.id, **values)

    async def link(
        self,
        change: Change | None = None,
        questions: Iterable[int] = (1,),
        files: Iterable[str] = (),
        name: str | None = None,
        author: User | None = None,
        closed: bool = False,
        close_reason: str = "manual",
        created_at: datetime | None = None,
        expires_at: datetime | None = None,
        token: str | None = None,
    ) -> Link:
        """A link holding `questions` (numbers) and `files` (paths). The plain token is
        `link.token`."""
        change = change or await self.change(questions=max(questions, default=1))
        created_at = created_at or clock.now()
        link = Link(
            change_id=change.id,
            author_id=author.id if author else None,
            name=name or f"Link {self._n()}",
            token=token or new_link_token(),
            created_at=created_at,
            expires_at=expires_at or created_at + LINK_LIFETIME,
            closed_at=clock.now() if closed else None,
            close_reason=close_reason if closed else None,
        )
        self.session.add(link)
        try:
            await self.session.flush()
            self.session.add_all(
                [
                    LinkQuestion(
                        link_id=link.id, change_id=change.id, question_number=n, open=not closed
                    )
                    for n in questions
                ]
                + [LinkFile(link_id=link.id, path=p) for p in files]
            )
            await self.session.commit()
        except DBAPIError:
            await self.session.rollback()
            raise
        return link

    async def close_link(self, link: Link, reason: str = "manual", by: User | None = None) -> Link:
        """Close a link the way the app must: the link and its questions in one transaction."""
        from sqlalchemy import update

        link.closed_at = clock.now()
        link.close_reason = reason
        link.closed_by_id = by.id if by else None
        await self.session.execute(
            update(LinkQuestion).where(LinkQuestion.link_id == link.id).values(open=False)
        )
        await self._save(link)
        return link

    async def draft(
        self,
        link: Link,
        number: int,
        letters: Iterable[str] = ("A",),
        other: str | None = None,
        note: str | None = None,
    ) -> Draft:
        """A client's unsent choice on `link` (never shown to the team)."""
        draft = Draft(
            link_id=link.id, question_number=number, letters=list(letters), other=other, note=note
        )
        await self._save(draft)
        return draft
