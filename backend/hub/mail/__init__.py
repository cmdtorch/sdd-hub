"""Email of the Hub: the SMTP sender and the letters in Russian, English and Azerbaijani."""

from hub.mail.language import LANGUAGES, pick_language
from hub.mail.sender import MailError, send_mail

__all__ = ["LANGUAGES", "MailError", "pick_language", "send_mail"]
