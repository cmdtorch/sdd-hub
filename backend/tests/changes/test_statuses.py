"""The status and answer rules of a question card (hub.changes.statuses)."""

import pytest

from hub.changes import statuses

LETTERS = ["A", "B", "C", "X"]


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("C", ["C"]),
        ("A, B", ["A", "B"]),
        ("C — both", ["C"]),
        ("A, X — PDF — PDF for the accountant (client)", ["A", "X"]),
        ("B - by the rate", ["B"]),
        ("A: yes", ["A"]),
        ("Yes, all of them", []),
        ("D", []),
        ("", []),
        ("   ", []),
        (None, []),
    ],
)
def test_letters_of(text, expected):
    assert statuses.letters_of(text, LETTERS) == expected


@pytest.mark.parametrize(
    ("client", "repository", "on_open_link", "expected"),
    [
        (True, "A", True, statuses.ANSWERED_BY_CLIENT),
        (False, "A", True, statuses.AWAITING_CONFIRMATION),
        (False, " ", True, statuses.AWAITING_CLIENT),
        (False, "A", False, statuses.ANSWER_IN_REPOSITORY),
        (False, "", False, statuses.NO_ANSWER),
    ],
)
def test_status_of(client, repository, on_open_link, expected):
    assert statuses.status_of(client, repository, on_open_link) == expected
