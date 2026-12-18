"""Letters in the language of the page (localization spec, "Email language").

The scenario "Invitation language" needs invitations (task group 6); these tests cover the
sign-in letter half of the requirement and the invitation templates it will send.
"""

import pytest

from hub.mail import letters
from hub.mail.language import pick_language
from tests.auth.helpers import link_token, request_link

SUBJECTS = {"ru": "Вход в Hub", "en": "Sign in to the Hub", "az": "Hub-a giriş"}
BODY_WORDS = {"ru": "Ссылка действует 24 часа", "en": "valid for 24 hours", "az": "24 saat"}


@pytest.mark.parametrize("language", ["ru", "en", "az"])
async def test_sign_in_letter_in_the_page_language(client, factory, smtp_sink, language):
    await factory.user(email="igor@lumen.dev")

    response = await request_link(client, "igor@lumen.dev", language=language)

    assert response.status_code == 200
    letter = smtp_sink.to("igor@lumen.dev")[0]
    assert letter.subject == SUBJECTS[language]
    assert BODY_WORDS[language] in letter.text
    assert link_token(letter)
    assert letter.message["Content-Language"] == language


@pytest.mark.parametrize(
    ("accept", "language"), [("ru-RU,ru;q=0.9,en;q=0.8", "ru"), ("de-DE", "en"), ("az", "az")]
)
async def test_without_a_page_language_the_browser_language_is_used(
    client, factory, smtp_sink, accept, language
):
    await factory.user(email="igor@lumen.dev")

    await request_link(client, "igor@lumen.dev", headers={"Accept-Language": accept})

    assert smtp_sink.to("igor@lumen.dev")[0].subject == SUBJECTS[language]


async def test_unknown_page_language_is_refused(client, factory, smtp_sink):
    await factory.user(email="igor@lumen.dev")

    response = await request_link(client, "igor@lumen.dev", language="de")

    assert response.status_code == 422
    assert smtp_sink.messages == []


async def test_sign_in_remembers_the_page_language(client, factory, smtp_sink, db):
    igor = await factory.user(email="igor@lumen.dev")

    await request_link(client, "igor@lumen.dev", language="az")

    await db.refresh(igor)
    assert igor.language == "az"


@pytest.mark.parametrize(
    ("header", "expected"),
    [
        (None, "en"),
        ("", "en"),
        ("fr-FR, de;q=0.8", "en"),
        ("de-DE, az-Latn-AZ;q=0.7, ru;q=0.5", "az"),
        ("en;q=0.2, ru;q=0.9", "ru"),
    ],
)
def test_pick_language(header, expected):
    assert pick_language(None, header) == expected


@pytest.mark.parametrize(
    ("language", "subject"),
    [
        ("ru", "Приглашение в Hub"),
        ("en", "You are invited to the Hub"),
        ("az", "Hub-a dəvət"),
    ],
)
async def test_invitation_letter_templates(smtp_sink, language, subject):
    await letters.send_invitation_letter(
        "maria@lumen.dev", "http://testserver/login/link?token=abc", language, "Oleg Ivanov"
    )

    letter = smtp_sink.to("maria@lumen.dev")[0]
    assert letter.subject == subject
    assert "Oleg Ivanov" in letter.text
    assert "http://testserver/login/link?token=abc" in letter.text
