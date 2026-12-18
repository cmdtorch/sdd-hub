"""Secret tokens: generation and the SHA-256 hash stored instead of the token."""

import hashlib
import secrets


def hash_token(token: str) -> str:
    """The hex SHA-256 of a token, as stored in the database."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def new_project_token() -> str:
    """`hub_` + 32 random bytes in base64url (design.md, Tokens and secrets)."""
    return "hub_" + secrets.token_urlsafe(32)


def new_link_token() -> str:
    """24 random bytes in base64url, used in the link address `/l/<token>`."""
    return secrets.token_urlsafe(24)


def new_answer_id() -> str:
    """`a-` + 12 random hex characters: the id of one client answer (design.md, Kit API)."""
    return "a-" + secrets.token_hex(6)
