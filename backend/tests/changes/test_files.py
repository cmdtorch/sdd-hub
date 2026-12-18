"""Files of a change and their download for developers
(specs/change-tracking: Files of a change)."""

import pytest

from tests.changes.helpers import change_file, change_page, lumen
from tests.kit.helpers import changes_of, file_entry, put_blob, upload, upload_body

MOCKUP_PDF = b"%PDF-1.7 export mockup"
ROLES_MD = "# Роли\n\nВладелец и бухгалтер.\n".encode()
PROPOSAL = b"# Proposal\n"
SCREEN_PNG = b"\x89PNG not uploaded yet"


@pytest.fixture
async def uploaded(client, factory, oleg, billing):
    """add-invoice-export uploaded by the kit with four files; the PNG body is not sent."""
    project = await lumen(factory, oleg, [billing])
    token = project.plain_token
    files = [
        ("proposal.md", PROPOSAL),
        ("sources/Export mockup.pdf", MOCKUP_PDF),
        ("sources/Roles.md", ROLES_MD),
        ("sources/ui/Import settings.png", SCREEN_PNG),
    ]
    body = upload_body([file_entry(p, d) for p, d in files])
    response = await upload(client, token, "add-invoice-export", body)
    assert response.status_code == 200, response.text
    for _, data in files[:3]:
        entry = file_entry("x", data)
        assert (await put_blob(client, token, entry["sha256"], data)).status_code in (200, 201, 204)
    [change] = await changes_of(factory.session, project.id)
    return project, change


def _file(page: dict, path: str) -> dict:
    return next(f for f in page["files"] if f["path"] == path)


async def test_files_listed(browser, anna, uploaded):
    page = (await change_page(await browser(anna), "lumen-crm", "add-invoice-export")).json()

    assert [f["path"] for f in page["files"]] == [
        "proposal.md",
        "sources/Export mockup.pdf",
        "sources/Roles.md",
        "sources/ui/Import settings.png",
    ]
    pdf = _file(page, "sources/Export mockup.pdf")
    assert pdf["size"] == len(MOCKUP_PDF)
    assert pdf["type"] == "pdf"
    assert pdf["kind"] == "pdf"
    assert pdf["uploaded"] is True
    assert pdf["service"] is False
    assert pdf["links"] == []
    assert _file(page, "proposal.md")["kind"] == "markdown"
    assert _file(page, "proposal.md")["service"] is True
    assert _file(page, "sources/ui/Import settings.png")["kind"] == "image"


# @scenario change-tracking :: File opened
async def test_file_opened(browser, anna, uploaded):
    as_anna = await browser(anna)
    page = (await change_page(as_anna, "lumen-crm", "add-invoice-export")).json()
    pdf = _file(page, "sources/Export mockup.pdf")

    response = await change_file(as_anna, "lumen-crm", "add-invoice-export", pdf["path"])

    assert response.status_code == 200
    assert response.content == MOCKUP_PDF
    assert response.headers["content-type"] == "application/pdf"
    disposition = response.headers["content-disposition"]
    assert disposition.startswith("attachment;")
    assert "filename*=UTF-8''Export%20mockup.pdf" in disposition
    assert response.headers["content-security-policy"] == "sandbox"
    assert response.headers["x-content-type-options"] == "nosniff"


async def test_markdown_file_opened(browser, anna, uploaded):
    response = await change_file(
        await browser(anna), "lumen-crm", "add-invoice-export", "sources/Roles.md"
    )

    assert response.status_code == 200
    assert response.content == ROLES_MD
    assert response.headers["content-type"].startswith("text/markdown")


# @scenario change-tracking :: File shown on a link
async def test_file_shown_on_a_link(browser, factory, anna, uploaded):
    _, change = uploaded
    link = await factory.link(
        change, questions=[], files=["sources/Roles.md"], name="Invoice export: details"
    )

    page = (await change_page(await browser(anna), "lumen-crm", "add-invoice-export")).json()

    assert _file(page, "sources/Roles.md")["links"] == [
        {"id": str(link.id), "name": "Invoice export: details", "open": True}
    ]
    assert _file(page, "sources/Export mockup.pdf")["links"] == []


# @scenario change-tracking :: File not uploaded yet
async def test_file_not_uploaded_yet(browser, anna, uploaded):
    as_anna = await browser(anna)
    page = (await change_page(as_anna, "lumen-crm", "add-invoice-export")).json()

    png = _file(page, "sources/ui/Import settings.png")
    assert png["uploaded"] is False
    response = await change_file(as_anna, "lumen-crm", "add-invoice-export", png["path"])
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_uploaded"


async def test_file_not_in_the_change(browser, anna, uploaded):
    as_anna = await browser(anna)

    # Only paths listed by the latest upload are served (an exact match, no file system path).
    for path in ("sources/other.pdf", "sources/Roles", "/proposal.md", "../proposal.md"):
        response = await change_file(as_anna, "lumen-crm", "add-invoice-export", path)
        assert response.status_code == 404, path


async def test_file_of_hidden_project(browser, factory, igor, uploaded):
    outsider = await factory.user(email="eve@else.dev")

    response = await change_file(
        await browser(outsider), "lumen-crm", "add-invoice-export", "proposal.md"
    )

    assert response.status_code == 404
