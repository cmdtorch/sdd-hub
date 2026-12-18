"""Helpers of the client-answering tests: the client API of a link (`/api/client/<token>`)
and the change of the scenarios, uploaded through the kit API.

The change `add-invoice-export` of Lumen CRM holds 7 questions:

1. single choice (A, B), Main
2. multiple choice with a why text and "(select all that apply)", Main (A, B, C, X)
3. single choice with the repository answer "C", Main
4. single choice recommending B, no repository answer, Apply round
5. multiple choice with the repository answer "A, X — finance director", Main
6. single choice with the repository answer "depends on the accountant", Main
7. single choice, Technical round

and files: `proposal.md` (not for clients), `sources/Export mockup.pdf`,
`sources/ui/1C settings.png`, `sources/Roles.md`.
"""

from typing import Any
from urllib.parse import quote

import httpx

from tests.kit.helpers import file_entry, put_blob, upload, upload_body

CHANGE = "add-invoice-export"
LINK_NAME = "Invoice export: details"

PDF = b"%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n"
PNG = b"\x89PNG\r\n\x1a\n" + bytes(range(64))
ROLES = b"# Roles\n\n- Accountant\n- Finance director\n"
PROPOSAL = b"# Proposal\n\nInternal notes of the team.\n"

FILES = {
    "proposal.md": PROPOSAL,
    "sources/Export mockup.pdf": PDF,
    "sources/ui/1C settings.png": PNG,
    "sources/Roles.md": ROLES,
}
MATERIALS = ["sources/Export mockup.pdf", "sources/ui/1C settings.png", "sources/Roles.md"]

AB = [{"letter": "A", "text": "Yes"}, {"letter": "B", "text": "No"}]
ABC = AB + [{"letter": "C", "text": "Both"}]


def kit_question(number: int, **fields: Any) -> dict[str, Any]:
    body = {
        "number": number,
        "round": "Main",
        "text": f"Question {number}?",
        "why": None,
        "multiple": False,
        "options": AB,
        "recommended": None,
        "answer": "",
        "followUpOf": [],
    }
    body.update(fields)
    return body


def questions(**changes: dict[str, Any]) -> list[dict[str, Any]]:
    """The 7 questions of the scenarios; `q2={...}` overrides fields of question 2, and
    `q7=None` drops question 7."""
    base = {
        1: kit_question(1, text="Who exports the invoices?"),
        2: kit_question(
            2,
            text="Which formats does the export offer? (select all that apply)",
            why="The export screen lists one button per format.",
            multiple=True,
            options=[
                {"letter": "A", "text": "CSV"},
                {"letter": "B", "text": "XLSX"},
                {"letter": "C", "text": "PDF"},
                {"letter": "X", "text": "Other"},
            ],
        ),
        3: kit_question(3, text="Which invoices are exported?", options=ABC, answer="C"),
        4: kit_question(4, round="Apply", text="Show the logo?", recommended="B"),
        5: kit_question(
            5,
            text="Who approves the export? (select all that apply)",
            multiple=True,
            options=[
                {"letter": "A", "text": "Accountant"},
                {"letter": "B", "text": "Manager"},
                {"letter": "X", "text": "Other"},
            ],
            answer="A, X — finance director",
        ),
        6: kit_question(6, text="Round the totals?", answer="depends on the accountant"),
        7: kit_question(7, round="Technical", text="Which encoding does 1C read?"),
    }
    for key, value in changes.items():
        number = int(key.removeprefix("q"))
        if value is None:
            base.pop(number)
        else:
            base[number] = {**base[number], **value}
    return [base[n] for n in sorted(base)]


async def upload_change(
    client: httpx.AsyncClient, token: str, qs: list[dict] | None = None, extra_files=()
) -> httpx.Response:
    files = [file_entry(path, data) for path, data in FILES.items()]
    files += [file_entry(path, data) for path, data in extra_files]
    response = await upload(
        client, token, CHANGE, upload_body(files=files, questions=qs or questions())
    )
    assert response.status_code == 200, response.text
    return response


async def upload_blobs(client: httpx.AsyncClient, token: str, missing: list[str]) -> None:
    from tests.kit.helpers import sha

    by_sha = {sha(data): data for data in FILES.values()}
    for digest in missing:
        response = await put_blob(client, token, digest, by_sha[digest])
        assert response.status_code == 204, response.text


# --- the client API ---------------------------------------------------------------------


def base(token: str) -> str:
    return f"/api/client/{quote(token, safe='')}"


async def link_page(client: httpx.AsyncClient, token: str) -> httpx.Response:
    return await client.get(base(token))


async def answer(
    client: httpx.AsyncClient,
    token: str,
    number: int,
    letters=(),
    other: str | None = None,
    note: str | None = None,
) -> httpx.Response:
    body = {"letters": list(letters), "other": other, "note": note}
    return await client.put(f"{base(token)}/questions/{number}/answer", json=body)


async def send(client: httpx.AsyncClient, token: str) -> httpx.Response:
    return await client.post(f"{base(token)}/send")


async def material(client: httpx.AsyncClient, token: str, path: str) -> httpx.Response:
    return await client.get(f"{base(token)}/files/{quote(path, safe='/')}")


def by_number(page: dict) -> dict[int, dict]:
    return {q["number"]: q for q in page["questions"]}
