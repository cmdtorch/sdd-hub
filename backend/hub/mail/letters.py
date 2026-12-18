"""The letters of the Hub: a sign-in link and an invitation, each in RU/EN/AZ.

A sign-in letter is in the language of the page it was requested from; an invitation in the
language of the administrator who sent it (localization spec, "Email language").
"""

from hub.mail.language import DEFAULT_LANGUAGE, LANGUAGES
from hub.mail.sender import send_mail
from hub.mail.templates import INVITATION, SIGN_IN
from hub.settings import get_settings


def _language(language: str | None) -> str:
    return language if language in LANGUAGES else DEFAULT_LANGUAGE


def login_url() -> str:
    return get_settings().hub_base_url.rstrip("/") + "/login"


async def send_sign_in_letter(to: str, url: str, language: str | None) -> None:
    lang = _language(language)
    template = SIGN_IN[lang]
    await send_mail(to, template["subject"], template["text"].format(url=url), lang)


async def send_invitation_letter(to: str, url: str, language: str | None, inviter: str) -> None:
    """`inviter`: the name (or email) of the administrator who invites."""
    lang = _language(language)
    template = INVITATION[lang]
    text = template["text"].format(url=url, inviter=inviter, login_url=login_url())
    await send_mail(to, template["subject"], text, lang)
