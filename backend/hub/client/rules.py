"""The rules of a client's answer (specs/client-answering).

- A choice counts as an answer when it holds a letter and, when it holds Other (`X`), a
  non-blank Other text.
- A team answer is the question's repository answer: the option letters at its start,
  separated by commas, before " — "; the text after " — " fills Other when X is among them.
  A recommendation is never shown to the client.
- A draft follows the latest upload: letters of removed options leave it, and a draft of
  several letters is emptied when the question becomes single choice.
"""

import re
from dataclasses import dataclass
from typing import Any

from hub.changes import statuses
from hub.models import Question

OTHER = "X"
MAX_TEXT = 5000
_SELECT_ALL = re.compile(r"\s*\(select all that apply\)", re.IGNORECASE)
_HEAD = re.compile(r"\s+[—–-]\s+|\s*[—–:]\s*")
ROUND_KINDS = {"main": "general", "technical": "technical"}


@dataclass(frozen=True)
class Choice:
    letters: list[str]
    other: str | None = None
    note: str | None = None

    @property
    def complete(self) -> bool:
        return bool(self.letters) and (OTHER not in self.letters or bool(self.other))

    @property
    def empty(self) -> bool:
        return not self.letters and self.other is None and self.note is None

    def body(self) -> dict[str, Any]:
        return {"letters": list(self.letters), "other": self.other, "note": self.note}


def clean_text(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


def option_letters(question: Question) -> list[str]:
    return [o.get("letter") for o in question.options or [] if o.get("letter")]


def round_kind(round_name: str | None) -> str:
    """`general` (Main), `technical` (Technical) or `clarification` (Apply and others)."""
    return ROUND_KINDS.get((round_name or "").strip().lower(), "clarification")


def client_text(text: str) -> str:
    """The question text without "(select all that apply)"."""
    return re.sub(r"\s{2,}", " ", _SELECT_ALL.sub("", text or "")).strip()


def team_answer(question: Question) -> dict[str, Any] | None:
    """The repository answer as the client card shows it, or None when blank."""
    text = question.answer or ""
    if not statuses.has_text(text):
        return None
    text = text.strip()
    letters = statuses.letters_of(text, option_letters(question))
    other = None
    if OTHER in letters:
        parts = _HEAD.split(text, maxsplit=1)
        other = clean_text(parts[1]) if len(parts) > 1 else None
    return {"text": text, "letters": letters, "other": other}


def follow_upload(choice: Choice, question: Question) -> Choice:
    """A draft as the latest upload of its question leaves it."""
    known = option_letters(question)
    letters = [letter for letter in choice.letters if letter in known]
    if not question.multiple and len(letters) > 1:
        return Choice([], None, None)
    other = choice.other if OTHER in letters else None
    return Choice(letters, other, choice.note)


class InvalidChoice(ValueError):
    def __init__(self, message: str, field: str) -> None:
        super().__init__(message)
        self.message = message
        self.field = field


def parse_choice(question: Question, letters: list[str], other: str | None, note: str | None):
    """The client's choice in option order; `InvalidChoice` for an unknown letter, several
    letters on a single-choice question or a text too long."""
    known = option_letters(question)
    chosen = set()
    for letter in letters:
        if letter not in known:
            raise InvalidChoice(f"Unknown option {letter}", "letters")
        chosen.add(letter)
    if not question.multiple and len(chosen) > 1:
        raise InvalidChoice("Choose one option", "letters")
    for field, value in (("other", other), ("note", note)):
        if value is not None and len(value) > MAX_TEXT:
            raise InvalidChoice(f"At most {MAX_TEXT} characters", field)
    ordered = [letter for letter in known if letter in chosen]
    return Choice(ordered, clean_text(other) if OTHER in ordered else None, clean_text(note))
