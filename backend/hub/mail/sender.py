"""Sending a letter through the SMTP server of the configuration (design.md, Email)."""

from email.message import EmailMessage

import aiosmtplib

from hub.settings import get_settings


class MailError(Exception):
    """The SMTP server could not be reached or refused the letter."""


async def send_mail(to: str, subject: str, text: str, language: str | None = None) -> None:
    settings = get_settings()
    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = to
    message["Subject"] = subject
    message.set_content(text)  # clears Content-* headers: set the language after it
    if language:
        message["Content-Language"] = language

    try:
        await aiosmtplib.send(
            message,
            hostname=settings.smtp_host,
            port=settings.smtp_port,
            username=settings.smtp_user or None,
            password=settings.smtp_password or None,
            timeout=30,
        )
    except (aiosmtplib.SMTPException, OSError) as error:
        raise MailError(str(error)) from error
