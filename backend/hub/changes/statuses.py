"""The rules of a question's state on the change page (specs/change-tracking).

- A question is answered when it has a sent client answer or a non-blank repository answer.
- Its status is the first that applies: `answered_by_client` (a sent client answer),
  `awaiting_confirmation` (on an open link, with a repository answer), `awaiting_client`
  (on an open link), `answer_in_repository`, `no_answer`.
- "Awaiting the client" counts the questions on an open link without a sent client answer.
"""

import re
from collections.abc import Iterable

ANSWERED_BY_CLIENT = "answered_by_client"
AWAITING_CONFIRMATION = "awaiting_confirmation"
AWAITING_CLIENT = "awaiting_client"
ANSWER_IN_REPOSITORY = "answer_in_repository"
NO_ANSWER = "no_answer"
AWAITING = (AWAITING_CONFIRMATION, AWAITING_CLIENT)

# The letters lead an answer or a recommendation: "A", "A, B", "C — both", "A, X — PDF — …".
_HEAD = re.compile(r"\s+[—–-]\s+|\s*[—–:]\s*")


def has_text(value: str | None) -> bool:
    return bool(value and value.strip())


def status_of(client_answered: bool, repository_answer: str | None, on_open_link: bool) -> str:
    if client_answered:
        return ANSWERED_BY_CLIENT
    if on_open_link:
        return AWAITING_CONFIRMATION if has_text(repository_answer) else AWAITING_CLIENT
    if has_text(repository_answer):
        return ANSWER_IN_REPOSITORY
    return NO_ANSWER


def is_answered(client_answered: bool, repository_answer: str | None) -> bool:
    return client_answered or has_text(repository_answer)


def letters_of(text: str | None, letters: Iterable[str]) -> list[str]:
    """The option letters a repository answer or a recommendation leads with; none when
    its head is not a list of the question's letters."""
    if not has_text(text):
        return []
    head = _HEAD.split(text.strip(), maxsplit=1)[0]
    known = set(letters)
    found = [part.strip() for part in head.split(",")]
    if not found or any(part not in known for part in found):
        return []
    return list(dict.fromkeys(found))
