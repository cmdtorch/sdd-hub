"""The language of a letter: the page language when given, else the browser's, else English."""

from typing import Literal

Language = Literal["ru", "en", "az"]
LANGUAGES: tuple[Language, ...] = ("ru", "en", "az")
DEFAULT_LANGUAGE: Language = "en"


def _from_accept_language(header: str) -> Language | None:
    """The supported language the browser prefers most (`Accept-Language`, with q-values)."""
    choices: list[tuple[float, int, Language]] = []
    for index, part in enumerate(header.split(",")):
        tag, *params = [p.strip() for p in part.split(";")]
        primary = tag.split("-")[0].lower()
        if primary not in LANGUAGES:
            continue
        quality = 1.0
        for param in params:
            name, _, value = param.partition("=")
            if name.strip().lower() == "q":
                try:
                    quality = float(value)
                except ValueError:
                    quality = 0.0
        if quality > 0:
            choices.append((-quality, index, primary))  # type: ignore[arg-type]
    return min(choices)[2] if choices else None


def pick_language(explicit: str | None, accept_language: str | None) -> Language:
    if explicit in LANGUAGES:
        return explicit  # type: ignore[return-value]
    return _from_accept_language(accept_language or "") or DEFAULT_LANGUAGE
