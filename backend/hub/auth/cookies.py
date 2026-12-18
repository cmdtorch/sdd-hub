"""Cookie attributes shared by the session and CSRF cookies."""

from hub.settings import get_settings


def secure_cookies() -> bool:
    """`Secure` cookies when the Hub is served over HTTPS."""
    return get_settings().hub_base_url.lower().startswith("https://")
